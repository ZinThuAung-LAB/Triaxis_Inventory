const pool = require("../db/pool");

function createAuthMiddleware(database) {
  async function isAuthenticated(req, res, next) {
    const sessionAdmin = req.session.admin;
    if (!sessionAdmin) return res.redirect("/auth/login");

    try {
      const result = await database.query(
        "SELECT id, username, role, is_active, must_change_password FROM admins WHERE id = $1",
        [sessionAdmin.id],
      );
      const account = result.rows[0];
      if (!account || !account.is_active) {
        return req.session.destroy((error) => {
          if (error) return next(error);
          res.clearCookie("connect.sid");
          res.redirect("/auth/login");
        });
      }
      sessionAdmin.username = account.username;
      sessionAdmin.role = account.role;
      if (account.must_change_password && !(req.originalUrl || req.url || "").startsWith("/auth/password")) {
        return res.redirect("/auth/password");
      }
      return next();
    } catch (error) {
      return next(error);
    }
  }

  function requireRoles(...roles) {
    return (req, res, next) => {
      if (req.session.admin && roles.includes(req.session.admin.role)) {
        return next();
      }
      return res.status(403).render("errors/403");
    };
  }

  return { isAuthenticated, requireRoles };
}

module.exports = { ...createAuthMiddleware(pool), createAuthMiddleware };
