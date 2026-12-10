const pool = require("../db/pool");

async function getAllItems(
  search = "",
  categoryId = "",
  sort = "name",
  page = 1,
  limit = 10,
) {
  const values = [];
  const conditions = [];

  if (search) {
    values.push(`%${search}%`);

    conditions.push(`
      (
      items.name ILIKE $${values.length}
      OR items.brand ILIKE $${values.length}
      OR items.model ILIKE $${values.length}
      )
    `);
  }

  if (categoryId) {
    values.push(categoryId);

    conditions.push(`items.category_id = $${values.length}`);
  }

  const sortOptions = {
    name: "items.name ASC",
    price_asc: "items.price ASC",
    price_desc: "items.price DESC",
    quantity_asc: "items.quantity ASC",
    quantity_desc: "items.quantity DESC",
  };

  const orderBy = sortOptions[sort] || sortOptions.name;

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const offset = (page - 1) * limit;

  values.push(limit);
  const limitParam = `$${values.length}`;

  values.push(offset);
  const offsetParam = `$${values.length}`;

  const result = await pool.query(
    `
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
        ${whereClause}
        ORDER BY ${orderBy}
        LIMIT ${limitParam}
        OFFSET ${offsetParam}
    `,
    values,
  );

  return result.rows;
}

async function getItemsCount(search = "", categoryId = "") {
  const values = [];
  const conditions = [];

  if (search) {
    values.push(`%${search}%`);

    conditions.push(`
      (
      items.name ILIKE $${values.length}
      OR items.brand ILIKE $${values.length}
      OR items.model ILIKE $${values.length}  
      )
    `);
  }

  if (categoryId) {
    values.push(categoryId);

    conditions.push(`items.category_id = $${values.length}`);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const result = await pool.query(
    `
    SELECT COUNT(*) AS total
    FROM items
    ${whereClause}
    `,
    values,
  );

  return Number(result.rows[0].total);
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
  getItemsCount,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
};
