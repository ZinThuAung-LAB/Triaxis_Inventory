const express = require("express");
const categoryRouter = require("./routes/categoryRouter");
const itemRouter = require("./routes/itemRouter");
const dashboardController = require("./controllers/dashboardController");

const app = express();
const PORT = 3000;

app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));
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
