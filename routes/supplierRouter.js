const { Router } = require("express");
const { isAuthenticated, requireRoles } = require("../middleware/authMiddleware");
const controller = require("../controllers/supplierController");
const router = Router();
router.use(isAuthenticated);
router.get("/", controller.index);
router.post("/", requireRoles("owner", "manager"), controller.create);
module.exports = router;
