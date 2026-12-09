const itemModel = require("../models/item");
const pool = require("./pool");

async function testItems() {
  try {
    const items = await itemModel.getAllItems();

    console.log("Inventory items:", items);

    const item = await itemModel.getItemById(1);

    console.log("Individual item:", item);
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await pool.end();
  }
}

testItems();