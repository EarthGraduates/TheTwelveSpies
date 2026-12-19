import {
  DEFAULT_ROLE_ACLS,
  defaultProviderSettings,
  defaultRoleModels,
  type ArtifactKind,
  type CouncilStore,
  type GateLogRecord,
  type IssueRecord,
  type LedgerRecord,
  type ProviderSettings,
  type RoleAcl,
  type RoleId,
  type RoleModelConfig,
} from "@tts/core";
import { eq } from "drizzle-orm";
import { artifacts, gateLogs, issues, kv, ledger, openDatabase } from "./db";

export class SqliteCouncilStore implements CouncilStore {
  constructor(private readonly db: ReturnType<typeof openDatabase>["db"]) {}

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
    return (await this.readJson("role_acls")) ?? Object.values(DEFAULT_ROLE_ACLS);
  }
  async saveRoleAcls(acls: RoleAcl[]) {
    await this.writeJson("role_acls", acls);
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

function rowToIssue(row: typeof issues.$inferSelect): IssueRecord {
  return {
    id: row.id,
    title: row.title,
    rawDemand: row.rawDemand,
    demoFault: row.demoFault,
    status: row.status as IssueRecord["status"],
    currentNode: row.currentNode as IssueRecord["currentNode"],
    nodeStatuses: JSON.parse(row.nodeStatuses),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
