import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const defaultMigrationsDir = fileURLToPath(
  new URL("../database/", import.meta.url),
);

export async function runMigrations(
  pool,
  migrationsDir = defaultMigrationsDir,
) {
  const client = await pool.connect();
  let lockAcquired = false;

  try {
    await client.query("select pg_advisory_lock(hashtext($1))", [
      "thread-theory-schema-migrations",
    ]);
    lockAcquired = true;
    await client.query(`create table if not exists schema_migrations (
            version text primary key,
            applied_at timestamptz not null default now()
        )`);

    const migrations = (await readdir(migrationsDir))
      .filter((file) => /^\d+_[\w-]+\.sql$/.test(file))
      .sort();

    for (const version of migrations) {
      await client.query("begin");
      try {
        const applied = await client.query(
          "select 1 from schema_migrations where version=$1",
          [version],
        );

        if (applied.rowCount === 0) {
          const sql = await readFile(path.join(migrationsDir, version), "utf8");
          await client.query(sql);
          await client.query(
            "insert into schema_migrations(version) values($1)",
            [version],
          );
        }

        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    if (lockAcquired) {
      await client.query("select pg_advisory_unlock(hashtext($1))", [
        "thread-theory-schema-migrations",
      ]);
    }
    client.release();
  }
}
