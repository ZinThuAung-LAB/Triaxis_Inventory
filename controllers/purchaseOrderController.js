const po = require("../models/purchaseOrder");
const supplier = require("../models/supplier");
const item = require("../models/item");
const location = require("../models/location");

exports.index = async (req, res, next) => { try { res.render("purchase-orders/index", { orders: await po.getAllPurchaseOrders() }); } catch (e) { next(e); } };
exports.createForm = async (req, res, next) => {
  try { const [suppliers, items] = await Promise.all([supplier.getAllSuppliers(), item.getAllItems("", "", "name", 1, 500)]); res.render("purchase-orders/new", { suppliers, items, error: null }); }
  catch (e) { next(e); }
};
exports.create = async (req, res, next) => {
  const ids = [].concat(req.body.item_id || []), quantities = [].concat(req.body.quantity || []), costs = [].concat(req.body.unit_cost || []);
  const lines = ids.map((itemId, i) => ({ itemId: Number(itemId), quantity: Number(quantities[i]), unitCost: Number(costs[i]), rawQuantity: quantities[i], rawCost: costs[i] }));
  if (!/^\d+$/.test(String(req.body.supplier_id || "")) || !lines.length || String(req.body.notes || "").length > 1000 || lines.some((l) => !Number.isInteger(l.itemId) || l.itemId < 1 || !/^\d{1,9}(\.\d{1,3})?$/.test(String(l.rawQuantity)) || !Number.isFinite(l.quantity) || l.quantity <= 0 || !/^\d{1,8}(\.\d{1,2})?$/.test(String(l.rawCost)) || !Number.isFinite(l.unitCost) || l.unitCost < 0) || new Set(lines.map((l) => l.itemId)).size !== lines.length) {
    const [suppliers, items] = await Promise.all([supplier.getAllSuppliers(), item.getAllItems("", "", "name", 1, 500)]);
    return res.status(400).render("purchase-orders/new", { suppliers, items, error: "Add unique products with a positive quantity and valid unit cost." });
  }
  try { const id = await po.createPurchaseOrder({ supplierId: Number(req.body.supplier_id), adminId: req.session.admin.id, currency: res.locals.appSettings.currency, notes: req.body.notes, lines: lines.map(({ itemId, quantity, unitCost }) => ({ itemId, quantity, unitCost })) }); res.redirect(`/purchase-orders/${id}`); }
  catch (e) { if (["INVALID_SUPPLIER", "INVALID_ITEMS"].includes(e.code)) return res.status(400).send(e.message); next(e); }
};
exports.show = async (req, res, next) => {
  try { const [order, locations] = await Promise.all([po.getPurchaseOrderById(req.params.id), location.getAllLocations()]); if (!order) return res.status(404).render("errors/404"); res.render("purchase-orders/show", { order, locations, error: req.query.error || null, flash: res.locals.flash }); }
  catch (e) { next(e); }
};
exports.markOrdered = async (req, res, next) => { try { const result = await po.markPurchaseOrderOrdered(req.params.id); if (!result) return res.status(409).send("Purchase order is no longer a draft."); req.session.flash = { kind: "success", message: "Purchase order marked as ordered." }; res.redirect(`/purchase-orders/${req.params.id}`); } catch (e) { next(e); } };
exports.cancel = async (req, res, next) => { try { const result = await po.cancelPurchaseOrder(req.params.id); if (!result) { req.session.flash = { kind: "error", message: "This purchase order can no longer be cancelled." }; return res.redirect(`/purchase-orders/${req.params.id}`); } req.session.flash = { kind: "success", message: "Purchase order cancelled. Any stock already received remains in inventory." }; res.redirect(`/purchase-orders/${req.params.id}`); } catch (e) { next(e); } };
exports.receive = async (req, res, next) => {
  const quantity = Number(req.body.quantity);
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(String(req.body.quantity || "")) || !Number.isFinite(quantity) || quantity <= 0 || !/^\d+$/.test(String(req.body.line_id || "")) || !/^\d+$/.test(String(req.body.location_id || ""))) return res.redirect(`/purchase-orders/${req.params.id}?error=Enter+a+valid+positive+quantity`);
  try { const result = await po.receivePurchaseOrderLine({ orderId: Number(req.params.id), lineId: Number(req.body.line_id), locationId: Number(req.body.location_id), adminId: req.session.admin.id, quantity }); if (!result) return res.status(404).render("errors/404"); res.redirect(`/purchase-orders/${req.params.id}`); }
  catch (e) { if (e.code) return res.redirect(`/purchase-orders/${req.params.id}?error=${encodeURIComponent(e.message)}`); next(e); }
};
