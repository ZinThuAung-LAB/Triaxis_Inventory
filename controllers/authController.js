const bcrypt = require("bcryptjs");
const pool = require("../db/pool");

async function getLogin(req, res) {
  if (req.session.admin) {
    return res.redirect("/");
  }
  res.render("auth/login", {
    error: null,
    username: "",
  });
}

async function postLogin(req, res) {
  const { username, password } = req.body;

  try {
    const result = await pool.query(
      "SELECT * FROM admins WHERE username = $1",
      [username],
    );

    if (result.rows.length === 0) {
      return res.render("auth/login", {
        error: "Invalid username or password",
        username,
      });
    }

    const admin = result.rows[0];

    const passwordMatch = await bcrypt.compare(password, admin.password_hash);

    if (!passwordMatch) {
      return res.render("auth/login", {
        error: "Invalid username or password",
        username,
      });
    }

    req.session.regenerate((err) => {
      if (err) {
        console.error("Session regeneration error:", err);
        return res.status(500).send("Something went wrong");
      }

      req.session.admin = {
        id: admin.id,
        username: admin.username,
      };

      req.session.save((err) => {
        if (err) {
          console.error("Session save error:", err);
          return res.status(500).send("Something went wrong");
        }

        res.redirect("/");
      });
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).send("Something went wrong");
  }
}

async function logout(req, res) {
  req.session.destroy((err) => {
    if (err) {
      console.error("Logout error:", err);
      return res.status(500).send("Could not logout");
    }

    res.clearCookie("connect.sid");
    res.redirect("/auth/login");
  });
}

module.exports = {
  getLogin,
  postLogin,
  logout,
};
