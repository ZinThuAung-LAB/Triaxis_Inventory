const countModel = require("../models/stockCount");
const locationModel = require("../models/location");
const { validationResult, matchedData } = require("express-validator");

exports.index = async (req, res, next) => {
  try {
    const [counts, locations] = await Promise.all([countModel.getAllCounts(), locationModel.getAllLocations()]);
    const selectedLocation = /^\d+$/.test(String(req.query.location_id || "")) ? Number(req.query.location_id) : null;
    res.render("counts/index", { counts, locations, errors: [], selectedLocation });
  } catch (error) { next(error); }
};

exports.create = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const [counts, locations] = await Promise.all([countModel.getAllCounts(), locationModel.getAllLocations()]);
    return res.status(400).render("counts/index", { counts, locations, errors: errors.array(), selectedLocation: Number(req.body.location_id) || null });
  }
  try {
    const data = matchedData(req);
    const id = await countModel.createCount({ locationId: data.location_id, adminId: req.session.admin.id, notes: data.notes });
    req.session.flash = { kind: "success", message: "Stock count opened. Inventory movements at this location are paused until you post or cancel it." };
    res.redirect(`/counts/${id}`);
  } catch (error) {
    if (["UNKNOWN_LOCATION", "COUNT_ALREADY_OPEN"].includes(error.code)) {
      const [counts, locations] = await Promise.all([countModel.getAllCounts(), locationModel.getAllLocations()]);
      return res.status(409).render("counts/index", { counts, locations, errors: [{ msg: error.message }], selectedLocation: Number(req.body.location_id) || null });
    }
    next(error);
  }
};

exports.show = async (req, res, next) => {
  try {
    const count = await countModel.getCountById(req.params.id);
    if (!count) return res.status(404).render("errors/404");
    res.render("counts/show", {
      count,
      error: req.query.error || null,
      success: res.locals.flash?.kind === "success" ? res.locals.flash.message : null,
    });
  } catch (error) { next(error); }
};

exports.saveLine = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.redirect(`/counts/${req.params.id}?error=${encodeURIComponent(errors.array()[0].msg)}`);
  try {
    const data = matchedData(req);
    const result = await countModel.saveCountLine({
      countId: req.params.id,
      lineId: req.params.lineId,
      quantity: data.counted_quantity,
      adminId: req.session.admin.id,
    });
    if (!result) return res.status(404).render("errors/404");
    res.redirect(`/counts/${req.params.id}`);
  } catch (error) {
    if (error.code === "COUNT_CLOSED") return res.redirect(`/counts/${req.params.id}?error=${encodeURIComponent(error.message)}`);
    next(error);
  }
};

exports.post = async (req, res, next) => {
  try {
    const result = await countModel.postCount({ countId: req.params.id, adminId: req.session.admin.id });
    if (!result) return res.status(404).render("errors/404");
    req.session.flash = { kind: "success", message: `${result.countNumber} posted. ${result.varianceLines} stock variance(s) recorded in the audit trail.` };
    res.redirect(`/counts/${req.params.id}`);
  } catch (error) {
    if (["COUNT_CLOSED", "COUNT_INCOMPLETE", "COUNT_HAS_ARCHIVED_ITEMS", "UNKNOWN_LOCATION"].includes(error.code)) {
      return res.redirect(`/counts/${req.params.id}?error=${encodeURIComponent(error.message)}`);
    }
    next(error);
  }
};

exports.cancel = async (req, res, next) => {
  try {
    const result = await countModel.cancelCount(req.params.id);
    if (!result) return res.redirect(`/counts/${req.params.id}?error=Count+is+already+closed`);
    req.session.flash = { kind: "success", message: "Stock count cancelled. No inventory quantities were changed." };
    res.redirect(`/counts/${req.params.id}`);
  } catch (error) { next(error); }
};
