const pool = require("../db/pool");

async function getAllItems() {
  const result = await pool.query(`
        SELECT 
            items.id,
            items.name,
            items.brand,
            items.model,
            items.price,
            items.quantity,
            categories.name AS category
        FROM items
        INNER JOIN categories
            ON items.category_id = categories.id
        ORDER BY items.name ASC
    `);

  return result.rows;
}

async function getItemById(id) {
  const result = await pool.query(
    `
        SELECT 
            items.id,
            items.name,
            items.brand,
            items.model,
            items.description,
            items.price,
            items.quantity,
            items.category_id,
            categories.name AS category
        FROM items
        INNER JOIN categories
            ON items.category_id = categories.id
        WHERE items.id = $1`,
    [id],
  );

  return result.rows[0];
}

async function createItem(item) {
  const result = await pool.query(
    `INSERT INTO items (
      name,
      brand,
      model,
      description,
      price,
      quantity,
      category_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *`,
    [
      item.name,
      item.brand,
      item.model,
      item.description,
      item.price,
      item.quantity,
      item.category_id,
    ],
  );

  return result.rows[0];
}

async function updateItem(id, item) {
  const result = await pool.query(
    `UPDATE items
    SET 
      name = $1,
      brand = $2,
      model = $3,
      description = $4,
      price = $5,
      quantity = $6,
      category_id = $7
    WHERE id = $8
    RETURNING *`,
    [
      item.name,
      item.brand,
      item.model,
      item.description,
      item.price,
      item.quantity,
      item.category_id,
      id,
    ],
  );

  return result.rows[0];
}

async function deleteItem(id) {
  const result = await pool.query(
    `DELETE FROM items
     WHERE id = $1 
     RETURNING *`,
    [id],
  );

  return result.rows[0];
}

module.exports = {
  getAllItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
};
