const pool = require("../db/pool");
const { randomUUID } = require("node:crypto");

async function getAllPurchaseOrders() {
  const result = await pool.query(`
    SELECT purchase_orders.id, purchase_orders.order_number,
           purchase_orders.status, purchase_orders.currency,
           purchase_orders.created_at, suppliers.name AS supplier,
           COUNT(purchase_order_lines.id)::int AS line_count,
           COALESCE(SUM(purchase_order_lines.ordered_quantity * purchase_order_lines.unit_cost), 0) AS order_total
    FROM purchase_orders
    INNER JOIN suppliers ON suppliers.id = purchase_orders.supplier_id
    LEFT JOIN purchase_order_lines ON purchase_order_lines.purchase_order_id = purchase_orders.id
    GROUP BY purchase_orders.id, suppliers.name
    ORDER BY purchase_orders.created_at DESC, purchase_orders.id DESC
  `);
  return result.rows;
}

async function getPurchaseOrderById(id) {
  const [order, lines] = await Promise.all([
    pool.query(`
      SELECT purchase_orders.*, suppliers.name AS supplier_name,
             admins.username AS created_by
      FROM purchase_orders
      INNER JOIN suppliers ON suppliers.id = purchase_orders.supplier_id
      LEFT JOIN admins ON admins.id = purchase_orders.created_by_admin_id
      WHERE purchase_orders.id = $1
    `, [id]),
    pool.query(`
      SELECT purchase_order_lines.id, purchase_order_lines.ordered_quantity,
             purchase_order_lines.received_quantity, purchase_order_lines.unit_cost,
             items.id AS item_id, items.sku, items.name AS item_name, items.unit,
             items.is_active,
             purchase_order_lines.ordered_quantity - purchase_order_lines.received_quantity AS remaining_quantity
      FROM purchase_order_lines
      INNER JOIN items ON items.id = purchase_order_lines.item_id
      WHERE purchase_order_lines.purchase_order_id = $1
      ORDER BY purchase_order_lines.id
    `, [id]),
  ]);
  if (!order.rows[0]) return null;
  return { ...order.rows[0], lines: lines.rows };
}

async function createPurchaseOrder({ supplierId, adminId, currency, notes, lines }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const supplier = await client.query(
      "SELECT id FROM suppliers WHERE id = $1 AND is_active = TRUE FOR UPDATE",
      [supplierId],
    );
    if (!supplier.rows[0]) {
      const error = new Error("Choose an active supplier.");
      error.code = "INVALID_SUPPLIER";
      throw error;
    }
    const itemIds = lines.map((line) => Number(line.itemId));
    const items = await client.query(
      "SELECT id FROM items WHERE id = ANY($1::int[]) AND is_active = TRUE",
      [itemIds],
    );
    if (items.rowCount !== itemIds.length) {
      const error = new Error("One or more selected products are unavailable.");
      error.code = "INVALID_ITEMS";
      throw error;
    }

    const placeholder = `TEMP-${randomUUID().slice(0, 27)}`;
    const orderResult = await client.query(
      `INSERT INTO purchase_orders
       (order_number, supplier_id, created_by_admin_id, currency, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [placeholder, supplierId, adminId, currency, notes || null],
    );
    const id = orderResult.rows[0].id;
    const orderNumber = `PO-${new Date().getFullYear()}-${String(id).padStart(6, "0")}`;
    await client.query("UPDATE purchase_orders SET order_number = $1 WHERE id = $2", [orderNumber, id]);

    for (const line of lines) {
      await client.query(
        `INSERT INTO purchase_order_lines
         (purchase_order_id, item_id, ordered_quantity, unit_cost)
         VALUES ($1, $2, $3, $4)`,
        [id, line.itemId, line.quantity, line.unitCost],
      );
    }
    await client.query("COMMIT");
    return id;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function markPurchaseOrderOrdered(id) {
  const result = await pool.query(
    `UPDATE purchase_orders SET status = 'ordered', ordered_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND status = 'draft' RETURNING id`,
    [id],
  );
  return result.rows[0];
}

async function cancelPurchaseOrder(id) {
  const result = await pool.query(`UPDATE purchase_orders SET status='cancelled',updated_at=NOW()
    WHERE id=$1 AND status IN ('draft','ordered','partially_received') RETURNING id`, [id]);
  return result.rows[0];
}

async function receivePurchaseOrderLine({ orderId, lineId, locationId, adminId, quantity }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const orderResult = await client.query(
      "SELECT id, order_number, status FROM purchase_orders WHERE id = $1 FOR UPDATE",
      [orderId],
    );
    const order = orderResult.rows[0];
    if (!order) {
      await client.query("ROLLBACK");
      return null;
    }
    if (!["ordered", "partially_received"].includes(order.status)) {
      const error = new Error("Only ordered purchase orders can receive stock.");
      error.code = "ORDER_NOT_RECEIVABLE";
      throw error;
    }
    const lineResult = await client.query(
      `SELECT purchase_order_lines.id, purchase_order_lines.item_id,
              purchase_order_lines.ordered_quantity, purchase_order_lines.received_quantity
       FROM purchase_order_lines WHERE id = $1 AND purchase_order_id = $2 FOR UPDATE`,
      [lineId, orderId],
    );
    const line = lineResult.rows[0];
    if (!line) {
      const error = new Error("That line does not belong to this purchase order.");
      error.code = "INVALID_ORDER_LINE";
      throw error;
    }
    const ordered = Number(line.ordered_quantity);
    const received = Number(line.received_quantity);
    if (quantity <= 0 || quantity > ordered - received) {
      const error = new Error("Receipt quantity must be positive and no more than the remaining quantity.");
      error.code = "INVALID_RECEIPT_QUANTITY";
      throw error;
    }
    const item = await client.query(
      "SELECT id FROM items WHERE id = $1 AND is_active = TRUE FOR UPDATE",
      [line.item_id],
    );
    if (!item.rows[0]) {
      const error = new Error("Restore this archived product before receiving it.");
      error.code = "ARCHIVED_PO_ITEM";
      throw error;
    }
    const location = await client.query("SELECT id, name FROM locations WHERE id = $1 FOR UPDATE", [locationId]);
    if (!location.rows[0]) {
      const error = new Error("Choose an existing stock location.");
      error.code = "UNKNOWN_LOCATION";
      throw error;
    }
    const openCount = await client.query(`SELECT count_number FROM inventory_counts WHERE location_id=$1 AND status='draft'`, [locationId]);
    if (openCount.rows[0]) {
      const error = new Error(`${openCount.rows[0].count_number} is open for ${location.rows[0].name}. Complete or cancel the count before receiving stock.`);
      error.code = "LOCATION_COUNT_IN_PROGRESS";
      throw error;
    }
    await client.query(
      `INSERT INTO inventory_balances (item_id, location_id, quantity)
       VALUES ($1, $2, 0) ON CONFLICT (item_id, location_id) DO NOTHING`,
      [line.item_id, locationId],
    );
    await client.query(
      `UPDATE inventory_balances SET quantity = quantity + $3, updated_at = NOW()
       WHERE item_id = $1 AND location_id = $2`,
      [line.item_id, locationId, quantity],
    );
    await client.query("UPDATE items SET quantity = quantity + $1 WHERE id = $2", [quantity, line.item_id]);
    await client.query(
      `INSERT INTO stock_movements
       (item_id, location_id, admin_id, movement_type, quantity_delta, note,
        purchase_order_id, purchase_order_line_id)
       VALUES ($1, $2, $3, 'receipt', $4, $5, $6, $7)`,
      [line.item_id, locationId, adminId, quantity, `Receipt against ${order.order_number}`, orderId, lineId],
    );
    const receivedQuantity = received + quantity;
    await client.query(
      "UPDATE purchase_order_lines SET received_quantity = $1 WHERE id = $2",
      [receivedQuantity, lineId],
    );
    const remaining = await client.query(
      `SELECT BOOL_AND(received_quantity >= ordered_quantity) AS complete
       FROM purchase_order_lines WHERE purchase_order_id = $1`,
      [orderId],
    );
    const status = remaining.rows[0].complete ? "received" : "partially_received";
    await client.query(
      "UPDATE purchase_orders SET status = $1, updated_at = NOW() WHERE id = $2",
      [status, orderId],
    );
    await client.query("COMMIT");
    return { status };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  getAllPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  markPurchaseOrderOrdered,
  cancelPurchaseOrder,
  receivePurchaseOrderLine,
};
