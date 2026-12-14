const { Router } = require("express");
const itemController = require("../controllers/itemController");
const { createItemRules } = require("../validators/itemValidator");
const { isAuthenticated } = require("../middleware/authMiddleware");

const router = Router();

router.get("/", itemController.getAllItems);
router.get("/new", isAuthenticated, itemController.getNewItemForm);
router.post(
  "/new",
  isAuthenticated,
  ...createItemRules,
  itemController.createItem,
);
router.get("/:id/edit", isAuthenticated, itemController.getEditItemForm);
router.post(
  "/:id/edit",
  isAuthenticated,
  ...createItemRules,
  itemController.updateItem,
);
router.post("/:id/delete", isAuthenticated, itemController.deleteItem);
router.get("/:id", itemController.getItem);

module.exports = router;
