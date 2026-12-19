import {
  DEFAULT_ROLE_ACLS,
  defaultProviderSettings,
  defaultRoleModels,
  normalizeAcl,
  seedLibraryEntries,
  ensureCharter,
  LibraryCatalog,
  type ArtifactKind,
  type GovernanceSnapshot,
  type CouncilStore,
  type GateLogRecord,
  type IssueRecord,
  type LedgerRecord,
  type LibraryEntry,
  type NobelCategory,
  type ProviderSettings,
  type RoleAcl,
  type RoleId,
  type RoleModelConfig,
} from "@tts/core";
import { eq } from "drizzle-orm";
import {
  artifacts,
  gateLogs,
  issues,
  kv,
  ledger,
  libraryEntries,
  openDatabase,
} from "./db";

export class SqliteCouncilStore implements CouncilStore {
  constructor(
    private readonly db: ReturnType<typeof openDatabase>["db"],
    private readonly sqlite?: ReturnType<typeof openDatabase>["sqlite"],
  ) {}

  async listIssues(): Promise<IssueRecord[]> {
    const rows = await this.db.select().from(issues);
    return rows
      .map(rowToIssue)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getIssue(id: string): Promise<IssueRecord | null> {
    const rows = await this.db.select().from(issues).where(eq(issues.id, id));
    return rows[0] ? rowToIssue(rows[0]) : null;
  }

  async saveIssue(issue: IssueRecord): Promise<void> {
    await this.db
      .insert(issues)
      .values({
        id: issue.id,
        title: issue.title,
        rawDemand: issue.rawDemand,
        demoFault: issue.demoFault,
        locale: issue.locale ?? "en",
        status: issue.status,
        currentNode: issue.currentNode,
        nodeStatuses: JSON.stringify(issue.nodeStatuses),
        createdAt: issue.createdAt,
        updatedAt: issue.updatedAt,
      })
      .onConflictDoUpdate({
        target: issues.id,
        set: {
          title: issue.title,
          rawDemand: issue.rawDemand,
          demoFault: issue.demoFault,
          locale: issue.locale ?? "en",
          status: issue.status,
          currentNode: issue.currentNode,
          nodeStatuses: JSON.stringify(issue.nodeStatuses),
          updatedAt: issue.updatedAt,
        },
      });
  }

  async getArtifacts(issueId: string) {
    const rows = await this.db
      .select()
      .from(artifacts)
      .where(eq(artifacts.issueId, issueId));
    return rows.map((row) => ({
      issueId: row.issueId,
      kind: row.kind as ArtifactKind,
      payload: JSON.parse(row.payload),
      markdown: row.markdown ?? undefined,
      updatedAt: row.updatedAt,
    }));
  }

  async saveArtifact(record: {
    issueId: string;
    kind: ArtifactKind;
    payload: unknown;
    markdown?: string;
    updatedAt: string;
  }) {
    const id = `${record.issueId}:${record.kind}`;
    await this.db
      .insert(artifacts)
      .values({
        id,
        issueId: record.issueId,
        kind: record.kind,
        payload: JSON.stringify(record.payload),
        markdown: record.markdown,
        updatedAt: record.updatedAt,
      })
      .onConflictDoUpdate({
        target: artifacts.id,
        set: {
          payload: JSON.stringify(record.payload),
          markdown: record.markdown,
          updatedAt: record.updatedAt,
        },
      });
  }

  async listGateLogs(issueId: string): Promise<GateLogRecord[]> {
    const rows = await this.db
      .select()
      .from(gateLogs)
      .where(eq(gateLogs.issueId, issueId));
    return rows
      .map((row) => ({
        id: row.id,
        issueId: row.issueId,
        node: row.node as RoleId,
        result: JSON.parse(row.result),
        createdAt: row.createdAt,
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async appendGateLog(record: GateLogRecord) {
    await this.db.insert(gateLogs).values({
      id: record.id,
      issueId: record.issueId,
      node: record.node,
      result: JSON.stringify(record.result),
      createdAt: record.createdAt,
    });
  }

  async listLedger(issueId?: string): Promise<LedgerRecord[]> {
    const rows = issueId
      ? await this.db.select().from(ledger).where(eq(ledger.issueId, issueId))
      : await this.db.select().from(ledger);
    return rows.map((row) => ({
      id: row.id,
      issueId: row.issueId,
      node: row.node as RoleId,
      provider: row.provider,
      model: row.model,
      usage: {
        inputTokens: row.inputTokens,
        outputTokens: row.outputTokens,
        estimatedCostUsd: Number(row.estimatedCostUsd),
      },
      createdAt: row.createdAt,
    }));
  }

  async appendLedger(record: LedgerRecord) {
    await this.db.insert(ledger).values({
      id: record.id,
      issueId: record.issueId,
      node: record.node,
      provider: record.provider,
      model: record.model,
      inputTokens: record.usage.inputTokens,
      outputTokens: record.usage.outputTokens,
      estimatedCostUsd: String(record.usage.estimatedCostUsd),
      createdAt: record.createdAt,
    });
  }

  async getRoleModels(): Promise<RoleModelConfig[]> {
    return (await this.readJson("role_models")) ?? defaultRoleModels();
  }
  async saveRoleModels(models: RoleModelConfig[]) {
    await this.writeJson("role_models", models);
  }
  async getRoleAcls(): Promise<RoleAcl[]> {
    const stored = (await this.readJson<RoleAcl[]>("role_acls")) ?? Object.values(DEFAULT_ROLE_ACLS);
    return stored.map((item) => normalizeAcl(item));
  }
  async saveRoleAcls(acls: RoleAcl[]) {
    await this.writeJson(
      "role_acls",
      acls.map((item) => normalizeAcl(item)),
    );
  }

  async listLibrary(filter?: { category?: NobelCategory; q?: string }): Promise<LibraryEntry[]> {
    const catalog = await this.getLibraryCatalog();
    return catalog.listCurrent(filter);
  }

  async getLibraryEntry(id: string): Promise<LibraryEntry | null> {
    const catalog = await this.getLibraryCatalog();
    return catalog.listCurrent({ includeRetracted: true }).find((item) => item.id === id) ?? null;
  }

  async saveLibraryEntry(entry: LibraryEntry): Promise<void> {
    const catalog = await this.getLibraryCatalog();
    const existing = catalog.works.get(entry.id);
    catalog.write({
      workId: entry.id,
      title: entry.title,
      category: entry.category,
      tags: entry.tags,
      summary: entry.summary,
      body: entry.body,
      sourceLevel: entry.sourceLevel,
      sourceUrl: entry.sourceUrl,
      authorityTier: entry.authorityTier,
      scope: entry.scope,
      speciality: entry.speciality,
      issuer: entry.issuer,
      claimKey: entry.claimKey,
      actorType: entry.sourceNode === "research" ? "agent" : "human",
      actorId: entry.sourceNode ?? "human",
      issueId: entry.sourceIssueId,
      nodeId: entry.sourceNode,
      reason: existing ? "library update" : "library create",
    });
    await this.saveLibraryCatalog(catalog);
  }

  async deleteLibraryEntry(id: string): Promise<void> {
    const catalog = await this.getLibraryCatalog();
    if (!catalog.works.has(id)) return;
    catalog.retract(id, { actorType: "human", actorId: "human", reason: "retract" });
    await this.saveLibraryCatalog(catalog);
  }

  async getLibraryCatalog(): Promise<LibraryCatalog> {
    const stored = await this.readJson<GovernanceSnapshot>("library_governance");
    const catalog = new LibraryCatalog();
    if (stored?.works?.length) {
      catalog.load(stored);
      return catalog;
    }
    const rows = await this.db.select().from(libraryEntries);
    for (const row of rows) {
      const entry = rowToLibrary(row);
      catalog.write({
        workId: entry.id,
        title: entry.title,
        category: entry.category,
        tags: entry.tags,
        summary: entry.summary,
        body: entry.body,
        sourceLevel: entry.sourceLevel,
        sourceUrl: entry.sourceUrl,
        actorType: entry.sourceNode === "research" ? "agent" : "human",
        actorId: entry.sourceNode ?? "migration",
        issueId: entry.sourceIssueId,
        nodeId: entry.sourceNode,
        reason: "migrate library_entries",
      });
    }
    if (rows.length) await this.saveLibraryCatalog(catalog);
    return catalog;
  }

  async saveLibraryCatalog(catalog: LibraryCatalog): Promise<void> {
    const snapshot = catalog.snapshot();
    await this.writeJson("library_governance", snapshot);
    await this.syncGovernanceTables(snapshot);
    for (const entry of catalog.listCurrent({ includeRetracted: true })) {
      await this.db
        .insert(libraryEntries)
        .values({
          id: entry.id,
          title: entry.title,
          category: entry.category,
          tags: JSON.stringify(entry.tags),
          summary: entry.summary,
          body: entry.body,
          sourceLevel: entry.sourceLevel,
          sourceUrl: entry.sourceUrl,
          verificationStatus: entry.verificationStatus,
          sourceIssueId: entry.sourceIssueId,
          sourceNode: entry.sourceNode,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        })
        .onConflictDoUpdate({
          target: libraryEntries.id,
          set: {
            title: entry.title,
            category: entry.category,
            tags: JSON.stringify(entry.tags),
            summary: entry.summary,
            body: entry.body,
            sourceLevel: entry.sourceLevel,
            sourceUrl: entry.sourceUrl,
            verificationStatus: entry.verificationStatus,
            sourceIssueId: entry.sourceIssueId,
            sourceNode: entry.sourceNode,
            updatedAt: entry.updatedAt,
          },
        });
    }
  }

  private async syncGovernanceTables(snapshot: GovernanceSnapshot) {
    if (!this.sqlite) return;
    this.sqlite.exec("DELETE FROM library_works");
    this.sqlite.exec("DELETE FROM library_revisions");
    this.sqlite.exec("DELETE FROM library_change_ledger");
    this.sqlite.exec("DELETE FROM task_library_changes");
    this.sqlite.exec("DELETE FROM library_relations");
    this.sqlite.exec("DELETE FROM library_conflicts");
    const workStmt = this.sqlite.prepare(`INSERT INTO library_works (
      work_id, title, category, authority_tier, tier_confirmed_by, issuer, scope, speciality,
      source_level, source_url, current_revision_id, status, flag, human_locked, claim_key, tags, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const work of snapshot.works) {
      workStmt.run(
        work.workId, work.title, work.category, work.authorityTier, work.tierConfirmedBy ?? null,
        work.issuer ?? null, work.scope, work.speciality, work.sourceLevel, work.sourceUrl ?? null,
        work.currentRevisionId, work.status, work.flag, work.humanLocked ? 1 : 0, work.claimKey ?? null,
        JSON.stringify(work.tags), work.createdAt,
      );
    }
    const revStmt = this.sqlite.prepare(`INSERT INTO library_revisions (
      revision_id, work_id, revision_no, parent_revision_id, title, summary, body, tags, content_hash,
      rank, revision_state, actor_type, actor_id, issue_id, node_id, run_id, reason, valid_from, valid_to,
      recorded_at, superseded_at, diff_patch
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const rev of snapshot.revisions) {
      revStmt.run(
        rev.revisionId, rev.workId, rev.revisionNo, rev.parentRevisionId ?? null, rev.title, rev.summary,
        rev.body, JSON.stringify(rev.tags), rev.contentHash, rev.rank, rev.revisionState, rev.actorType,
        rev.actorId, rev.issueId ?? null, rev.nodeId ?? null, rev.runId ?? null, rev.reason,
        rev.validFrom ?? null, rev.validTo ?? null, rev.recordedAt, rev.supersededAt ?? null, rev.diffPatch,
      );
    }
    const ledgerStmt = this.sqlite.prepare(`INSERT INTO library_change_ledger (
      seq, at, action, work_id, revision_id, conflict_id, actor_type, actor_id, issue_id, node_id,
      reason, before_hash, after_hash, prev_entry_hash, entry_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const row of snapshot.ledger) {
      ledgerStmt.run(
        row.seq, row.at, row.action, row.workId ?? null, row.revisionId ?? null, row.conflictId ?? null,
        row.actorType, row.actorId, row.issueId ?? null, row.nodeId ?? null, row.reason,
        row.beforeHash ?? null, row.afterHash ?? null, row.prevEntryHash, row.entryHash,
      );
    }
    const taskStmt = this.sqlite.prepare(`INSERT INTO task_library_changes (
      issue_id, run_id, node_id, work_id, revision_id, change_kind, conflict_id, at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const row of snapshot.taskChanges) {
      taskStmt.run(
        row.issueId, row.runId, row.nodeId, row.workId, row.revisionId ?? null, row.changeKind,
        row.conflictId ?? null, row.at,
      );
    }
    const relStmt = this.sqlite.prepare(`INSERT INTO library_relations (
      from_work_id, to_work_id, relation, created_by_issue, at
    ) VALUES (?, ?, ?, ?, ?)`);
    for (const row of snapshot.relations) {
      relStmt.run(row.fromWorkId, row.toWorkId, row.relation, row.createdByIssue ?? null, row.at);
    }
    const conflictStmt = this.sqlite.prepare(`INSERT INTO library_conflicts (
      conflict_id, work_a, revision_a, work_b, revision_b, conflict_type, rule_applied, detected_by,
      detected_issue_id, detected_at, status, resolution, resolved_by, resolved_reason, resolved_at,
      tenth_man_suggestion, evidence
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const row of snapshot.conflicts) {
      conflictStmt.run(
        row.conflictId, row.workA, row.revisionA, row.workB, row.revisionB, row.conflictType,
        row.ruleApplied, row.detectedBy, row.detectedIssueId ?? null, row.detectedAt, row.status,
        row.resolution ?? null, row.resolvedBy ?? null, row.resolvedReason ?? null, row.resolvedAt ?? null,
        row.tenthManSuggestion ?? null, row.evidence,
      );
    }
  }

  async seedLibraryIfEmpty(locale: "en" | "zh-CN" = "en") {
    const existing = await this.listLibrary();
    if (existing.length === 0) {
      for (const entry of seedLibraryEntries(undefined, locale)) {
        await this.saveLibraryEntry(entry);
      }
    }
    await this.ensureCharterSeeded(locale);
  }

  async ensureCharterSeeded(locale: "en" | "zh-CN" = "en") {
    const catalog = await this.getLibraryCatalog();
    if (ensureCharter(catalog, locale)) {
      await this.saveLibraryCatalog(catalog);
    }
  }

  async refreshCanonicalLibrary(locale: "en" | "zh-CN" = "en") {
    await this.ensureCharterSeeded(locale);
    for (const entry of seedLibraryEntries(undefined, locale)) {
      const current = await this.getLibraryEntry(entry.id);
      await this.saveLibraryEntry({
        ...entry,
        createdAt: current?.createdAt ?? entry.createdAt,
        updatedAt: new Date().toISOString(),
      });
    }
  }
  async getProviderSettings(): Promise<ProviderSettings> {
    return {
      ...defaultProviderSettings(),
      ...((await this.readJson("provider_settings")) ?? {}),
    };
  }
  async saveProviderSettings(settings: ProviderSettings) {
    await this.writeJson("provider_settings", settings);
  }

  private async readJson<T>(key: string): Promise<T | null> {
    const rows = await this.db.select().from(kv).where(eq(kv.key, key));
    return rows[0] ? (JSON.parse(rows[0].value) as T) : null;
  }

  private async writeJson(key: string, value: unknown) {
    await this.db
      .insert(kv)
      .values({ key, value: JSON.stringify(value) })
      .onConflictDoUpdate({
        target: kv.key,
        set: { value: JSON.stringify(value) },
      });
  }
}

function rowToLibrary(row: typeof libraryEntries.$inferSelect): LibraryEntry {
  return {
    id: row.id,
    title: row.title,
    category: row.category as LibraryEntry["category"],
    tags: JSON.parse(row.tags),
    summary: row.summary,
    body: row.body,
    sourceLevel: row.sourceLevel as LibraryEntry["sourceLevel"],
    sourceUrl: row.sourceUrl ?? undefined,
    verificationStatus: row.verificationStatus as LibraryEntry["verificationStatus"],
    sourceIssueId: row.sourceIssueId ?? undefined,
    sourceNode: row.sourceNode ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToIssue(row: typeof issues.$inferSelect): IssueRecord {
  return {
    id: row.id,
    title: row.title,
    rawDemand: row.rawDemand,
    demoFault: row.demoFault,
    locale: (row.locale as IssueRecord["locale"]) ?? "en",
    status: row.status as IssueRecord["status"],
    currentNode: row.currentNode as IssueRecord["currentNode"],
    nodeStatuses: JSON.parse(row.nodeStatuses),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
