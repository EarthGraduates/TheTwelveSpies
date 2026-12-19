import { DEFAULT_ROLE_ACLS } from "./acl";
import { defaultProviderSettings, defaultRoleModels } from "./model-router";
import { createInitialSnapshot, type WorkflowSnapshot } from "./state-machine";
import type {
  ArtifactKind,
  GateResult,
  IssueStatus,
  ProviderSettings,
  RoleAcl,
  RoleId,
  RoleModelConfig,
  TokenUsage,
} from "./types";

export interface IssueRecord {
  id: string;
  title: string;
  rawDemand: string;
  demoFault: string;
  status: IssueStatus;
  currentNode: RoleId;
  nodeStatuses: WorkflowSnapshot["nodeStatuses"];
  createdAt: string;
  updatedAt: string;
}

export interface ArtifactRecord {
  issueId: string;
  kind: ArtifactKind;
  payload: unknown;
  markdown?: string;
  updatedAt: string;
}

export interface GateLogRecord {
  id: string;
  issueId: string;
  node: RoleId;
  result: GateResult;
  createdAt: string;
}

export interface LedgerRecord {
  id: string;
  issueId: string;
  node: RoleId;
  provider: string;
  model: string;
  usage: TokenUsage;
  createdAt: string;
}

export interface CouncilStore {
  listIssues(): Promise<IssueRecord[]>;
  getIssue(id: string): Promise<IssueRecord | null>;
  saveIssue(issue: IssueRecord): Promise<void>;
  getArtifacts(issueId: string): Promise<ArtifactRecord[]>;
  saveArtifact(record: ArtifactRecord): Promise<void>;
  listGateLogs(issueId: string): Promise<GateLogRecord[]>;
  appendGateLog(record: GateLogRecord): Promise<void>;
  listLedger(issueId?: string): Promise<LedgerRecord[]>;
  appendLedger(record: LedgerRecord): Promise<void>;
  getRoleModels(): Promise<RoleModelConfig[]>;
  saveRoleModels(models: RoleModelConfig[]): Promise<void>;
  getRoleAcls(): Promise<RoleAcl[]>;
  saveRoleAcls(acls: RoleAcl[]): Promise<void>;
  getProviderSettings(): Promise<ProviderSettings>;
  saveProviderSettings(settings: ProviderSettings): Promise<void>;
}

export class MemoryCouncilStore implements CouncilStore {
  issues = new Map<string, IssueRecord>();
  artifacts = new Map<string, ArtifactRecord[]>();
  gates = new Map<string, GateLogRecord[]>();
  ledger: LedgerRecord[] = [];
  roleModels = defaultRoleModels();
  roleAcls = Object.values(DEFAULT_ROLE_ACLS);
  settings = defaultProviderSettings();

  async listIssues() {
    return [...this.issues.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async getIssue(id: string) {
    return this.issues.get(id) ?? null;
  }
  async saveIssue(issue: IssueRecord) {
    this.issues.set(issue.id, issue);
  }
  async getArtifacts(issueId: string) {
    return this.artifacts.get(issueId) ?? [];
  }
  async saveArtifact(record: ArtifactRecord) {
    const list = (this.artifacts.get(record.issueId) ?? []).filter(
      (item) => item.kind !== record.kind,
    );
    list.push(record);
    this.artifacts.set(record.issueId, list);
  }
  async listGateLogs(issueId: string) {
    return this.gates.get(issueId) ?? [];
  }
  async appendGateLog(record: GateLogRecord) {
    const list = this.gates.get(record.issueId) ?? [];
    list.push(record);
    this.gates.set(record.issueId, list);
  }
  async listLedger(issueId?: string) {
    return issueId ? this.ledger.filter((item) => item.issueId === issueId) : this.ledger;
  }
  async appendLedger(record: LedgerRecord) {
    this.ledger.push(record);
  }
  async getRoleModels() {
    return this.roleModels;
  }
  async saveRoleModels(models: RoleModelConfig[]) {
    this.roleModels = models;
  }
  async getRoleAcls() {
    return this.roleAcls;
  }
  async saveRoleAcls(acls: RoleAcl[]) {
    this.roleAcls = acls;
  }
  async getProviderSettings() {
    return this.settings;
  }
  async saveProviderSettings(settings: ProviderSettings) {
    this.settings = settings;
  }
}

export function newIssueRecord(input: {
  id: string;
  title: string;
  rawDemand: string;
  demoFault?: string;
}): IssueRecord {
  const snapshot = createInitialSnapshot();
  const now = new Date().toISOString();
  return {
    id: input.id,
    title: input.title,
    rawDemand: input.rawDemand,
    demoFault: input.demoFault ?? "none",
    status: snapshot.status,
    currentNode: snapshot.currentNode,
    nodeStatuses: snapshot.nodeStatuses,
    createdAt: now,
    updatedAt: now,
  };
}
