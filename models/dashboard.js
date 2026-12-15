const pool = require("../db/pool");

async function getDashboardOverview() {
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM items WHERE is_active = TRUE) AS active_products,
      (SELECT COALESCE(SUM(quantity), 0) FROM items WHERE is_active = TRUE) AS units_on_hand,
      (SELECT COALESCE(SUM(quantity * price), 0) FROM items WHERE is_active = TRUE) AS estimated_retail_value,
      (SELECT COUNT(*)::int FROM items WHERE is_active = TRUE AND quantity <= reorder_point) AS low_stock_count,
      (SELECT COUNT(*)::int FROM items WHERE is_active = TRUE AND quantity = 0) AS out_of_stock_count,
      (SELECT COUNT(*)::int FROM purchase_orders WHERE status IN ('ordered', 'partially_received')) AS open_purchase_orders,
      (SELECT COUNT(*)::int FROM locations) AS location_count
  `);
  return result.rows[0];
}

async function getLowStockItems() {
  const result = await pool.query(`
    SELECT id, sku, name, quantity, unit, reorder_point, price,
           GREATEST(reorder_point - quantity, 0) AS shortage,
           CASE WHEN quantity = 0 THEN 'out' ELSE 'low' END AS stock_status
    FROM items
    WHERE is_active = TRUE AND quantity <= reorder_point
    ORDER BY (quantity = 0) DESC, (reorder_point - quantity) DESC, name ASC
    LIMIT 8
  `);
  return result.rows;
}

async function getRecentMovements() {
  const result = await pool.query(`
    SELECT m.id, m.movement_type, m.transfer_id, m.quantity_delta, m.note,
           m.created_at, i.id AS item_id, i.name AS item_name, i.sku, i.unit, i.is_active,
           l.name AS location, a.username AS actor, po.order_number, ic.count_number
    FROM stock_movements m
    INNER JOIN items i ON i.id = m.item_id
    INNER JOIN locations l ON l.id = m.location_id
    LEFT JOIN admins a ON a.id = m.admin_id
    LEFT JOIN purchase_orders po ON po.id = m.purchase_order_id
    LEFT JOIN inventory_counts ic ON ic.id = m.inventory_count_id
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT 8
  `);
  return result.rows;
}

async function getOpenPurchaseOrders() {
  const result = await pool.query(`
    SELECT po.id, po.order_number, po.status, po.ordered_at, s.name AS supplier,
           COALESCE(SUM(pol.ordered_quantity - pol.received_quantity), 0) AS units_due,
           COALESCE(SUM((pol.ordered_quantity - pol.received_quantity) * pol.unit_cost), 0) AS value_due
    FROM purchase_orders po
    INNER JOIN suppliers s ON s.id = po.supplier_id
    INNER JOIN purchase_order_lines pol ON pol.purchase_order_id = po.id
    WHERE po.status IN ('ordered', 'partially_received')
    GROUP BY po.id, s.name
    ORDER BY po.ordered_at NULLS LAST, po.created_at
    LIMIT 5
  `);
  return result.rows;
}

async function getLocationStockSummary() {
  const result = await pool.query(`
    SELECT l.id, l.name, l.is_default,
           COUNT(DISTINCT b.item_id) FILTER (WHERE i.id IS NOT NULL AND b.quantity > 0)::int AS stocked_products,
           COALESCE(SUM(CASE WHEN i.id IS NOT NULL THEN b.quantity ELSE 0 END), 0) AS units_on_hand,
           COALESCE(SUM(CASE WHEN i.id IS NOT NULL THEN b.quantity * i.price ELSE 0 END), 0) AS estimated_retail_value
    FROM locations l
    LEFT JOIN inventory_balances b ON b.location_id = l.id
    LEFT JOIN items i ON i.id = b.item_id AND i.is_active = TRUE
    GROUP BY l.id
    ORDER BY l.is_default DESC, l.name
  `);
  return result.rows;
}

module.exports = {
  getDashboardOverview,
  getLowStockItems,
  getRecentMovements,
  getOpenPurchaseOrders,
  getLocationStockSummary,
};
