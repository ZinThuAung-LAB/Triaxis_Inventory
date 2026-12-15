const pool = require("./db/pool");

async function seedDatabase({ db = pool, env = process.env, logger = console } = {}) {
  let client;
  try {
    if (env.NODE_ENV !== "production") {
      throw new Error("Seeding is allowed only in production mode");
    }

    if (!env.DATABASE_URL) {
      throw new Error("DATABASE_URL is missing");
    }

    client = await db.connect();
    await client.query("BEGIN");

    const categories = [
      {
        name: "Networking Devices",
        description:
          "Routers, switches, wireless access points, and other networking hardware.",
      },
      {
        name: "Network Accessories",
        description:
          "Ethernet cables, patch panels, RJ45 connectors, and networking installation accessories.",
      },
      {
        name: "Computers & Laptops",
        description:
          "Desktop computers, laptops, workstations, and computing systems.",
      },
      {
        name: "Storage Devices",
        description:
          "Solid-state drives, hard disk drives, USB flash drives, and external storage devices.",
      },
      {
        name: "Computer Accessories",
        description:
          "Keyboards, mice, monitors, webcams, and other computer peripherals.",
      },
      {
        name: "CCTV & Security",
        description:
          "IP cameras, NVRs, DVRs, surveillance equipment, and security accessories.",
      },
      {
        name: "Server & Rack Equipment",
        description:
          "Enterprise servers, rack cabinets, server rails, and data center equipment.",
      },
      {
        name: "Power & UPS",
        description:
          "Uninterruptible power supplies, power distribution units, and power protection equipment.",
      },
    ];

    for (const category of categories) {
      await client.query(
        "INSERT INTO categories (name, description) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING",
        [category.name, category.description],
      );
    }

    const categoryResult = await client.query("SELECT id, name FROM categories");

    const categoryIds = {};

    for (const category of categoryResult.rows) {
      categoryIds[category.name] = category.id;
    }

    logger.log(categoryIds);

    const defaultLocationResult = await client.query(
      "SELECT id FROM locations WHERE is_default = TRUE",
    );
    const defaultLocationId = defaultLocationResult.rows[0]?.id;
    if (!defaultLocationId) throw new Error("A default inventory location is required.");

    const items = [
      // Networking Devices
      {
        name: "Wireless Router",
        brand: "TP-Link",
        model: "Archer AX55",
        price: 89.99,
        quantity: 15,
        description: "Dual-band Wi-Fi 6 wireless router.",
        category_id: categoryIds["Networking Devices"],
      },
      {
        name: "Managed Network Switch",
        brand: "Cisco",
        model: "CBS250-24T-4G",
        price: 299.99,
        quantity: 8,
        description: "24-port managed Gigabit Ethernet switch.",
        category_id: categoryIds["Networking Devices"],
      },

      // Network Accessories
      {
        name: "Cat6 Ethernet Cable",
        brand: "UGREEN",
        model: "NW102",
        price: 8.99,
        quantity: 50,
        description: "High-speed Cat6 Ethernet network cable.",
        category_id: categoryIds["Network Accessories"],
      },
      {
        name: "RJ45 Connector Pack",
        brand: "D-Link",
        model: "RJ45-100",
        price: 12.5,
        quantity: 30,
        description: "Pack of 100 RJ45 Ethernet connectors.",
        category_id: categoryIds["Network Accessories"],
      },

      // Computers & Laptops
      {
        name: "Business Laptop",
        brand: "Dell",
        model: "Latitude 5450",
        price: 1199.99,
        quantity: 6,
        description: "Business-class laptop for professional workloads.",
        category_id: categoryIds["Computers & Laptops"],
      },
      {
        name: "Desktop Computer",
        brand: "HP",
        model: "ProDesk 400 G9",
        price: 799.99,
        quantity: 4,
        description: "Compact business desktop computer.",
        category_id: categoryIds["Computers & Laptops"],
      },

      // Storage Devices
      {
        name: "NVMe SSD",
        brand: "Samsung",
        model: "990 EVO 1TB",
        price: 89.99,
        quantity: 20,
        description: "1TB NVMe solid-state drive.",
        category_id: categoryIds["Storage Devices"],
      },
      {
        name: "External Hard Drive",
        brand: "Seagate",
        model: "Expansion 2TB",
        price: 74.99,
        quantity: 12,
        description: "Portable 2TB external USB hard drive.",
        category_id: categoryIds["Storage Devices"],
      },

      // Computer Accessories
      {
        name: "Wireless Keyboard",
        brand: "Logitech",
        model: "K270",
        price: 24.99,
        quantity: 18,
        description: "Wireless keyboard with numeric keypad.",
        category_id: categoryIds["Computer Accessories"],
      },
      {
        name: "Wireless Mouse",
        brand: "Logitech",
        model: "M185",
        price: 14.99,
        quantity: 25,
        description: "Compact wireless optical mouse.",
        category_id: categoryIds["Computer Accessories"],
      },

      // CCTV & Security
      {
        name: "IP Security Camera",
        brand: "Hikvision",
        model: "DS-2CD1023G2-I",
        price: 69.99,
        quantity: 10,
        description: "2MP network bullet security camera.",
        category_id: categoryIds["CCTV & Security"],
      },
      {
        name: "Network Video Recorder",
        brand: "Dahua",
        model: "NVR4108HS-8P-4KS2",
        price: 249.99,
        quantity: 5,
        description: "8-channel network video recorder.",
        category_id: categoryIds["CCTV & Security"],
      },

      // Server & Rack Equipment
      {
        name: "Rack Server",
        brand: "Dell",
        model: "PowerEdge R350",
        price: 1899.99,
        quantity: 3,
        description: "Enterprise rack server for business workloads.",
        category_id: categoryIds["Server & Rack Equipment"],
      },
      {
        name: "Network Rack Cabinet",
        brand: "APC",
        model: "NetShelter 12U",
        price: 399.99,
        quantity: 2,
        description: "12U rack cabinet for network equipment.",
        category_id: categoryIds["Server & Rack Equipment"],
      },

      // Power & UPS
      {
        name: "Line-Interactive UPS",
        brand: "APC",
        model: "BX1100C",
        price: 149.99,
        quantity: 9,
        description: "1100VA uninterruptible power supply.",
        category_id: categoryIds["Power & UPS"],
      },
      {
        name: "Online UPS",
        brand: "Eaton",
        model: "9E1000I",
        price: 499.99,
        quantity: 4,
        description: "1000VA online double-conversion UPS.",
        category_id: categoryIds["Power & UPS"],
      },
    ];

    logger.log(`Prepared ${items.length} inventory items.`);

    for (const [index, item] of items.entries()) {
      const sku = `SEED-${String(index + 1).padStart(4, "0")}`;
      const insertedItem = await client.query(
        `INSERT INTO items
      (sku, name, brand, model, price, quantity, unit, description, category_id)
     SELECT $1, $2, $3, $4, $5, $6, 'each', $7, $8
     WHERE NOT EXISTS (
       SELECT 1 FROM items WHERE sku = $1 OR (name = $2 AND brand = $3 AND model = $4)
     ) RETURNING id`,
        [
          sku,
          item.name,
          item.brand,
          item.model,
          item.price,
          item.quantity,
          item.description,
          item.category_id,
        ],
      );

      if (insertedItem.rows[0]) {
        const itemId = insertedItem.rows[0].id;
        await client.query(
          `INSERT INTO inventory_balances (item_id, location_id, quantity)
           VALUES ($1, $2, $3)`,
          [itemId, defaultLocationId, item.quantity],
        );
        if (item.quantity > 0) {
          await client.query(
            `INSERT INTO stock_movements
             (item_id, location_id, movement_type, quantity_delta, note)
             VALUES ($1, $2, 'receipt', $3, 'Seed opening stock')`,
            [itemId, defaultLocationId, item.quantity],
          );
        }
      }
    }

    logger.log("Inventory items processed successfully!");

    await client.query("COMMIT");

    logger.log("Database seeded successfully!");
    logger.log(`Categories processed: ${categories.length}`);
    logger.log(`Items processed: ${items.length}`);
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    logger.error("Database seeding failed:", error);
    if (db === pool) process.exitCode = 1;
    else throw error;
  } finally {
    if (client) client.release();
    if (db === pool) await db.end();
  }
}

if (require.main === module) seedDatabase();

module.exports = seedDatabase;
