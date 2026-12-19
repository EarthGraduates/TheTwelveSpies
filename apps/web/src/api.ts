export type RoleId =
  | "proposal"
  | "research"
  | "tenth_man"
  | "prototype"
  | "inquiry";

export interface Issue {
  id: string;
  title: string;
  rawDemand: string;
  demoFault: string;
  status: string;
  currentNode: RoleId;
  nodeStatuses: Record<RoleId, string>;
  createdAt: string;
  updatedAt: string;
}

export interface Artifact {
  kind: string;
  payload: unknown;
  markdown?: string;
}

export interface GateLog {
  id: string;
  node: RoleId;
  result: { gate: string; verdict: string; reasons: string[] };
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  node: RoleId;
  provider: string;
  model: string;
  usage: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
}

export interface RoleModel {
  role: RoleId;
  provider: string;
  model: string;
  enableNativeSearch: boolean;
}

export interface RoleAcl {
  role: RoleId;
  readableArtifacts: string[];
  allowedTools: string[];
}

export interface IssueDetail {
  issue: Issue;
  artifacts: Artifact[];
  gates: GateLog[];
  ledger: LedgerEntry[];
  ledgerSummary: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
  models: RoleModel[];
  acls: RoleAcl[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data as T;
}

export const api = {
  listIssues: () =>
    request<{
      issues: Issue[];
      ledger: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
    }>("/api/issues"),
  getIssue: (id: string) => request<IssueDetail>(`/api/issues/${id}`),
  createIssue: (title: string, rawDemand: string, demoFault = "none") =>
    request<{ issue: Issue }>("/api/issues", {
      method: "POST",
      body: JSON.stringify({ title, rawDemand, demoFault }),
    }),
  runCurrent: (id: string) =>
    request(`/api/issues/${id}/run`, { method: "POST" }),
  autoRun: (id: string) =>
    request(`/api/issues/${id}/auto-run`, { method: "POST" }),
  runNode: (id: string, node: RoleId) =>
    request(`/api/issues/${id}/nodes/${node}/run`, { method: "POST" }),
  rejectNode: (id: string, node: RoleId) =>
    request(`/api/issues/${id}/nodes/${node}/reject`, { method: "POST" }),
  submitCouncil: (id: string, responses: unknown) =>
    request(`/api/issues/${id}/council-responses`, {
      method: "POST",
      body: JSON.stringify({ responses }),
    }),
  submitDelivery: (id: string, evidence: unknown) =>
    request(`/api/issues/${id}/delivery`, {
      method: "POST",
      body: JSON.stringify(evidence),
    }),
  getConfig: () => request<{ models: RoleModel[]; acls: RoleAcl[]; settings: Record<string, string> }>("/api/config"),
  saveConfig: (body: unknown) =>
    request("/api/config", { method: "PUT", body: JSON.stringify(body) }),
};
