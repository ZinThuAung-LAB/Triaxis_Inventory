function createAuthController(pool, bcrypt) {
  async function getLogin(req, res) {
    if (req.session.admin) return res.redirect("/");
    res.render("auth/login", { error: null, username: "" });
  }

  async function postLogin(req, res) {
    const { username, password } = req.body;
    try {
      const result = await pool.query(
        "SELECT * FROM admins WHERE username = $1",
        [username],
      );
      const admin = result.rows[0];
      if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
        return res.render("auth/login", {
          error: "Invalid username or password",
          username,
        });
      }

      req.session.regenerate((err) => {
        if (err) return res.status(500).send("Something went wrong");
        req.session.admin = { id: admin.id, username: admin.username };
        req.session.save((saveError) => {
          if (saveError) return res.status(500).send("Something went wrong");
          res.redirect("/");
        });
      });
    } catch {
      res.status(500).send("Something went wrong");
    }
  }

  function logout(req, res) {
    req.session.destroy((err) => {
      if (err) return res.status(500).send("Could not logout");
      res.clearCookie("connect.sid");
      res.redirect("/auth/login");
    });
  }

  return { getLogin, postLogin, logout };
}

module.exports = createAuthController;
