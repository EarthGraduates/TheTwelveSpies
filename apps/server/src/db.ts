import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const issues = sqliteTable("issues", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  rawDemand: text("raw_demand").notNull(),
  demoFault: text("demo_fault").notNull(),
  status: text("status").notNull(),
  currentNode: text("current_node").notNull(),
  nodeStatuses: text("node_statuses").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const artifacts = sqliteTable("artifacts", {
  id: text("id").primaryKey(),
  issueId: text("issue_id").notNull(),
  kind: text("kind").notNull(),
  payload: text("payload").notNull(),
  markdown: text("markdown"),
  updatedAt: text("updated_at").notNull(),
});

export const gateLogs = sqliteTable("gate_logs", {
  id: text("id").primaryKey(),
  issueId: text("issue_id").notNull(),
  node: text("node").notNull(),
  result: text("result").notNull(),
  createdAt: text("created_at").notNull(),
});

export const ledger = sqliteTable("ledger", {
  id: text("id").primaryKey(),
  issueId: text("issue_id").notNull(),
  node: text("node").notNull(),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  estimatedCostUsd: text("estimated_cost_usd").notNull(),
  createdAt: text("created_at").notNull(),
});

export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export function openDatabase(filePath: string) {
  mkdirSync(dirname(filePath), { recursive: true });
  const sqlite = new Database(filePath);
  sqlite.exec("PRAGMA journal_mode = WAL;");
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      raw_demand TEXT NOT NULL,
      demo_fault TEXT NOT NULL,
      status TEXT NOT NULL,
      current_node TEXT NOT NULL,
      node_statuses TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS artifacts (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      payload TEXT NOT NULL,
      markdown TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS artifacts_issue_kind ON artifacts(issue_id, kind);
    CREATE TABLE IF NOT EXISTS gate_logs (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL,
      node TEXT NOT NULL,
      result TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ledger (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL,
      node TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      input_tokens INTEGER NOT NULL,
      output_tokens INTEGER NOT NULL,
      estimated_cost_usd TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  const db = drizzle({ client: sqlite });
  return { sqlite, db };
}
