const { Router } = require("express");
const { body } = require("express-validator");
const settingsController = require("../controllers/settingsController");
const { isAuthenticated, requireRoles } = require("../middleware/authMiddleware");

const router = Router();
router.use(isAuthenticated, requireRoles("owner"));

router.get("/", settingsController.getSettings);
router.post(
  "/",
  body("currency").isIn(["USD", "EUR", "GBP", "MMK", "SGD", "THB", "MYR", "JPY", "AUD", "CAD"])
    .withMessage("Choose a supported currency."),
  body("default_reorder_point").matches(/^\d{1,9}(\.\d{1,3})?$/)
    .withMessage("Enter a non-negative default reorder point with up to three decimal places.")
    .toFloat(),
  settingsController.updateSettings,
);

module.exports = router;
