const pool = require("../db/pool");

async function getAllLocations() {
  const result = await pool.query(`
    SELECT locations.id, locations.name, locations.description,
           locations.is_default,
           MAX(open_count.count_number) AS open_count_number,
           COUNT(DISTINCT inventory_balances.item_id)
             FILTER (WHERE items.is_active AND inventory_balances.quantity > 0)::int AS item_count
    FROM locations
    LEFT JOIN inventory_balances ON inventory_balances.location_id = locations.id
    LEFT JOIN items ON items.id = inventory_balances.item_id
    LEFT JOIN LATERAL (
      SELECT count_number FROM inventory_counts
      WHERE location_id=locations.id AND status='draft' LIMIT 1
    ) open_count ON TRUE
    GROUP BY locations.id
    ORDER BY locations.is_default DESC, locations.name ASC
  `);
  return result.rows;
}

async function createLocation({ name, description }) {
  const result = await pool.query(
    `INSERT INTO locations (name, description) VALUES ($1, $2) RETURNING *`,
    [name, description || null],
  );
  return result.rows[0];
}

async function getLocationInventory(id) {
  const [location, products] = await Promise.all([
    pool.query("SELECT id, name, description, is_default FROM locations WHERE id=$1", [id]),
    pool.query(`SELECT i.id, i.sku, i.name, i.brand, i.unit, i.price, i.reorder_point,
                       b.quantity, i.quantity AS global_quantity,
                       CASE WHEN i.quantity=0 THEN 'out' WHEN i.quantity<=i.reorder_point THEN 'low' ELSE 'in' END AS stock_status
                FROM inventory_balances b
                JOIN items i ON i.id=b.item_id AND i.is_active=TRUE
                WHERE b.location_id=$1 AND b.quantity > 0
                ORDER BY (i.quantity<=i.reorder_point) DESC, i.name`, [id]),
  ]);
  if (!location.rows[0]) return null;
  return { ...location.rows[0], products: products.rows };
}

module.exports = { getAllLocations, createLocation, getLocationInventory };
