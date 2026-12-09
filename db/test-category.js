const categoryModel = require("../models/category");
const pool = require("./pool");

async function testCategories() {
  try {
    const categories = await categoryModel.getAllCategories();

    console.log("Categories:", categories);
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await pool.end();
  }
}

testCategories();
