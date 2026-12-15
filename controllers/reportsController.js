const itemModel = require("../models/item");
exports.index = async (req, res, next) => {
  const today = new Date().toISOString().slice(0, 10);
  const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  const fromDate = validDate(req.query.from) ? req.query.from : new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  const toDate = validDate(req.query.to) ? req.query.to : today;
  if (fromDate > toDate) return res.status(400).send("Start date must be on or before end date.");
  try { res.render("reports/index", { ...await itemModel.getInventoryReport(fromDate, toDate), fromDate, toDate }); }
  catch (error) { next(error); }
};
