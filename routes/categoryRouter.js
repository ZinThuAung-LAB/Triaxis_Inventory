const { Router } = require("express");
const categoryController = require("../controllers/categoryController");
const { createCategoryRules } = require("../validators/categoryValidator");
const { isAuthenticated, requireRoles } = require("../middleware/authMiddleware");

const router = Router();

router.use(isAuthenticated);

router.get("/", categoryController.getAllCategories);

router.get("/new", requireRoles("owner", "manager"), categoryController.getNewCategoryForm);
router.post(
  "/new",
  requireRoles("owner", "manager"),
  ...createCategoryRules,
  categoryController.createCategory,
);

router.get(
  "/:id/edit",
  requireRoles("owner", "manager"),
  categoryController.getEditCategoryForm,
);
router.post(
  "/:id/edit",
  requireRoles("owner", "manager"),
  ...createCategoryRules,
  categoryController.updateCategory,
);

router.post("/:id/delete", requireRoles("owner"), categoryController.deleteCategory);

router.get("/:id", categoryController.getCategory);

module.exports = router;
