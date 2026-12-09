import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runMigrations } from "../backend/migrate.js";

let tempDir;
afterEach(async () => { if (tempDir) await rm(tempDir, { recursive: true, force: true }); tempDir = undefined; });
const setup = async (files = ["001_first.sql", "002_second.sql", "notes.txt"]) => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "thread-migrations-"));
  for (const file of files) await writeFile(path.join(tempDir, file), `-- ${file}`);
};
const fakePool = ({ applied = new Set(), failOnSql = null } = {}) => {
  const statements = [];
  const client = {
    async query(sql, params = []) {
      statements.push([sql, params]);
      if (sql.startsWith("select 1 from schema_migrations")) return { rowCount: applied.has(params[0]) ? 1 : 0, rows: [] };
      if (failOnSql && sql === failOnSql) throw new Error("migration failed");
      return { rowCount: 0, rows: [] };
    },
    release: () => statements.push(["release", []]),
  };
  return { connect: async () => client, statements };
};

describe("runMigrations white-box branches", () => {
  it("Chỉ chạy migration SQL hợp lệ theo thứ tự và bỏ qua bản đã chạy", async () => {
    await setup();
    const pool = fakePool({ applied: new Set(["001_first.sql"]) });
    await runMigrations(pool, tempDir);
    const sql = pool.statements.map(([query]) => query);
    expect(sql).toContain("-- 002_second.sql");
    expect(sql).not.toContain("-- 001_first.sql");
    expect(sql).not.toContain("notes.txt");
    expect(sql.indexOf("begin")).toBeLessThan(sql.indexOf("-- 002_second.sql"));
    expect(sql).toContain("commit");
    expect(sql.at(-2)).toContain("pg_advisory_unlock");
    expect(sql.at(-1)).toBe("release");
  });

  it("Rollback khi migration lỗi, mở khóa và giải phóng client", async () => {
    await setup(["001_first.sql"]);
    const pool = fakePool({ failOnSql: "-- 001_first.sql" });
    await expect(runMigrations(pool, tempDir)).rejects.toThrow("migration failed");
    const sql = pool.statements.map(([query]) => query);
    expect(sql).toContain("rollback");
    expect(sql.some((query) => query.includes("pg_advisory_unlock"))).toBe(true);
    expect(sql.at(-1)).toBe("release");
  });

  it("Giải phóng client nhưng không mở khóa nếu chưa lấy được khóa", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "thread-migrations-"));
    const pool = fakePool({ failOnSql: "select pg_advisory_lock(hashtext($1))" });
    await expect(runMigrations(pool, tempDir)).rejects.toThrow("migration failed");
    const sql = pool.statements.map(([query]) => query);
    expect(sql.some((query) => query.includes("pg_advisory_unlock"))).toBe(false);
    expect(sql.at(-1)).toBe("release");
  });
});
