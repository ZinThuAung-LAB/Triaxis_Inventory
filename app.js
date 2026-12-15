const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const pool = require("./db/pool");
const express = require("express");
const categoryRouter = require("./routes/categoryRouter");
const itemRouter = require("./routes/itemRouter");
const dashboardController = require("./controllers/dashboardController");
const authRouter = require("./routes/authRouter");
const locationRouter = require("./routes/locationRouter");
const userRouter = require("./routes/userRouter");
const settingsRouter = require("./routes/settingsRouter");
const supplierRouter = require("./routes/supplierRouter");
const purchaseOrderRouter = require("./routes/purchaseOrderRouter");
const reportsRouter = require("./routes/reportsRouter");
const stockCountRouter = require("./routes/stockCountRouter");
const settingsModel = require("./models/settings");
const helmet = require("helmet");
const { csrfSync } = require("csrf-sync");
const { isAuthenticated } = require("./middleware/authMiddleware");

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be configured before starting the application.");
}

const { generateToken, csrfSynchronisedProtection } = csrfSync({
  getTokenFromRequest: (req) => req.body._csrf,
});

const app = express();
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

const PORT = process.env.PORT || 3000;

app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));

app.use(helmet());

app.use(
  session({
    store: new pgSession({
      pool: pool,
      tableName: "session",
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    },
  }),
);

app.use(csrfSynchronisedProtection);

app.use((req, res, next) => {
  res.locals.csrfToken = generateToken(req);
  next();
});

app.use(express.static("public"));
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.currentUser = req.session.admin || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

app.use(async (req, res, next) => {
  try {
    const appSettings = await settingsModel.getApplicationSettings();
    res.locals.appSettings = appSettings;
    res.locals.formatCurrency = (amount) => new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: appSettings.currency,
    }).format(Number(amount) || 0);
    next();
  } catch (error) {
    next(error);
  }
});

app.get("/", isAuthenticated, dashboardController.getDashboard);

app.use("/auth", authRouter);
app.use("/categories", categoryRouter);
app.use("/items/", itemRouter);
app.use("/locations", locationRouter);
app.use("/users", userRouter);
app.use("/settings", settingsRouter);
app.use("/suppliers", supplierRouter);
app.use("/purchase-orders", purchaseOrderRouter);
app.use("/reports", reportsRouter);
app.use("/counts", stockCountRouter);

app.use((req, res) => {
  res.status(404).render("errors/404");
});

app.use((err, req, res, next) => {
  console.error(err);

  if (err.status === 403 || err.statusCode === 403) {
    return res.status(403).render("errors/403");
  }

  res.status(500).render("errors/500");
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Triaxis Inventory running at http://localhost:${PORT}`);
});
