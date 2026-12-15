const bcrypt = require("bcryptjs");
const adminModel = require("../models/admin");
const { validationResult, matchedData } = require("express-validator");
const crypto = require("node:crypto");

exports.getUsers = async (req, res) => {
  try {
    const users = await adminModel.getAllAdmins();
    res.render("users/index", { users, errors: [], formData: {} });
  } catch (error) {
    console.error("Error loading users:", error);
    res.status(500).send("Server Error");
  }
};

exports.createUser = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).render("users/index", {
      users: await adminModel.getAllAdmins(),
      errors: errors.array(),
      formData: req.body,
    });
  }

  const { username, password, role } = matchedData(req);
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    await adminModel.createAdmin({ username, passwordHash, role });
    res.redirect("/users");
  } catch (error) {
    if (error.code === "23505") {
      return res.status(400).render("users/index", {
        users: await adminModel.getAllAdmins(),
        errors: [{ msg: "That username is already in use." }],
        formData: req.body,
      });
    }
    console.error("Error creating user:", error);
    res.status(500).send("Server Error");
  }
};

exports.disableUser = async (req, res) => {
  if (!validationResult(req).isEmpty()) {
    return res.status(400).send("Invalid account identifier.");
  }
  try {
    await adminModel.disableAdmin(req.params.id, req.session.admin.id);
    res.redirect("/users");
  } catch (error) {
    if (["SELF_DISABLE", "LAST_OWNER", "FORBIDDEN"].includes(error.code)) {
      return res.status(400).render("users/index", {
        users: await adminModel.getAllAdmins(),
        errors: [{ msg: error.message }],
        formData: {},
      });
    }
    console.error("Error disabling user:", error);
    res.status(500).send("Server Error");
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const temporaryPassword = crypto.randomBytes(15).toString("base64url");
    const hash = await bcrypt.hash(temporaryPassword, 12);
    const reset = await adminModel.resetAdminPassword(req.params.id, hash);
    if (!reset) return res.status(404).render("errors/404");
    const users = await adminModel.getAllAdmins();
    return res.render("users/index", { users, errors: [], formData: {}, temporaryPassword, resetUsername: users.find(u => String(u.id) === String(req.params.id))?.username });
  } catch (error) { next(error); }
};
