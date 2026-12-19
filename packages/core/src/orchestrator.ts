import { assembleContext, DEFAULT_ROLE_ACLS, type ArtifactBag } from "./acl";
import {
  buildDemoCouncilResponses,
  buildDemoDelivery,
  type DemoFault,
} from "./demo-provider";
import {
  evaluateEvidenceGate,
  evaluateInitiationGate,
  evaluateInquiryGate,
  evaluateResolutionGate,
  evaluateTenthManGate,
} from "./gates";
import {
  inquiryMarkdown,
  issueCardMarkdown,
  majorityReportMarkdown,
  resolutionMarkdown,
  tenthManMarkdown,
} from "./markdown";
import type { CouncilStore, IssueRecord } from "./memory-store";
import { runRoleModel } from "./model-router";
import { createSearchProvider } from "./search";
import {
  applyCouncilAccepted,
  applyDeliverySubmitted,
  applyGateOutcome,
  applyNodeStart,
  applyReject,
  canRunNode,
  type WorkflowSnapshot,
} from "./state-machine";
import type {
  ArtifactKind,
  CouncilResponse,
  DeliveryEvidence,
  GateResult,
  InquiryReport,
  IssueCard,
  MajorityReport,
  ResearchDraft,
  Resolution,
  RoleAcl,
  RoleId,
  TenthManReport,
} from "./types";

export type OrchestratorEvent =
  | { type: "node_started"; issueId: string; node: RoleId }
  | { type: "node_finished"; issueId: string; node: RoleId; verdict: string }
  | { type: "gate"; issueId: string; node: RoleId; result: GateResult }
  | { type: "status"; issueId: string; status: string; currentNode: RoleId }
  | { type: "log"; issueId: string; message: string }
  | { type: "ledger"; issueId: string; node: RoleId };

export interface OrchestratorOptions {
  store: CouncilStore;
  dataDir?: string;
  searchKind?: string;
  onEvent?: (event: OrchestratorEvent) => void;
  persistFiles?: (issueId: string, files: Record<string, string>) => Promise<void>;
}

function snapshotOf(issue: IssueRecord): WorkflowSnapshot {
  return {
    status: issue.status,
    currentNode: issue.currentNode,
    nodeStatuses: issue.nodeStatuses,
  };
}

function applySnapshot(issue: IssueRecord, snapshot: WorkflowSnapshot): IssueRecord {
  return {
    ...issue,
    status: snapshot.status,
    currentNode: snapshot.currentNode,
    nodeStatuses: snapshot.nodeStatuses,
    updatedAt: new Date().toISOString(),
  };
}

function bagFromArtifacts(
  issue: IssueRecord,
  artifacts: Array<{ kind: ArtifactKind; payload: unknown }>,
): ArtifactBag {
  const bag: ArtifactBag = { raw_demand: issue.rawDemand };
  for (const artifact of artifacts) {
    (bag as Record<string, unknown>)[artifact.kind] = artifact.payload;
  }
  return bag;
}

function markdownFor(kind: ArtifactKind, payload: unknown): string | undefined {
  if (!payload) return undefined;
  if (kind === "issue_card") return issueCardMarkdown(payload as IssueCard);
  if (kind === "majority_report") return majorityReportMarkdown(payload as MajorityReport);
  if (kind === "tenth_man_report") return tenthManMarkdown(payload as TenthManReport);
  if (kind === "resolution") return resolutionMarkdown(payload as Resolution);
  if (kind === "inquiry_report") return inquiryMarkdown(payload as InquiryReport);
  return JSON.stringify(payload, null, 2);
}

export class CouncilOrchestrator {
  constructor(private readonly options: OrchestratorOptions) {}

  private emit(event: OrchestratorEvent) {
    this.options.onEvent?.(event);
  }

  private async aclFor(role: RoleId): Promise<RoleAcl> {
    const acls = await this.options.store.getRoleAcls();
    return acls.find((item) => item.role === role) ?? DEFAULT_ROLE_ACLS[role];
  }

  async assembleRoleContext(issueId: string, role: RoleId) {
    const issue = await this.requireIssue(issueId);
    const artifacts = await this.options.store.getArtifacts(issueId);
    const bag = bagFromArtifacts(issue, artifacts);
    const acl = await this.aclFor(role);
    return assembleContext(role, bag, acl);
  }

  async requireIssue(issueId: string): Promise<IssueRecord> {
    const issue = await this.options.store.getIssue(issueId);
    if (!issue) throw new Error(`议题不存在：${issueId}`);
    return issue;
  }

  async runNode(issueId: string, node?: RoleId): Promise<IssueRecord> {
    let issue = await this.requireIssue(issueId);
    const role = node ?? issue.currentNode;
    const snapshot = snapshotOf(issue);

    if (issue.status === "awaiting_council") {
      throw new Error("请先完成议会对第十人挑战的逐条回应");
    }
    if (issue.status === "awaiting_delivery" && role !== "inquiry") {
      throw new Error("请先提交交付证据，再进入问询");
    }
    if (!canRunNode({ ...snapshot, status: snapshot.status === "blocked" ? "draft" : snapshot.status }, role) && issue.status !== "blocked") {
      if (issue.currentNode !== role) {
        throw new Error(`当前节点是 ${issue.currentNode}，不能运行 ${role}`);
      }
    }

    issue = applySnapshot(issue, applyNodeStart({ ...snapshot, status: snapshot.status === "blocked" ? "draft" : snapshot.status }, role));
    await this.options.store.saveIssue(issue);
    this.emit({ type: "node_started", issueId, node: role });
    this.emit({ type: "log", issueId, message: `开始运行 ${role}` });

    const context = await this.assembleRoleContext(issueId, role);
    this.emit({
      type: "log",
      issueId,
      message: `${role} 上下文已按白名单组装：${context.allowedArtifacts.join(", ") || "无"}`,
    });

    const models = await this.options.store.getRoleModels();
    const settings = await this.options.store.getProviderSettings();
    const modelConfig =
      models.find((item) => item.role === role) ?? models[0];
    const searchProvider = createSearchProvider(this.options.searchKind);

    const output = await runRoleModel({
      role,
      issueId,
      rawDemand: issue.rawDemand,
      contextJson: context.serialized,
      allowedTools: context.allowedTools,
      modelConfig,
      settings,
      searchProvider,
      demoFault: (issue.demoFault as DemoFault) || "none",
    });

    if (role === "tenth_man") {
      const serialized = JSON.stringify(output.artifacts);
      const draft = (await this.options.store.getArtifacts(issueId)).find(
        (item) => item.kind === "research_draft",
      )?.payload as ResearchDraft | undefined;
      if (draft?.internalNotes && serialized.includes(draft.internalNotes)) {
        throw new Error("第十人产物泄漏了调研内部草稿");
      }
    }

    for (const [kind, payload] of Object.entries(output.artifacts)) {
      if (payload == null) continue;
      await this.options.store.saveArtifact({
        issueId,
        kind: kind as ArtifactKind,
        payload,
        markdown: markdownFor(kind as ArtifactKind, payload),
        updatedAt: new Date().toISOString(),
      });
    }

    await this.options.store.appendLedger({
      id: crypto.randomUUID(),
      issueId,
      node: role,
      provider: output.provider,
      model: output.model,
      usage: output.usage,
      createdAt: new Date().toISOString(),
    });
    this.emit({ type: "ledger", issueId, node: role });

    const gate = await this.evaluateNodeGate(issueId, role);
    await this.options.store.appendGateLog({
      id: crypto.randomUUID(),
      issueId,
      node: role,
      result: gate,
      createdAt: new Date().toISOString(),
    });
    this.emit({ type: "gate", issueId, node: role, result: gate });

    issue = applySnapshot(issue, applyGateOutcome(snapshotOf(issue), role, gate.verdict === "pass" ? "pass" : "fail"));
    await this.options.store.saveIssue(issue);
    await this.exportIssue(issueId);
    this.emit({
      type: "node_finished",
      issueId,
      node: role,
      verdict: gate.verdict,
    });
    this.emit({
      type: "status",
      issueId,
      status: issue.status,
      currentNode: issue.currentNode,
    });
    return issue;
  }

  async evaluateNodeGate(issueId: string, role: RoleId): Promise<GateResult> {
    const artifacts = await this.options.store.getArtifacts(issueId);
    const get = (kind: ArtifactKind) =>
      artifacts.find((item) => item.kind === kind)?.payload;

    if (role === "proposal") {
      return evaluateInitiationGate(get("issue_card") as IssueCard | undefined);
    }
    if (role === "research") {
      const gate = evaluateEvidenceGate(get("majority_report") as MajorityReport | undefined);
      if (gate.details?.annotatedFacts || gate.details?.annotatedConclusions) {
        const report = get("majority_report") as MajorityReport | undefined;
        if (report) {
          const next: MajorityReport = {
            ...report,
            keyFacts: (gate.details.annotatedFacts as MajorityReport["keyFacts"]) ?? report.keyFacts,
            keyConclusions:
              (gate.details.annotatedConclusions as MajorityReport["keyConclusions"]) ??
              report.keyConclusions,
          };
          await this.options.store.saveArtifact({
            issueId,
            kind: "majority_report",
            payload: next,
            markdown: majorityReportMarkdown(next),
            updatedAt: new Date().toISOString(),
          });
        }
      }
      return gate;
    }
    if (role === "tenth_man") {
      const report = get("tenth_man_report") as TenthManReport | undefined;
      if (!report) {
        return evaluateTenthManGate(null, null);
      }
      return {
        gate: "tenth_man",
        verdict: "pass",
        reasons: ["第十人报告已生成，等待议会逐条回应"],
      };
    }
    if (role === "prototype") {
      const tenth = evaluateTenthManGate(
        get("tenth_man_report") as TenthManReport | undefined,
        get("council_responses") as CouncilResponse[] | undefined,
      );
      if (tenth.verdict !== "pass") return tenth;
      return evaluateResolutionGate(get("resolution") as Resolution | undefined);
    }
    return evaluateInquiryGate(
      get("inquiry_report") as InquiryReport | undefined,
      get("tenth_man_report") as TenthManReport | undefined,
    );
  }

  async submitCouncilResponses(
    issueId: string,
    responses: CouncilResponse[],
  ): Promise<IssueRecord> {
    let issue = await this.requireIssue(issueId);
    if (issue.status !== "awaiting_council" && issue.currentNode !== "tenth_man") {
      throw new Error("当前不在议会回应阶段");
    }
    await this.options.store.saveArtifact({
      issueId,
      kind: "council_responses",
      payload: responses,
      markdown: JSON.stringify(responses, null, 2),
      updatedAt: new Date().toISOString(),
    });
    const artifacts = await this.options.store.getArtifacts(issueId);
    const report = artifacts.find((item) => item.kind === "tenth_man_report")
      ?.payload as TenthManReport | undefined;
    const gate = evaluateTenthManGate(report, responses);
    await this.options.store.appendGateLog({
      id: crypto.randomUUID(),
      issueId,
      node: "tenth_man",
      result: gate,
      createdAt: new Date().toISOString(),
    });
    this.emit({ type: "gate", issueId, node: "tenth_man", result: gate });
    if (gate.verdict !== "pass") {
      issue = {
        ...issue,
        status: "awaiting_council",
        currentNode: "tenth_man",
        nodeStatuses: { ...issue.nodeStatuses, tenth_man: "blocked" },
        updatedAt: new Date().toISOString(),
      };
    } else {
      issue = applySnapshot(issue, applyCouncilAccepted({
        ...snapshotOf(issue),
        status: "awaiting_council",
      }));
    }
    await this.options.store.saveIssue(issue);
    await this.exportIssue(issueId);
    this.emit({
      type: "status",
      issueId,
      status: issue.status,
      currentNode: issue.currentNode,
    });
    return issue;
  }

  async submitDelivery(
    issueId: string,
    evidence: DeliveryEvidence,
  ): Promise<IssueRecord> {
    let issue = await this.requireIssue(issueId);
    await this.options.store.saveArtifact({
      issueId,
      kind: "delivery_evidence",
      payload: evidence,
      markdown: JSON.stringify(evidence, null, 2),
      updatedAt: new Date().toISOString(),
    });
    issue = applySnapshot(issue, applyDeliverySubmitted(snapshotOf(issue)));
    await this.options.store.saveIssue(issue);
    await this.exportIssue(issueId);
    this.emit({
      type: "status",
      issueId,
      status: issue.status,
      currentNode: issue.currentNode,
    });
    return issue;
  }

  async rejectNode(issueId: string, node: RoleId): Promise<IssueRecord> {
    let issue = await this.requireIssue(issueId);
    issue = applySnapshot(issue, applyReject(snapshotOf(issue), node));
    await this.options.store.saveIssue(issue);
    this.emit({
      type: "log",
      issueId,
      message: `人工驳回 ${node}，回到 ${issue.currentNode}`,
    });
    this.emit({
      type: "status",
      issueId,
      status: issue.status,
      currentNode: issue.currentNode,
    });
    return issue;
  }

  async autoRun(issueId: string): Promise<IssueRecord> {
    let issue = await this.requireIssue(issueId);
    const guard = 12;
    for (let i = 0; i < guard; i += 1) {
      issue = await this.requireIssue(issueId);
      if (issue.status === "closed") return issue;
      if (issue.status === "blocked") return issue;
      if (issue.status === "awaiting_council") {
        const fault = issue.demoFault as DemoFault;
        if (fault === "tenth_man") {
          issue = await this.submitCouncilResponses(issueId, []);
          return issue;
        }
        issue = await this.submitCouncilResponses(issueId, buildDemoCouncilResponses());
        continue;
      }
      if (issue.status === "awaiting_delivery") {
        if ((issue.demoFault as DemoFault) === "inquiry") {
          issue = await this.submitDelivery(issueId, {
            summary: "缺少证据",
            evidencePaths: [],
            deliveredAt: new Date().toISOString(),
          });
        } else {
          issue = await this.submitDelivery(issueId, buildDemoDelivery(issueId));
        }
        continue;
      }
      issue = await this.runNode(issueId, issue.currentNode);
    }
    return this.requireIssue(issueId);
  }

  async exportIssue(issueId: string): Promise<void> {
    if (!this.options.persistFiles) return;
    const issue = await this.requireIssue(issueId);
    const artifacts = await this.options.store.getArtifacts(issueId);
    const gates = await this.options.store.listGateLogs(issueId);
    const ledger = await this.options.store.listLedger(issueId);
    const files: Record<string, string> = {
      "issue.json": JSON.stringify({ issue, artifacts, gates, ledger }, null, 2),
    };
    for (const artifact of artifacts) {
      if (artifact.markdown) {
        files[`${artifact.kind}.md`] = artifact.markdown;
      }
      files[`${artifact.kind}.json`] = JSON.stringify(artifact.payload, null, 2);
    }
    await this.options.persistFiles(issueId, files);
  }
}
