const { Router } = require("express");
const { isAuthenticated } = require("../middleware/authMiddleware");
const controller = require("../controllers/reportsController");
const router = Router(); router.get("/", isAuthenticated, controller.index); module.exports = router;
