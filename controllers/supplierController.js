const supplierModel = require("../models/supplier");

exports.index = async (req, res, next) => {
  try { res.render("suppliers/index", { suppliers: await supplierModel.getAllSuppliers(), error: null, values: {} }); }
  catch (error) { next(error); }
};

exports.create = async (req, res, next) => {
  const values = req.body;
  const name = String(values.name || "").trim();
  if (!name || name.length > 160) return res.status(400).render("suppliers/index", { suppliers: await supplierModel.getAllSuppliers(), error: "Supplier name is required (160 characters maximum).", values });
  try {
    await supplierModel.createSupplier({ ...values, name });
    res.redirect("/suppliers");
  } catch (error) {
    if (error.code === "23505") return res.status(400).render("suppliers/index", { suppliers: await supplierModel.getAllSuppliers(), error: "A supplier with that name already exists.", values });
    next(error);
  }
};
