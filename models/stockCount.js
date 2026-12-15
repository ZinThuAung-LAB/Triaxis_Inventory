const pool = require("../db/pool");
const { randomUUID } = require("node:crypto");

async function getAllCounts() {
  const result = await pool.query(`
    SELECT c.id, c.count_number, c.status, c.created_at, c.posted_at, l.name AS location,
           a.username AS started_by, COUNT(cl.id)::int AS line_count,
           COUNT(cl.id) FILTER (WHERE cl.counted_quantity IS NOT NULL)::int AS counted_lines,
           COUNT(cl.id) FILTER (WHERE cl.counted_quantity IS NOT NULL AND cl.counted_quantity <> cl.system_quantity)::int AS variance_lines
    FROM inventory_counts c
    JOIN locations l ON l.id=c.location_id
    LEFT JOIN admins a ON a.id=c.started_by_admin_id
    LEFT JOIN inventory_count_lines cl ON cl.inventory_count_id=c.id
    GROUP BY c.id, l.name, a.username
    ORDER BY c.created_at DESC, c.id DESC
    LIMIT 100
  `);
  return result.rows;
}

async function getCountById(id) {
  const [countResult, linesResult] = await Promise.all([
    pool.query(`SELECT c.*, l.name AS location, a.username AS started_by, p.username AS posted_by
                FROM inventory_counts c JOIN locations l ON l.id=c.location_id
                LEFT JOIN admins a ON a.id=c.started_by_admin_id
                LEFT JOIN admins p ON p.id=c.posted_by_admin_id WHERE c.id=$1`, [id]),
      pool.query(`SELECT cl.id, cl.item_id, cl.system_quantity, cl.counted_quantity,
                       cl.counted_at, i.sku, i.name, i.unit, i.is_active,
                       a.username AS counted_by, cl.counted_quantity - cl.system_quantity AS variance
                FROM inventory_count_lines cl JOIN items i ON i.id=cl.item_id
                LEFT JOIN admins a ON a.id=cl.counted_by_admin_id
                WHERE cl.inventory_count_id=$1 ORDER BY i.name`, [id]),
  ]);
  if (!countResult.rows[0]) return null;
  const lines = linesResult.rows;
  return {
    ...countResult.rows[0],
    lines,
    lineCount: lines.length,
    countedLines: lines.filter((line) => line.counted_quantity !== null).length,
    varianceLines: lines.filter((line) => line.counted_quantity !== null && Number(line.variance) !== 0).length,
  };
}

async function createCount({ locationId, adminId, notes }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const location = await client.query("SELECT id FROM locations WHERE id=$1 FOR UPDATE", [locationId]);
    if (!location.rows[0]) {
      const error = new Error("Choose an existing location."); error.code = "UNKNOWN_LOCATION"; throw error;
    }
    const existing = await client.query("SELECT count_number FROM inventory_counts WHERE location_id=$1 AND status='draft'", [locationId]);
    if (existing.rows[0]) {
      const error = new Error(`${existing.rows[0].count_number} is already open for this location.`); error.code = "COUNT_ALREADY_OPEN"; throw error;
    }
    const created = await client.query(`INSERT INTO inventory_counts(count_number,location_id,started_by_admin_id,notes)
      VALUES($1,$2,$3,$4) RETURNING id`, [`TEMP-${randomUUID().slice(0, 27)}`, locationId, adminId, notes || null]);
    const id = created.rows[0].id;
    const countNumber = `CC-${new Date().getFullYear()}-${String(id).padStart(6, "0")}`;
    await client.query("UPDATE inventory_counts SET count_number=$1 WHERE id=$2", [countNumber, id]);
    await client.query(`INSERT INTO inventory_count_lines(inventory_count_id,item_id,system_quantity)
      SELECT $1, i.id, COALESCE(b.quantity,0)
      FROM items i LEFT JOIN inventory_balances b ON b.item_id=i.id AND b.location_id=$2
      WHERE i.is_active=TRUE ORDER BY i.id`, [id, locationId]);
    await client.query("COMMIT");
    return id;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { client.release(); }
}

async function saveCountLine({ countId, lineId, quantity, adminId }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const count = await client.query("SELECT status FROM inventory_counts WHERE id=$1 FOR UPDATE", [countId]);
    if (!count.rows[0]) { await client.query("ROLLBACK"); return null; }
    if (count.rows[0].status !== "draft") {
      const error = new Error("This count is already closed."); error.code = "COUNT_CLOSED"; throw error;
    }
    const result = await client.query(`UPDATE inventory_count_lines SET counted_quantity=$1,counted_by_admin_id=$2,counted_at=NOW()
      WHERE id=$3 AND inventory_count_id=$4 RETURNING id`, [quantity, adminId, lineId, countId]);
    if (!result.rows[0]) { await client.query("ROLLBACK"); return null; }
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  finally { client.release(); }
}

async function postCount({ countId, adminId }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const countResult = await client.query("SELECT * FROM inventory_counts WHERE id=$1 FOR UPDATE", [countId]);
    const count = countResult.rows[0];
    if (!count) { await client.query("ROLLBACK"); return null; }
    if (count.status !== "draft") { const error = new Error("This count is already closed."); error.code = "COUNT_CLOSED"; throw error; }
    const linesResult = await client.query(`SELECT cl.id,cl.item_id,cl.system_quantity,cl.counted_quantity,i.quantity AS global_quantity,i.is_active
      FROM inventory_count_lines cl JOIN items i ON i.id=cl.item_id
      WHERE cl.inventory_count_id=$1 ORDER BY cl.item_id FOR UPDATE OF cl,i`, [countId]);
    const lines = linesResult.rows;
    if (!lines.length || lines.some((line) => line.counted_quantity === null)) {
      const error = new Error("Enter a physical count for every product before posting."); error.code = "COUNT_INCOMPLETE"; throw error;
    }
    if (lines.some((line) => !line.is_active)) {
      const error = new Error("A counted product was archived. Cancel this count and start a new one."); error.code = "COUNT_HAS_ARCHIVED_ITEMS"; throw error;
    }
    const locationResult = await client.query("SELECT id FROM locations WHERE id=$1 FOR UPDATE", [count.location_id]);
    if (!locationResult.rows[0]) { const error = new Error("The counted location no longer exists."); error.code = "UNKNOWN_LOCATION"; throw error; }
    for (const line of lines) {
      const counted = Number(line.counted_quantity);
      const expected = Number(line.system_quantity);
      const variance = counted - expected;
      await client.query(`INSERT INTO inventory_balances(item_id,location_id,quantity) VALUES($1,$2,0)
        ON CONFLICT(item_id,location_id) DO NOTHING`, [line.item_id, count.location_id]);
      await client.query(`UPDATE inventory_balances SET quantity=$3,updated_at=NOW() WHERE item_id=$1 AND location_id=$2`,
        [line.item_id, count.location_id, counted]);
      if (variance !== 0) {
        await client.query("UPDATE items SET quantity=quantity+$1 WHERE id=$2", [variance, line.item_id]);
        await client.query(`INSERT INTO stock_movements(item_id,location_id,admin_id,movement_type,quantity_delta,note,inventory_count_id)
          VALUES($1,$2,$3,'adjustment',$4,$5,$6)`, [line.item_id, count.location_id, adminId, variance,
          `Cycle count ${count.count_number} variance`, count.id]);
      }
    }
    await client.query("UPDATE inventory_counts SET status='posted',posted_by_admin_id=$1,posted_at=NOW() WHERE id=$2", [adminId, countId]);
    await client.query("COMMIT");
    return { countNumber: count.count_number, varianceLines: lines.filter((line) => Number(line.counted_quantity) !== Number(line.system_quantity)).length };
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  finally { client.release(); }
}

async function cancelCount(id) {
  const result = await pool.query(`UPDATE inventory_counts SET status='cancelled'
    WHERE id=$1 AND status='draft' RETURNING id`, [id]);
  return result.rows[0];
}

module.exports = { getAllCounts, getCountById, createCount, saveCountLine, postCount, cancelCount };
