require("dotenv").config();

const { Pool } = require("pg");

const isProduction = process.env.NODE_ENV === "production";

const requiredDatabaseSettings = isProduction
  ? ["DATABASE_URL"]
  : ["DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME"];
const missingSettings = requiredDatabaseSettings.filter(
  (setting) => !process.env[setting],
);

if (missingSettings.length > 0) {
  throw new Error(`Missing database configuration: ${missingSettings.join(", ")}`);
}

const pool = isProduction
  ? new Pool({
      connectionString: getProductionConnectionString(),
      ssl: {
        rejectUnauthorized: process.env.PGSSL_REJECT_UNAUTHORIZED !== "false",
      },
    })
  : new Pool({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    });

function getProductionConnectionString() {
  const databaseUrl = new URL(process.env.DATABASE_URL);
  // node-postgres lets SSL query parameters override the explicit TLS config.
  for (const parameter of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    databaseUrl.searchParams.delete(parameter);
  }
  return databaseUrl.toString();
}

module.exports = pool;
