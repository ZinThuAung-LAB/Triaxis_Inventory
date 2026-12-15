const { Router } = require("express");
const categoryController = require("../controllers/categoryController");
const { createCategoryRules } = require("../validators/categoryValidator");
const { isAuthenticated } = require("../middleware/authMiddleware");

const router = Router();

router.use(isAuthenticated);

router.get("/", categoryController.getAllCategories);

router.get("/new", categoryController.getNewCategoryForm);
router.post(
  "/new",
  ...createCategoryRules,
  categoryController.createCategory,
);

router.get(
  "/:id/edit",
  categoryController.getEditCategoryForm,
);
router.post(
  "/:id/edit",
  ...createCategoryRules,
  categoryController.updateCategory,
);

router.post("/:id/delete", categoryController.deleteCategory);

router.get("/:id", categoryController.getCategory);

module.exports = router;
