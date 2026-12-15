const pool = require("../db/pool");

async function getAllAdmins() {
  const result = await pool.query(
    "SELECT id, username, role, is_active, created_at FROM admins ORDER BY username",
  );
  return result.rows;
}

async function createAdmin({ username, passwordHash, role }) {
  const result = await pool.query(
    `INSERT INTO admins (username, password_hash, role)
     VALUES ($1, $2, $3) RETURNING id, username, role, is_active, created_at`,
    [username, passwordHash, role],
  );
  return result.rows[0];
}

async function disableAdmin(id, actorId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (String(id) === String(actorId)) {
      const error = new Error("You cannot disable your own account.");
      error.code = "SELF_DISABLE";
      throw error;
    }
    const accounts = await client.query(
      "SELECT id, role, is_active FROM admins ORDER BY id FOR UPDATE",
    );
    const actor = accounts.rows.find((account) => String(account.id) === String(actorId));
    if (!actor || actor.role !== "owner" || !actor.is_active) {
      const error = new Error("An active owner account is required for this action.");
      error.code = "FORBIDDEN";
      throw error;
    }
    const target = accounts.rows.find((account) => String(account.id) === String(id));
    if (!target || !target.is_active) {
      await client.query("ROLLBACK");
      return false;
    }
    const activeOwners = accounts.rows.filter(
      (account) => account.role === "owner" && account.is_active,
    ).length;
    if (target.role === "owner" && activeOwners <= 1) {
      const error = new Error("The last active owner account cannot be disabled.");
      error.code = "LAST_OWNER";
      throw error;
    }
    await client.query("UPDATE admins SET is_active = FALSE WHERE id = $1", [id]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function resetAdminPassword(id, passwordHash) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("UPDATE admins SET password_hash=$1, must_change_password=TRUE WHERE id=$2 AND is_active=TRUE RETURNING id", [passwordHash, id]);
    if (!result.rows[0]) { await client.query("ROLLBACK"); return false; }
    await client.query(`DELETE FROM "session" WHERE sess -> 'admin' ->> 'id' = $1`, [String(id)]);
    await client.query("COMMIT");
    return true;
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  finally { client.release(); }
}

module.exports = { getAllAdmins, createAdmin, disableAdmin, resetAdminPassword };
