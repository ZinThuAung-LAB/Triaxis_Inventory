const pool = require("../db/pool");
const { randomUUID } = require("node:crypto");

async function assertLocationsNotInCount(client, locationIds) {
  const result = await client.query(`SELECT c.count_number,l.name FROM inventory_counts c
    JOIN locations l ON l.id=c.location_id WHERE c.status='draft' AND c.location_id=ANY($1::int[]) LIMIT 1`, [locationIds]);
  if (result.rows[0]) {
    const error = new Error(`${result.rows[0].count_number} is open for ${result.rows[0].name}. Complete or cancel the count before moving stock.`);
    error.code = "LOCATION_COUNT_IN_PROGRESS";
    throw error;
  }
}

async function getAllItems(
  search = "",
  categoryId = "",
  sort = "name",
  page = 1,
  limit = 10,
  stockStatus = "",
) {
  const values = [];
  const conditions = ["items.is_active = TRUE"];

  if (search) {
    values.push(`%${search}%`);

    conditions.push(`
      (
      items.name ILIKE $${values.length}
      OR items.sku ILIKE $${values.length}
      OR items.brand ILIKE $${values.length}
      OR items.model ILIKE $${values.length}
      )
    `);
  }

  if (categoryId) {
    values.push(categoryId);

    conditions.push(`items.category_id = $${values.length}`);
  }

  const stockConditions = {
    low: "items.quantity > 0 AND items.quantity <= items.reorder_point",
    out: "items.quantity = 0",
    in: "items.quantity > items.reorder_point",
  };
  if (stockConditions[stockStatus]) conditions.push(stockConditions[stockStatus]);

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
            items.sku,
            items.name,
            items.brand,
            items.model,
            items.price,
            items.quantity,
            items.reorder_point,
            items.unit,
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

async function getItemsCount(search = "", categoryId = "", stockStatus = "") {
  const values = [];
  const conditions = ["items.is_active = TRUE"];

  if (search) {
    values.push(`%${search}%`);

    conditions.push(`
      (
      items.name ILIKE $${values.length}
      OR items.sku ILIKE $${values.length}
      OR items.brand ILIKE $${values.length}
      OR items.model ILIKE $${values.length}  
      )
    `);
  }

  if (categoryId) {
    values.push(categoryId);

    conditions.push(`items.category_id = $${values.length}`);
  }

  const stockConditions = {
    low: "items.quantity > 0 AND items.quantity <= items.reorder_point",
    out: "items.quantity = 0",
    in: "items.quantity > items.reorder_point",
  };
  if (stockConditions[stockStatus]) conditions.push(stockConditions[stockStatus]);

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
            items.sku,
            items.name,
            items.brand,
            items.model,
            items.description,
            items.price,
            items.quantity,
            items.unit,
            items.reorder_point,
            items.category_id,
            categories.name AS category
        FROM items
        INNER JOIN categories
            ON items.category_id = categories.id
        WHERE items.id = $1 AND items.is_active = TRUE`,
    [id],
  );

  return result.rows[0];
}

async function getItemBySku(sku) {
  const result = await pool.query("SELECT id, sku FROM items WHERE sku = $1", [sku]);
  return result.rows[0];
}

async function getItemLocations(id) {
  const result = await pool.query(
    `SELECT locations.id, locations.name, locations.is_default,
            COALESCE(inventory_balances.quantity, 0) AS quantity
     FROM locations
     LEFT JOIN inventory_balances
       ON inventory_balances.location_id = locations.id
      AND inventory_balances.item_id = $1
     ORDER BY locations.is_default DESC, locations.name ASC`,
    [id],
  );
  return result.rows;
}

async function getItemMovements(id) {
  const result = await pool.query(
    `SELECT stock_movements.id, stock_movements.transfer_id, stock_movements.movement_type,
            inventory_counts.count_number,
            stock_movements.quantity_delta, stock_movements.note,
            stock_movements.created_at, stock_movements.location_id, locations.name AS location,
            admins.username AS actor
     FROM stock_movements
     INNER JOIN locations ON locations.id = stock_movements.location_id
     LEFT JOIN admins ON admins.id = stock_movements.admin_id
     LEFT JOIN inventory_counts ON inventory_counts.id=stock_movements.inventory_count_id
     WHERE stock_movements.item_id = $1
     ORDER BY stock_movements.created_at DESC, stock_movements.id DESC
     LIMIT 50`,
    [id],
  );
  return result.rows;
}

async function createItem(item, adminId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO items (sku, name, brand, model, description, price, quantity, unit, reorder_point, category_id)
       VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9) RETURNING *`,
      [item.sku, item.name, item.brand, item.model, item.description, item.price,
        item.unit, item.reorder_point, item.category_id],
    );
    const locationResult = await client.query(
      "SELECT id FROM locations WHERE is_default = TRUE FOR UPDATE",
    );
    const locationId = locationResult.rows[0]?.id;
    if (!locationId) throw new Error("A default inventory location is required.");
    await assertLocationsNotInCount(client, [locationId]);
    const initialQuantity = item.quantity;
    await client.query(
      `INSERT INTO inventory_balances (item_id, location_id, quantity)
       VALUES ($1, $2, $3)`,
      [result.rows[0].id, locationId, initialQuantity],
    );
    if (initialQuantity > 0) {
      await client.query(
        `INSERT INTO stock_movements
         (item_id, location_id, admin_id, movement_type, quantity_delta, note)
         VALUES ($1, $2, $3, 'receipt', $4, 'Opening stock')`,
        [result.rows[0].id, locationId, adminId, initialQuantity],
      );
    }
    await client.query("UPDATE items SET quantity = $1 WHERE id = $2", [initialQuantity, result.rows[0].id]);
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function updateItem(id, item) {
  const result = await pool.query(
    `UPDATE items
    SET 
      name = $1,
      sku = $2,
      brand = $3,
      model = $4,
      description = $5,
      price = $6,
      unit = $7,
      reorder_point = $8,
      category_id = $9
    WHERE id = $10
    RETURNING *`,
    [
      item.name,
      item.sku,
      item.brand,
      item.model,
      item.description,
      item.price,
      item.unit,
      item.reorder_point,
      item.category_id,
      id,
    ],
  );

  return result.rows[0];
}

async function createStockMovement({ itemId, locationId, adminId, type, quantity, note }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const itemResult = await client.query(
      "SELECT id, quantity FROM items WHERE id = $1 AND is_active = TRUE FOR UPDATE",
      [itemId],
    );
    if (!itemResult.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }
    const locationResult = await client.query(
      "SELECT id FROM locations WHERE id = $1 FOR UPDATE",
      [locationId],
    );
    if (!locationResult.rows[0]) {
      const error = new Error("Choose an existing stock location.");
      error.code = "UNKNOWN_LOCATION";
      throw error;
    }
    await assertLocationsNotInCount(client, [Number(locationId)]);
    await client.query(
      `INSERT INTO inventory_balances (item_id, location_id, quantity)
       VALUES ($1, $2, 0) ON CONFLICT (item_id, location_id) DO NOTHING`,
      [itemId, locationId],
    );
    const balanceResult = await client.query(
      `SELECT quantity FROM inventory_balances
       WHERE item_id = $1 AND location_id = $2 FOR UPDATE`,
      [itemId, locationId],
    );
    const current = Number(balanceResult.rows[0].quantity);
    const delta = type === "receipt"
      ? quantity
      : type === "issue"
        ? -quantity
        : quantity - current;
    if (delta === 0) {
      await client.query("COMMIT");
      return { noChange: true };
    }
    if (current + delta < 0) {
      const error = new Error("The issue quantity exceeds stock at this location.");
      error.code = "INSUFFICIENT_STOCK";
      throw error;
    }
    await client.query(
      `UPDATE inventory_balances SET quantity = $3, updated_at = NOW()
       WHERE item_id = $1 AND location_id = $2`,
      [itemId, locationId, current + delta],
    );
    await client.query("UPDATE items SET quantity = quantity + $1 WHERE id = $2", [delta, itemId]);
    const movement = await client.query(
      `INSERT INTO stock_movements
       (item_id, location_id, admin_id, movement_type, quantity_delta, note)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [itemId, locationId, adminId, type, delta, note],
    );
    await client.query("COMMIT");
    return movement.rows[0];
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function createStockTransfer({ itemId, fromLocationId, toLocationId, adminId, quantity, note }, database = pool) {
  const fromId = Number(fromLocationId);
  const toId = Number(toLocationId);
  if (fromId === toId) {
    const error = new Error("Choose two different locations for a transfer.");
    error.code = "INVALID_TRANSFER";
    throw error;
  }

  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const itemResult = await client.query(
      "SELECT id FROM items WHERE id = $1 AND is_active = TRUE FOR UPDATE",
      [itemId],
    );
    if (!itemResult.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }

    const locations = await client.query(
      "SELECT id, name FROM locations WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE",
      [[fromId, toId]],
    );
    if (locations.rows.length !== 2) {
      const error = new Error("Choose two existing stock locations.");
      error.code = "UNKNOWN_LOCATION";
      throw error;
    }
    await assertLocationsNotInCount(client, [fromId, toId]);

    for (const locationId of [fromId, toId].sort((a, b) => a - b)) {
      await client.query(
        `INSERT INTO inventory_balances (item_id, location_id, quantity)
         VALUES ($1, $2, 0) ON CONFLICT (item_id, location_id) DO NOTHING`,
        [itemId, locationId],
      );
    }
    const balances = await client.query(
      `SELECT location_id, quantity FROM inventory_balances
       WHERE item_id = $1 AND location_id = ANY($2::int[])
       ORDER BY location_id FOR UPDATE`,
      [itemId, [fromId, toId]],
    );
    const balanceByLocation = new Map(
      balances.rows.map((balance) => [Number(balance.location_id), Number(balance.quantity)]),
    );
    const fromQuantity = balanceByLocation.get(fromId) || 0;
    if (fromQuantity < quantity) {
      const error = new Error("The transfer quantity exceeds stock at the source location.");
      error.code = "INSUFFICIENT_STOCK";
      throw error;
    }

    const sourceUpdate = await client.query(
      `UPDATE inventory_balances SET quantity = quantity - $3, updated_at = NOW()
       WHERE item_id = $1 AND location_id = $2`,
      [itemId, fromId, quantity],
    );
    const destinationUpdate = await client.query(
      `UPDATE inventory_balances SET quantity = quantity + $3, updated_at = NOW()
       WHERE item_id = $1 AND location_id = $2`,
      [itemId, toId, quantity],
    );
    if (sourceUpdate.rowCount !== 1 || destinationUpdate.rowCount !== 1) {
      const error = new Error("Could not update both location balances. No stock was moved.");
      error.code = "TRANSFER_BALANCE_UPDATE_FAILED";
      throw error;
    }

    const transferId = randomUUID();
    await client.query(
      `INSERT INTO stock_movements
       (item_id, location_id, admin_id, movement_type, quantity_delta, note, transfer_id)
       VALUES ($1, $2, $3, 'transfer', $4, $5, $6),
              ($1, $7, $3, 'transfer', $8, $5, $6)`,
      [itemId, fromId, adminId, -quantity, note, transferId, toId, quantity],
    );
    await client.query("COMMIT");
    const locationNames = new Map(locations.rows.map((location) => [Number(location.id), location.name]));
    return {
      transferId,
      fromLocationName: locationNames.get(fromId),
      toLocationName: locationNames.get(toId),
      quantity,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function deleteItem(id) {
  const activeCount = await pool.query(`SELECT c.count_number FROM inventory_count_lines cl
    JOIN inventory_counts c ON c.id=cl.inventory_count_id
    WHERE cl.item_id=$1 AND c.status='draft' LIMIT 1`, [id]);
  if (activeCount.rows[0]) {
    const error = new Error(`${activeCount.rows[0].count_number} is still counting this product. Complete or cancel it before archiving.`);
    error.code = "COUNT_IN_PROGRESS";
    throw error;
  }
  const result = await pool.query(
    `UPDATE items SET is_active = FALSE
     WHERE id = $1 AND is_active = TRUE
     RETURNING *`,
    [id],
  );

  return result.rows[0];
}

async function getArchivedItems() {
  const result = await pool.query(`SELECT id, sku, name, quantity, unit FROM items WHERE is_active = FALSE ORDER BY name`);
  return result.rows;
}

async function restoreItem(id) {
  const activeCount = await pool.query("SELECT count_number FROM inventory_counts WHERE status='draft' LIMIT 1");
  if (activeCount.rows[0]) {
    const error = new Error(`${activeCount.rows[0].count_number} is open. Complete or cancel open counts before restoring archived products.`);
    error.code = "COUNT_IN_PROGRESS";
    throw error;
  }
  const result = await pool.query(`UPDATE items SET is_active = TRUE WHERE id = $1 AND is_active = FALSE RETURNING id`, [id]);
  return result.rows[0];
}

async function getInventoryReport(fromDate, toDate) {
  const [mismatches, movements] = await Promise.all([
    pool.query(`SELECT i.id, i.sku, i.name, i.quantity AS recorded_total, COALESCE(SUM(b.quantity),0) AS location_total
      FROM items i LEFT JOIN inventory_balances b ON b.item_id=i.id WHERE i.is_active=TRUE
      GROUP BY i.id HAVING i.quantity <> COALESCE(SUM(b.quantity),0) ORDER BY i.name`),
    pool.query(`SELECT m.created_at, m.item_id, i.sku, i.name, i.is_active, m.movement_type, m.quantity_delta, l.name AS location,
        a.username AS actor, m.note, m.transfer_id, po.order_number, ic.count_number
      FROM stock_movements m JOIN items i ON i.id=m.item_id JOIN locations l ON l.id=m.location_id
      LEFT JOIN admins a ON a.id=m.admin_id LEFT JOIN purchase_orders po ON po.id=m.purchase_order_id
      LEFT JOIN inventory_counts ic ON ic.id=m.inventory_count_id
      WHERE m.created_at >= $1::date AND m.created_at < ($2::date + INTERVAL '1 day')
      ORDER BY m.created_at DESC, m.id DESC LIMIT 1000`, [fromDate, toDate]),
  ]);
  return { mismatches: mismatches.rows, movements: movements.rows };
}

module.exports = {
  getAllItems,
  getItemsCount,
  getItemById,
  getItemBySku,
  getItemLocations,
  getItemMovements,
  createItem,
  updateItem,
  deleteItem,
  createStockMovement,
  createStockTransfer,
  getArchivedItems,
  restoreItem,
  getInventoryReport,
};
