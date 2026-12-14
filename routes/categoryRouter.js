const { Router } = require("express");
const categoryController = require("../controllers/categoryController");
const { createCategoryRules } = require("../validators/categoryValidator");
const { isAuthenticated } = require("../middleware/authMiddleware");

const router = Router();

router.get("/", categoryController.getAllCategories);

router.get("/new", isAuthenticated, categoryController.getNewCategoryForm);
router.post(
  "/new",
  isAuthenticated,
  ...createCategoryRules,
  categoryController.createCategory,
);

router.get(
  "/:id/edit",
  isAuthenticated,
  categoryController.getEditCategoryForm,
);
router.post(
  "/:id/edit",
  isAuthenticated,
  ...createCategoryRules,
  categoryController.updateCategory,
);

router.post("/:id/delete", isAuthenticated, categoryController.deleteCategory);

router.get("/:id", categoryController.getCategory);

module.exports = router;
