const dashboardModel = require("../models/dashboard");

exports.getDashboard = async (req, res) => {
  try {
    const [stats, lowStockItems, recentMovements, openPurchaseOrders, locationSummary] = await Promise.all([
      dashboardModel.getDashboardOverview(),
      dashboardModel.getLowStockItems(),
      dashboardModel.getRecentMovements(),
      dashboardModel.getOpenPurchaseOrders(),
      dashboardModel.getLocationStockSummary(),
    ]);

    res.render("dashboard", { stats, lowStockItems, recentMovements, openPurchaseOrders, locationSummary });
  } catch (error) {
    console.error("Error loading dashboard", error);
    res.status(500).send("Server Errror");
  }
};
