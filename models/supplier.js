const pool = require("../db/pool");

async function getAllSuppliers({ includeInactive = false } = {}) {
  const result = await pool.query(
    `SELECT suppliers.id, suppliers.name, suppliers.contact_name,
            suppliers.email, suppliers.phone, suppliers.is_active,
            COUNT(purchase_orders.id)::int AS order_count
     FROM suppliers
     LEFT JOIN purchase_orders ON purchase_orders.supplier_id = suppliers.id
     ${includeInactive ? "" : "WHERE suppliers.is_active = TRUE"}
     GROUP BY suppliers.id
     ORDER BY suppliers.name`,
  );
  return result.rows;
}

async function createSupplier(supplier) {
  const result = await pool.query(
    `INSERT INTO suppliers (name, contact_name, email, phone, notes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, contact_name, email, phone, notes, is_active`,
    [supplier.name, supplier.contact_name || null, supplier.email || null,
      supplier.phone || null, supplier.notes || null],
  );
  return result.rows[0];
}

module.exports = { getAllSuppliers, createSupplier };
