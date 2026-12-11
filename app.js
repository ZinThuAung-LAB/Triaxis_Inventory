const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const pool = require("./db/pool");
const express = require("express");
const categoryRouter = require("./routes/categoryRouter");
const itemRouter = require("./routes/itemRouter");
const dashboardController = require("./controllers/dashboardController");

const app = express();
const PORT = 3000;

app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));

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
      secure: false,
      sameSite: "lax",
    },
  }),
);

app.use(express.static("public"));
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

app.get("/", dashboardController.getDashboard);

app.use("/categories", categoryRouter);
app.use("/items/", itemRouter);

app.listen(PORT, () => {
  console.log(`Triaxis Inventory running at http://localhost:${PORT}`);
});
