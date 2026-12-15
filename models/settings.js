const pool = require("../db/pool");

const defaults = { currency: "USD", defaultReorderPoint: 10 };
let cache;
let expiresAt = 0;

async function getApplicationSettings() {
  if (cache && Date.now() < expiresAt) return cache;
  const result = await pool.query(
    "SELECT setting_key, setting_value FROM app_settings WHERE setting_key = ANY($1::text[])",
    [["currency", "default_reorder_point"]],
  );
  const values = Object.fromEntries(result.rows.map((row) => [row.setting_key, row.setting_value]));
  cache = {
    currency: values.currency || defaults.currency,
    defaultReorderPoint: Number(values.default_reorder_point ?? defaults.defaultReorderPoint),
  };
  expiresAt = Date.now() + 30_000;
  return cache;
}

async function updateApplicationSettings({ currency, defaultReorderPoint, adminId }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const [key, value] of [
      ["currency", currency],
      ["default_reorder_point", String(defaultReorderPoint)],
    ]) {
      await client.query(
        `INSERT INTO app_settings (setting_key, setting_value, updated_by_admin_id, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (setting_key) DO UPDATE
           SET setting_value = EXCLUDED.setting_value,
               updated_by_admin_id = EXCLUDED.updated_by_admin_id,
               updated_at = NOW()`,
        [key, value, adminId],
      );
    }
    await client.query("COMMIT");
    cache = null;
    expiresAt = 0;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { getApplicationSettings, updateApplicationSettings };
