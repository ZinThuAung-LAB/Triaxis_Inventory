const dashboardModel = require("../models/dashboard");

exports.getDashboard = async (req, res) => {
  try {
    const [stats, lowStockItems] = await Promise.all([
      dashboardModel.getDashboardStats(),
      dashboardModel.getLowStockItems(),
    ]);

    res.render("dashboard", { stats, lowStockItems });
  } catch (error) {
    console.error("Error loading dashboard", error);
    res.status(500).send("Server Errror");
  }
};
