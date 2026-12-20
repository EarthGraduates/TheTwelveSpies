import { assembleContext, DEFAULT_ROLE_ACLS, normalizeAcl, type ArtifactBag } from "./acl";
import { evaluateGroundsGate, libraryViewFromCatalog } from "./grounds";
import {
  classifyIssue,
  ingestResearchEntries,
  searchLibrary,
  toLibraryHit,
} from "./library";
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
import { normalizeLocale } from "./locale";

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
  persistLibrary?: (entries: import("./types").LibraryEntry[]) => Promise<void>;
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

function markdownFor(kind: ArtifactKind, payload: unknown, locale = "en"): string | undefined {
  if (!payload) return undefined;
  if (kind === "issue_card") return issueCardMarkdown(payload as IssueCard, locale);
  if (kind === "majority_report") return majorityReportMarkdown(payload as MajorityReport, locale);
  if (kind === "tenth_man_report") return tenthManMarkdown(payload as TenthManReport, locale);
  if (kind === "resolution") return resolutionMarkdown(payload as Resolution, locale);
  if (kind === "inquiry_report") return inquiryMarkdown(payload as InquiryReport, locale);
  return JSON.stringify(payload, null, 2);
}

export class CouncilOrchestrator {
  constructor(private readonly options: OrchestratorOptions) {}

  private emit(event: OrchestratorEvent) {
    this.options.onEvent?.(event);
  }

  private async aclFor(role: RoleId): Promise<RoleAcl> {
    const acls = await this.options.store.getRoleAcls();
    return normalizeAcl(acls.find((item) => item.role === role) ?? DEFAULT_ROLE_ACLS[role]);
  }

  async assembleRoleContext(issueId: string, role: RoleId) {
    const issue = await this.requireIssue(issueId);
    const artifacts = await this.options.store.getArtifacts(issueId);
    const bag = bagFromArtifacts(issue, artifacts);
    const acl = await this.aclFor(role);
    const library = await this.libraryForRole(issue, bag.issue_card, role, acl);
    return assembleContext(role, bag, acl, library);
  }

  private async libraryForRole(
    issue: IssueRecord,
    card: IssueCard | undefined,
    role: RoleId,
    acl: ReturnType<typeof normalizeAcl>,
  ) {
    if (acl.libraryPermission === "none") return [];
    const all = await this.options.store.listLibrary();
    if (role !== "research") {
      return all.filter((entry) => acl.libraryCategories.includes(entry.category));
    }
    const category = classifyIssue({
      title: issue.title,
      rawDemand: issue.rawDemand,
      card,
    });
    const query = [issue.title, issue.rawDemand, card?.goal, card?.scopeBoundary]
      .filter(Boolean)
      .join(" ");
    const hits = searchLibrary(all, {
      category,
      query,
      allowedCategories: acl.libraryCategories,
    });
    this.emit({
      type: "log",
      issueId: issue.id,
      message: `调研优先查询资料库：分类 ${category}，命中 ${hits.length} 条`,
    });
    return hits;
  }

  async requireIssue(issueId: string): Promise<IssueRecord> {
    const issue = await this.options.store.getIssue(issueId);
    if (!issue) throw new Error(`Issue not found: ${issueId}`);
    return issue;
  }

  async runNode(issueId: string, node?: RoleId): Promise<IssueRecord> {
    let issue = await this.requireIssue(issueId);
    const role = node ?? issue.currentNode;
    const snapshot = snapshotOf(issue);

    if (issue.status === "awaiting_council") {
      throw new Error(
        normalizeLocale(issue.locale) === "zh-CN"
          ? "请先完成议会对第十人挑战的逐条回应"
          : "Council must answer every Tenth Man challenge first",
      );
    }
    if (issue.status === "awaiting_delivery" && role !== "inquiry") {
      throw new Error(
        normalizeLocale(issue.locale) === "zh-CN"
          ? "请先提交交付证据，再进入问询"
          : "Submit delivery evidence before inquiry",
      );
    }
    if (!canRunNode({ ...snapshot, status: snapshot.status === "blocked" ? "draft" : snapshot.status }, role) && issue.status !== "blocked") {
      if (issue.currentNode !== role) {
        throw new Error(
          normalizeLocale(issue.locale) === "zh-CN"
            ? `当前节点是 ${issue.currentNode}，不能运行 ${role}`
            : `Current node is ${issue.currentNode}; cannot run ${role}`,
        );
      }
    }

    issue = applySnapshot(issue, applyNodeStart({ ...snapshot, status: snapshot.status === "blocked" ? "draft" : snapshot.status }, role));
    await this.options.store.saveIssue(issue);
    this.emit({ type: "node_started", issueId, node: role });
    this.emit({
      type: "log",
      issueId,
      message:
        normalizeLocale(issue.locale) === "zh-CN" ? `开始运行 ${role}` : `Starting ${role}`,
    });

    const context = await this.assembleRoleContext(issueId, role);
    this.emit({
      type: "log",
      issueId,
      message: `${role} 上下文已按白名单组装：${context.allowedArtifacts.join(", ") || "无"}；资料库可见 ${context.libraryEntries.length} 条`,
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
      locale: issue.locale ?? "en",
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
        markdown: markdownFor(kind as ArtifactKind, payload, issue.locale ?? "en"),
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

    if (this.options.store.seedLibraryIfEmpty) {
      await this.options.store.seedLibraryIfEmpty(issue.locale ?? "en");
    } else if (this.options.store.ensureCharterSeeded) {
      await this.options.store.ensureCharterSeeded(issue.locale ?? "en");
    }
    const stageGate = await this.evaluateNodeGate(issueId, role, issue.locale ?? "en");
    await this.options.store.appendGateLog({
      id: crypto.randomUUID(),
      issueId,
      node: role,
      result: stageGate,
      createdAt: new Date().toISOString(),
    });
    this.emit({ type: "gate", issueId, node: role, result: stageGate });

    const groundsGate = await this.evaluateGroundsForNode(issueId, role, issue.locale ?? "en");
    await this.options.store.appendGateLog({
      id: crypto.randomUUID(),
      issueId,
      node: role,
      result: groundsGate,
      createdAt: new Date().toISOString(),
    });
    this.emit({ type: "gate", issueId, node: role, result: groundsGate });
    const gate = stageGate.verdict === "pass" ? groundsGate : stageGate;

    if (role === "research") {
      await this.settleResearchLibrary(issueId, context.libraryEntries);
    }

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

  private async settleResearchLibrary(
    issueId: string,
    hits: import("./types").LibraryEntry[],
  ) {
    const issue = await this.requireIssue(issueId);
    const artifacts = await this.options.store.getArtifacts(issueId);
    const report = artifacts.find((item) => item.kind === "majority_report")
      ?.payload as MajorityReport | undefined;
    const card = artifacts.find((item) => item.kind === "issue_card")?.payload as
      | IssueCard
      | undefined;
    if (!report) return;

    const acl = await this.aclFor("research");
    const category = classifyIssue({
      title: issue.title,
      rawDemand: issue.rawDemand,
      card,
    });
    const libraryHits = hits.map(toLibraryHit);
    let librarySaved: MajorityReport["librarySaved"] = [];

    if (acl.libraryPermission === "write" && acl.libraryCategories.includes(category)) {
      const catalog = await this.options.store.getLibraryCatalog();
      const beforeIds = new Set(catalog.works.keys());
      const ingested = ingestResearchEntries({
        existing: catalog.listCurrent({ includeRetracted: true }),
        report,
        category,
        issueId,
      });
      librarySaved = [];
      for (const saved of ingested.saved) {
        const candidate = ingested.entries.find((item) => item.id === saved.id);
        if (!candidate) continue;
        const result = catalog.write({
          workId: beforeIds.has(candidate.id) ? candidate.id : candidate.id,
          title: candidate.title,
          category: candidate.category,
          tags: candidate.tags,
          summary: candidate.summary,
          body: candidate.body,
          sourceLevel: candidate.sourceLevel,
          sourceUrl: candidate.sourceUrl,
          actorType: "agent",
          actorId: "research",
          issueId,
          nodeId: "research",
          runId: issueId,
          reason: "research write-back",
        });
        librarySaved.push({
          id: result.work.workId,
          title: result.revision.title,
          category: result.work.category,
          action: result.proposed ? "proposed" : result.created ? "created" : "updated",
        });
      }
      await this.options.store.saveLibraryCatalog(catalog);
      if (this.options.persistLibrary) {
        await this.options.persistLibrary(await this.options.store.listLibrary());
      }
    }

    const next: MajorityReport = {
      ...report,
      libraryHits,
      librarySaved,
    };
    await this.options.store.saveArtifact({
      issueId,
      kind: "majority_report",
      payload: next,
      markdown: majorityReportMarkdown(next, issue.locale ?? "en"),
      updatedAt: new Date().toISOString(),
    });
  }

  async evaluateGroundsForNode(
    issueId: string,
    role: RoleId,
    locale = "en",
  ): Promise<GateResult> {
    await this.options.store.ensureCharterSeeded?.(locale);
    const catalog = await this.options.store.getLibraryCatalog();
    const artifacts = await this.options.store.getArtifacts(issueId);
    const kind =
      role === "proposal"
        ? "issue_card"
        : role === "research"
          ? "majority_report"
          : role === "tenth_man"
            ? "tenth_man_report"
            : role === "prototype"
              ? "resolution"
              : "inquiry_report";
    const payload = artifacts.find((item) => item.kind === kind)?.payload as
      | { grounds?: import("./types").Ground[] }
      | undefined;
    return evaluateGroundsGate(
      payload?.grounds,
      libraryViewFromCatalog(catalog),
      locale,
      kind,
    );
  }

  async evaluateNodeGate(issueId: string, role: RoleId, locale = "en"): Promise<GateResult> {
    const artifacts = await this.options.store.getArtifacts(issueId);
    const get = (kind: ArtifactKind) =>
      artifacts.find((item) => item.kind === kind)?.payload;

    if (role === "proposal") {
      return evaluateInitiationGate(get("issue_card") as IssueCard | undefined, locale);
    }
    if (role === "research") {
      const gate = evaluateEvidenceGate(get("majority_report") as MajorityReport | undefined, locale);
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
            markdown: majorityReportMarkdown(next, locale),
            updatedAt: new Date().toISOString(),
          });
        }
      }
      return gate;
    }
    if (role === "tenth_man") {
      const report = get("tenth_man_report") as TenthManReport | undefined;
      if (!report) {
        return evaluateTenthManGate(null, null, locale);
      }
      return {
        gate: "tenth_man",
        verdict: "pass",
        reasons: [
          locale === "zh-CN"
            ? "第十人报告已生成，等待议会逐条回应"
            : "Tenth Man report generated; waiting for council answers",
        ],
      };
    }
    if (role === "prototype") {
      const tenth = evaluateTenthManGate(
        get("tenth_man_report") as TenthManReport | undefined,
        get("council_responses") as CouncilResponse[] | undefined,
        locale,
      );
      if (tenth.verdict !== "pass") return tenth;
      return evaluateResolutionGate(
        get("resolution") as Resolution | undefined,
        locale,
        await this.options.store.listLibrary(),
      );
    }
    return evaluateInquiryGate(
      get("inquiry_report") as InquiryReport | undefined,
      get("tenth_man_report") as TenthManReport | undefined,
      locale,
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
        issue = await this.submitCouncilResponses(
          issueId,
          buildDemoCouncilResponses(issue.locale ?? "en"),
        );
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
          issue = await this.submitDelivery(issueId, buildDemoDelivery(issueId, issue.locale ?? "en"));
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
