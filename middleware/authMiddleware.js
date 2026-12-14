function isAuthenticated(req, res, next) {
  if (req.session.admin) {
    return next();
  }

  res.redirect("/auth/login");
}

module.exports = {
  isAuthenticated,
};


