const { Router } = require("express");
const itemController = require("../controllers/itemController");
const { createItemRules, updateItemRules } = require("../validators/itemValidator");
const { isAuthenticated, requireRoles } = require("../middleware/authMiddleware");
const { body } = require("express-validator");

const router = Router();
const requireValidItemId = (req, res, next) => {
  const id = Number(req.params.id);
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    return res.status(404).send("Item not found");
  }
  return next();
};

router.use(isAuthenticated);

router.get("/", itemController.getAllItems);
router.get("/archived", requireRoles("owner"), itemController.getArchivedItems);
router.post("/:id/restore", requireValidItemId, requireRoles("owner"), itemController.restoreItem);
router.get("/new", requireRoles("owner", "manager"), itemController.getNewItemForm);
router.post("/new", requireRoles("owner", "manager"), ...createItemRules, itemController.createItem);
router.get("/:id/edit", requireValidItemId, requireRoles("owner", "manager"), itemController.getEditItemForm);
router.post("/:id/edit", requireValidItemId, requireRoles("owner", "manager"), ...updateItemRules, itemController.updateItem);
router.post("/:id/delete", requireValidItemId, requireRoles("owner"), itemController.deleteItem);
router.post(
  "/:id/movements",
  requireValidItemId,
  body("type").isIn(["receipt", "issue", "adjustment", "transfer"]).withMessage("Choose a valid stock action."),
  body("location_id").isInt({ min: 1, max: 2147483647 }).withMessage("Choose a location."),
  body("to_location_id").custom((value, { req }) => {
    if (req.body.type !== "transfer") return true;
    return /^\d+$/.test(String(value)) &&
      Number(value) >= 1 &&
      Number(value) <= 2147483647 &&
      String(value) !== String(req.body.location_id);
  }).withMessage("Transfers need a different destination location."),
  body("quantity")
    .matches(/^\d{1,9}(\.\d{1,3})?$/)
    .withMessage("Quantity must be non-negative with up to three decimal places.")
    .bail()
    .custom((quantity, { req }) => req.body.type === "adjustment" || Number(quantity) > 0)
    .withMessage("Enter a quantity greater than zero for receipts and issues."),
  body("note").trim().notEmpty().withMessage("A reason is required.").isLength({ max: 500 }),
  itemController.createStockMovement,
);
router.get("/:id", requireValidItemId, itemController.getItem);

module.exports = router;
