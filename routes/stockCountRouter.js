const { Router } = require("express");
const { body, param } = require("express-validator");
const controller = require("../controllers/stockCountController");
const { isAuthenticated, requireRoles } = require("../middleware/authMiddleware");

const router = Router();
const validId = (name) => param(name).isInt({ min: 1 });
router.use(isAuthenticated);
router.get("/", controller.index);
router.post("/", requireRoles("owner", "manager"),
  body("location_id").isInt({ min: 1, max: 2147483647 }),
  body("notes").optional({ values: "falsy" }).trim().isLength({ max: 1000 }), controller.create);
router.get("/:id", validId("id"), controller.show);
router.post("/:id/lines/:lineId", validId("id"), validId("lineId"),
  body("counted_quantity").matches(/^\d{1,9}(\.\d{1,3})?$/).withMessage("Enter a non-negative count with up to three decimal places.").toFloat(), controller.saveLine);
router.post("/:id/post", requireRoles("owner", "manager"), validId("id"), controller.post);
router.post("/:id/cancel", requireRoles("owner", "manager"), validId("id"), controller.cancel);
module.exports = router;
