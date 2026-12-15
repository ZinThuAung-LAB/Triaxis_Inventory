const settingsModel = require("../models/settings");
const { validationResult, matchedData } = require("express-validator");

exports.getSettings = (req, res) => {
  res.render("settings/index", { errors: [] });
};

exports.updateSettings = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).render("settings/index", { errors: errors.array() });
  }
  try {
    const data = matchedData(req);
    await settingsModel.updateApplicationSettings({
      currency: data.currency,
      defaultReorderPoint: data.default_reorder_point,
      adminId: req.session.admin.id,
    });
    res.redirect("/settings");
  } catch (error) {
    console.error("Error updating settings:", error);
    res.status(500).send("Server Error");
  }
};
