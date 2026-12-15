const pool = require("../db/pool");

async function getAllCategories() {
  const result = await pool.query("SELECT * FROM categories ORDER BY name ASC");

  return result.rows;
}

async function getCategoryById(id) {
  const result = await pool.query("SELECT * FROM categories WHERE id = $1", [
    id,
  ]);

  return result.rows[0];
}

async function getCategoryItems(categoryId) {
  const result = await pool.query(
    `
    SELECT 
      items.id,
      items.sku,
      items.name,
      items.brand,
      items.model,
      items.price,
      items.quantity,
      items.unit
    FROM items
    WHERE items.category_id = $1 AND items.is_active = TRUE
    ORDER BY items.name ASC`,
    [categoryId],
  );

  return result.rows;
}

async function createCategory(category) {
  const result = await pool.query(
    `INSERT INTO categories(name, description)
       VALUES ($1, $2)
       RETURNING *`,
    [category.name, category.description],
  );

  return result.rows[0];
}

async function updateCategory(id, category) {
  const result = await pool.query(
    `UPDATE categories
    SET name = $1, description = $2
    WHERE id = $3
    RETURNING *`,
    [category.name, category.description, id],
  );

  return result.rows[0];
}

async function deleteCategory(id) {
  const result = await pool.query(
    `DELETE FROM categories
    WHERE id = $1
    RETURNING *`,
    [id],
  );

  return result.rows[0];
}

module.exports = {
  getAllCategories,
  getCategoryById,
  getCategoryItems,
  createCategory,
  updateCategory,
  deleteCategory,
};
