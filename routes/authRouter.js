const { Router } = require("express");
const authController = require("../controllers/authController");
const { rateLimit } = require("express-rate-limit");
const { isAuthenticated } = require("../middleware/authMiddleware");

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,

  handler: (req, res) => {
    res.status(429).render("auth/login", {
      error: "Too many login attempts. Please try again after 15 minutes.",
      username: req.body.username || "",
    });
  },
});

const authRouter = Router();

authRouter.get("/login", authController.getLogin);
authRouter.post("/login", loginLimiter, authController.postLogin);
authRouter.get("/password", isAuthenticated, authController.getPasswordChange);
authRouter.post("/password", isAuthenticated, authController.postPasswordChange);

authRouter.post("/logout", authController.logout);

module.exports = authRouter;
