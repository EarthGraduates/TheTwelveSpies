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
  locale: text("locale").notNull().default("en"),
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

export const libraryEntries = sqliteTable("library_entries", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  tags: text("tags").notNull(),
  summary: text("summary").notNull(),
  body: text("body").notNull(),
  sourceLevel: text("source_level").notNull(),
  sourceUrl: text("source_url"),
  verificationStatus: text("verification_status").notNull(),
  sourceIssueId: text("source_issue_id"),
  sourceNode: text("source_node"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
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
      locale TEXT NOT NULL DEFAULT 'en',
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
    CREATE TABLE IF NOT EXISTS library_entries (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      tags TEXT NOT NULL,
      summary TEXT NOT NULL,
      body TEXT NOT NULL,
      source_level TEXT NOT NULL,
      source_url TEXT,
      verification_status TEXT NOT NULL,
      source_issue_id TEXT,
      source_node TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS library_category_idx ON library_entries(category);
    CREATE TABLE IF NOT EXISTS library_works (
      work_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      authority_tier INTEGER NOT NULL,
      tier_confirmed_by TEXT,
      issuer TEXT,
      scope TEXT,
      speciality TEXT NOT NULL,
      source_level TEXT NOT NULL,
      source_url TEXT,
      current_revision_id TEXT,
      status TEXT NOT NULL,
      flag TEXT NOT NULL,
      human_locked INTEGER NOT NULL,
      claim_key TEXT,
      tags TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS works_cat_tier_idx ON library_works(category, authority_tier, status);
    CREATE INDEX IF NOT EXISTS works_flag_idx ON library_works(flag);
    CREATE TABLE IF NOT EXISTS library_revisions (
      revision_id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL,
      revision_no INTEGER NOT NULL,
      parent_revision_id TEXT,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      body TEXT NOT NULL,
      tags TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      rank TEXT NOT NULL,
      revision_state TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      issue_id TEXT,
      node_id TEXT,
      run_id TEXT,
      reason TEXT NOT NULL,
      valid_from TEXT,
      valid_to TEXT,
      recorded_at TEXT NOT NULL,
      superseded_at TEXT,
      diff_patch TEXT
    );
    CREATE INDEX IF NOT EXISTS rev_work_idx ON library_revisions(work_id, revision_no);
    CREATE INDEX IF NOT EXISTS rev_issue_idx ON library_revisions(issue_id);
    CREATE TABLE IF NOT EXISTS library_change_ledger (
      seq INTEGER PRIMARY KEY,
      at TEXT NOT NULL,
      action TEXT NOT NULL,
      work_id TEXT,
      revision_id TEXT,
      conflict_id TEXT,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      issue_id TEXT,
      node_id TEXT,
      reason TEXT NOT NULL,
      before_hash TEXT,
      after_hash TEXT,
      prev_entry_hash TEXT,
      entry_hash TEXT
    );
    CREATE INDEX IF NOT EXISTS ledger_issue_idx ON library_change_ledger(issue_id, seq);
    CREATE INDEX IF NOT EXISTS ledger_work_idx ON library_change_ledger(work_id, seq);
    CREATE TABLE IF NOT EXISTS task_library_changes (
      issue_id TEXT NOT NULL,
      run_id TEXT NOT NULL,
      node_id TEXT NOT NULL,
      work_id TEXT NOT NULL,
      revision_id TEXT,
      change_kind TEXT NOT NULL,
      conflict_id TEXT,
      at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS library_relations (
      from_work_id TEXT NOT NULL,
      to_work_id TEXT NOT NULL,
      relation TEXT NOT NULL,
      created_by_issue TEXT,
      at TEXT NOT NULL,
      PRIMARY KEY (from_work_id, to_work_id, relation)
    );
    CREATE INDEX IF NOT EXISTS rel_to_idx ON library_relations(to_work_id, relation);
    CREATE TABLE IF NOT EXISTS library_conflicts (
      conflict_id TEXT PRIMARY KEY,
      work_a TEXT NOT NULL,
      revision_a TEXT NOT NULL,
      work_b TEXT NOT NULL,
      revision_b TEXT NOT NULL,
      conflict_type TEXT NOT NULL,
      rule_applied TEXT,
      detected_by TEXT NOT NULL,
      detected_issue_id TEXT,
      detected_at TEXT NOT NULL,
      status TEXT NOT NULL,
      resolution TEXT,
      resolved_by TEXT,
      resolved_reason TEXT,
      resolved_at TEXT,
      tenth_man_suggestion TEXT,
      evidence TEXT
    );
    CREATE INDEX IF NOT EXISTS conflicts_status_idx ON library_conflicts(status, conflict_type);
  `);
  try {
    sqlite.exec("ALTER TABLE issues ADD COLUMN locale TEXT NOT NULL DEFAULT 'en'");
  } catch {
    // Column already exists on upgraded databases.
  }
  const db = drizzle({ client: sqlite });
  return { sqlite, db };
}
