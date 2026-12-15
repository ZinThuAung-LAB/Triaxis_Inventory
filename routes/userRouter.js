const { Router } = require("express");
const { body, param } = require("express-validator");
const userController = require("../controllers/userController");
const { isAuthenticated, requireRoles } = require("../middleware/authMiddleware");

const router = Router();
router.use(isAuthenticated, requireRoles("owner"));

router.get("/", userController.getUsers);
router.post(
  "/",
  body("username").trim().notEmpty().withMessage("Username is required.").isLength({ max: 100 }),
  body("password").isLength({ min: 12, max: 200 }).withMessage("Use a password between 12 and 200 characters."),
  body("role").isIn(["manager", "staff"]).withMessage("Choose a valid role."),
  userController.createUser,
);
router.post(
  "/:id/disable",
  param("id").isInt({ min: 1, max: 2147483647 }),
  userController.disableUser,
);
router.post("/:id/reset-password", param("id").isInt({ min: 1, max: 2147483647 }), userController.resetPassword);

module.exports = router;
