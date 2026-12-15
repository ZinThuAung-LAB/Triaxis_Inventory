const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const createAuthController = require("./createAuthController");

module.exports = createAuthController(pool, bcrypt);
