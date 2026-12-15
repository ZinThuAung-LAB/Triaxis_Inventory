function createAuthController(pool, bcrypt) {
  async function getLogin(req, res) {
    if (req.session.admin) return res.redirect("/");
    res.render("auth/login", { error: null, username: "" });
  }

  async function postLogin(req, res) {
    const { username, password } = req.body;
    try {
      const result = await pool.query(
        "SELECT * FROM admins WHERE username = $1 AND is_active = TRUE",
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
        req.session.admin = { id: admin.id, username: admin.username, role: admin.role };
        if (admin.must_change_password) req.session.mustChangePassword = true;
        req.session.save((saveError) => {
          if (saveError) return res.status(500).send("Something went wrong");
          res.redirect(admin.must_change_password ? "/auth/password" : "/");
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

  async function getPasswordChange(req, res) { res.render("auth/password", { error: null }); }
  async function postPasswordChange(req, res) {
    const { current_password, new_password, confirm_password } = req.body;
    if (!new_password || new_password.length < 12 || new_password.length > 200 || new_password !== confirm_password) {
      return res.status(400).render("auth/password", { error: "Use a matching new password of at least 12 characters." });
    }
    try {
      const result = await pool.query("SELECT password_hash FROM admins WHERE id=$1", [req.session.admin.id]);
      if (!result.rows[0] || !(await bcrypt.compare(current_password || "", result.rows[0].password_hash))) {
        return res.status(400).render("auth/password", { error: "Current password is incorrect." });
      }
      const hash = await bcrypt.hash(new_password, 12);
      await pool.query("UPDATE admins SET password_hash=$1, must_change_password=FALSE WHERE id=$2", [hash, req.session.admin.id]);
      delete req.session.mustChangePassword;
      res.redirect("/");
    } catch (error) { return res.status(500).render("auth/password", { error: "Could not update password. Try again." }); }
  }

  return { getLogin, postLogin, logout, getPasswordChange, postPasswordChange };
}

module.exports = createAuthController;
