import dotenv from "dotenv";
import pg from "pg";
import { runMigrations } from "./migrate.js";

dotenv.config();

const connectionString =
  process.env.DATABASE_URL || "postgres://thread:thread@localhost:5433/thread";
const pool = new pg.Pool({ connectionString });

try {
  await runMigrations(pool);
  console.log("PostgreSQL schema and sample data are ready.");
} catch (error) {
  console.error("Could not initialize PostgreSQL:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
