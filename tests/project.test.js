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
const { isAuthenticated } = require("../middleware/authMiddleware");
const { resolveCategoryFilter } = require("../lib/categoryFilter");
const createAuthController = require("../controllers/createAuthController");
const seedDatabase = require("../seed");

test("price validation accepts the NUMERIC(10,2) limits and rejects excess precision or range", async () => {
  const priceRule = createItemRules[4];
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

test("authentication middleware redirects guests and passes authenticated sessions", () => {
  let nextCalled = false;
  const response = { redirect(path) { this.path = path; } };
  isAuthenticated({ session: {} }, response, () => { nextCalled = true; });
  assert.equal(response.path, "/auth/login");
  assert.equal(nextCalled, false);

  isAuthenticated({ session: { admin: { id: 1 } } }, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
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
