const { Router } = require("express");
const categoryController = require("../controllers/categoryController");
const { createCategoryRules } = require("../validators/categoryValidator");

const router = Router();

router.get("/", categoryController.getAllCategories);
router.get("/new", categoryController.getNewCategoryForm);
router.post("/new", ...createCategoryRules, categoryController.createCategory);
router.get("/:id", categoryController.getCategory);

module.exports = router;
