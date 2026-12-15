const { Router } = require("express");
const { body } = require("express-validator");
const locationController = require("../controllers/locationController");
const { isAuthenticated, requireRoles } = require("../middleware/authMiddleware");

const router = Router();
router.use(isAuthenticated);

router.get("/", locationController.getAllLocations);
router.get("/:id", (req, res, next) => {
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(Number(req.params.id)) || Number(req.params.id) < 1 || Number(req.params.id) > 2147483647) return res.status(404).render("errors/404");
  next();
}, locationController.getLocationInventory);
router.post(
  "/",
  requireRoles("owner", "manager"),
  body("name").trim().notEmpty().withMessage("Location name is required.").isLength({ max: 100 }),
  body("description").trim().isLength({ max: 300 }),
  locationController.createLocation,
);

module.exports = router;
