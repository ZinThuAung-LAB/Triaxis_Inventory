const { Router } = require("express");
const itemController = require("../controllers/itemController");
const { createItemRules } = require("../validators/itemValidator");

const router = Router();

router.get("/", itemController.getAllItems);
router.get("/new", itemController.getNewItemForm);
router.post("/new", ...createItemRules, itemController.createItem);
router.get("/:id/edit", itemController.getEditItemForm);
router.post("/:id/edit", ...createItemRules, itemController.updateItem);
router.post("/:id/delete", itemController.deleteItem);
router.get("/:id", itemController.getItem);

module.exports = router;
