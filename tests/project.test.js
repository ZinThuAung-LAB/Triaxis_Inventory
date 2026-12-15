const { test } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { validationResult } = require("express-validator");

process.env.DB_HOST ||= "localhost";
process.env.DB_PORT ||= "5432";
process.env.DB_USER ||= "test";
process.env.DB_PASSWORD ||= "test";
process.env.DB_NAME ||= "test";
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";

const { createItemRules } = require("../validators/itemValidator");
const { createAuthMiddleware } = require("../middleware/authMiddleware");
const { resolveCategoryFilter } = require("../lib/categoryFilter");
const createAuthController = require("../controllers/createAuthController");
const itemModel = require("../models/item");
const seedDatabase = require("../seed");

test("price validation accepts the NUMERIC(10,2) limits and rejects excess precision or range", async () => {
  const priceRule = createItemRules[5];
  for (const price of ["0", "12", "12.3", "99999999.99"]) {
    const req = { body: { price }, query: {}, params: {} };
    await priceRule.run(req);
    assert.deepEqual(validationResult(req).array(), [], `${price} should be valid`);
  }
  for (const price of ["-0.01", "100000000", "1.999", "1e2"]) {
    const req = { body: { price }, query: {}, params: {} };
    await priceRule.run(req);
    assert.equal(validationResult(req).isEmpty(), false, `${price} should be invalid`);
  }
});

test("authentication middleware redirects guests and refreshes active account roles", async () => {
  const auth = createAuthMiddleware({
    async query() { return { rows: [{ id: 1, username: "admin", role: "owner", is_active: true }] }; },
  });
  let nextCalled = false;
  const response = { redirect(path) { this.path = path; } };
  await auth.isAuthenticated({ session: {} }, response, () => { nextCalled = true; });
  assert.equal(response.path, "/auth/login");
  assert.equal(nextCalled, false);

  const req = { session: { admin: { id: 1 } } };
  await auth.isAuthenticated(req, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(req.session.admin.role, "owner");
});

test("category filter rejects malformed and unknown category IDs with a clear error", () => {
  const categories = [{ id: 3 }, { id: 8 }];
  assert.deepEqual(resolveCategoryFilter("8", categories), { categoryId: "8", error: null });
  assert.equal(resolveCategoryFilter("abc", categories).categoryId, "");
  assert.match(resolveCategoryFilter("abc", categories).error, /invalid/i);
  assert.equal(resolveCategoryFilter("99", categories).categoryId, "");
  assert.match(resolveCategoryFilter("99", categories).error, /invalid/i);
  assert.deepEqual(resolveCategoryFilter(undefined, categories), { categoryId: "", error: null });
});

test("login regenerates the session and logout destroys it", async () => {
  const hash = await bcrypt.hash("correct horse", 4);
  const controller = createAuthController(
    { async query() { return { rows: [{ id: 7, username: "admin", password_hash: hash }] }; } },
    bcrypt,
  );
  const response = {
    redirect(path) { this.path = path; return this; },
    render(view, data) { this.view = view; this.data = data; },
    status(code) { this.code = code; return this; },
    send(message) { this.message = message; },
    clearCookie(name) { this.clearedCookie = name; },
  };
  const request = {
    body: { username: "admin", password: "correct horse" },
    session: {
      regenerate(callback) { callback(null); },
      save(callback) { callback(null); },
      destroy(callback) { callback(null); },
    },
  };

  await controller.postLogin(request, response);
  assert.equal(request.session.admin.username, "admin");
  assert.equal(response.path, "/");

  controller.logout(request, response);
  assert.equal(response.clearedCookie, "connect.sid");
  assert.equal(response.path, "/auth/login");
});

test("login rejects an incorrect password without creating an authenticated session", async () => {
  const hash = await bcrypt.hash("correct horse", 4);
  const controller = createAuthController(
    { async query() { return { rows: [{ id: 7, username: "admin", password_hash: hash }] }; } },
    bcrypt,
  );
  let regenerated = false;
  const response = { render(view, data) { this.view = view; this.data = data; } };
  const request = {
    body: { username: "admin", password: "wrong password" },
    session: { regenerate() { regenerated = true; } },
  };

  await controller.postLogin(request, response);
  assert.equal(response.view, "auth/login");
  assert.equal(response.data.error, "Invalid username or password");
  assert.equal(regenerated, false);
});

test("seed can run repeatedly without inserting duplicate seed rows", async () => {
  const categories = new Map();
  const items = new Set();
  let transactionCount = 0;
  let releaseCount = 0;
  const client = {
    async query(sql, values = []) {
      if (sql === "BEGIN") transactionCount += 1;
      if (sql.startsWith("INSERT INTO categories")) {
        if (!categories.has(values[0])) categories.set(values[0], categories.size + 1);
      }
      if (sql.startsWith("SELECT id, name FROM categories")) {
        return { rows: [...categories].map(([name, id]) => ({ id, name })) };
      }
      if (sql.startsWith("SELECT id FROM locations")) return { rows: [{ id: 1 }] };
      if (sql.includes("WHERE NOT EXISTS")) items.add(values.slice(0, 3).join("|"));
      return { rows: [] };
    },
    release() { releaseCount += 1; },
  };
  const db = { async connect() { return client; } };
  const logger = { log() {}, error(message, error) { throw error; } };
  const env = { NODE_ENV: "production", DATABASE_URL: "postgres://test" };

  await seedDatabase({ db, env, logger });
  await seedDatabase({ db, env, logger });

  assert.equal(transactionCount, 2);
  assert.equal(categories.size, 8);
  assert.equal(items.size, 16);
  assert.equal(releaseCount, 2);
});

test("stock transfer deducts from source and adds the same amount to destination", async () => {
  const balances = new Map([[1, 10], [2, 2]]);
  const movements = [];
  const client = {
    async query(sql, values = []) {
      if (sql === "BEGIN" || sql === "COMMIT") return { rowCount: 0, rows: [] };
      if (sql.includes("SELECT id FROM items WHERE id = $1 AND is_active = TRUE FOR UPDATE")) return { rows: [{ id: 3 }] };
      if (sql.includes("SELECT id, name FROM locations")) return { rows: [{ id: 1, name: "Main Warehouse" }, { id: 2, name: "Branch" }] };
      if (sql.includes("SELECT c.count_number,l.name FROM inventory_counts")) return { rows: [] };
      if (sql.includes("INSERT INTO inventory_balances")) return { rowCount: 0, rows: [] };
      if (sql.includes("SELECT location_id, quantity FROM inventory_balances")) {
        return { rows: [...balances].map(([location_id, quantity]) => ({ location_id, quantity })) };
      }
      if (sql.includes("quantity = quantity - $3")) { balances.set(values[1], balances.get(values[1]) - values[2]); return { rowCount: 1, rows: [] }; }
      if (sql.includes("quantity = quantity + $3")) { balances.set(values[1], balances.get(values[1]) + values[2]); return { rowCount: 1, rows: [] }; }
      if (sql.includes("INSERT INTO stock_movements")) {
        movements.push({ locationId: values[1], delta: values[3], transferId: values[5] });
        movements.push({ locationId: values[6], delta: values[7], transferId: values[5] });
        return { rowCount: 2, rows: [] };
      }
      throw new Error(`Unexpected transfer query: ${sql}`);
    },
    release() {},
  };
  const database = { async connect() { return client; } };

  const transfer = await itemModel.createStockTransfer({
    itemId: 3,
    fromLocationId: 1,
    toLocationId: 2,
    adminId: 8,
    quantity: 4,
    note: "Branch replenishment",
  }, database);

  assert.equal(balances.get(1), 6);
  assert.equal(balances.get(2), 6);
  assert.equal(movements.length, 2);
  assert.deepEqual(movements.map(({ locationId, delta }) => [locationId, delta]), [[1, -4], [2, 4]]);
  assert.equal(movements[0].transferId, movements[1].transferId);
  assert.equal(transfer.fromLocationName, "Main Warehouse");
  assert.equal(transfer.toLocationName, "Branch");
});
