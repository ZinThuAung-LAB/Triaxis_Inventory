const pool = require("../db/pool");
const { get } = require("../routes/categoryRouter");

async function getDashboardStats() {
  const result = await pool.query(`
        SELECT
            (SELECT COUNT(*) FROM items)::int AS total_items,   
            (SELECT COUNT(*) FROM categories)::int AS total_categories,
            (SELECT COALESCE(SUM(quantity), 0) FROM items)::int AS total_stock
        `);

  return result.rows[0];
}

async function getLowStockItems() {
  const result = await pool.query(
    `SELECT id, name, brand, model, quantity
        FROM items
        WHERE quantity <= $1
        ORDER BY quantity ASC, name ASC`,
    [10],
  );
  return result.rows;
}

module.exports = {
  getDashboardStats,
  getLowStockItems,
};
