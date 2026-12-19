import { normalizeLocale, type Locale } from "./locale";
import type {
  Ground,
  InquiryReport,
  IssueCard,
  MajorityReport,
  Resolution,
  TenthManReport,
} from "./types";

function groundsMarkdown(grounds: Ground[] | undefined, zh: boolean): string[] {
  return [
    "",
    zh ? "## 依据 / 证据" : "## Grounds / Evidence",
    ...(grounds && grounds.length
      ? grounds.map((ground) => {
          const ref =
            ground.kind === "library"
              ? `${ground.workId ?? ""}${ground.revisionId ? ` / ${ground.revisionId}` : ""}`
              : ground.kind === "source"
                ? `${ground.url ?? ""} (${ground.sourceLevel ?? ""})`
                : ground.artifactPath ?? "";
          return `- **${ground.id}** ${ground.kind}: ${ref} — ${ground.note}`;
        })
      : [zh ? "- （缺失）" : "- (missing)"]),
  ];
}

export function issueCardMarkdown(card: IssueCard, locale: Locale | string = "en"): string {
  const zh = normalizeLocale(locale) === "zh-CN";
  return [
    zh ? `# 议题卡：${card.title}` : `# Issue card: ${card.title}`,
    "",
    zh ? `## 目标` : `## Goal`,
    card.goal,
    "",
    zh ? `## 口径边界` : `## Scope boundary`,
    card.scopeBoundary || (zh ? "（缺失）" : "(missing)"),
    "",
    zh ? `## 明确不做` : `## Out of scope`,
    ...(card.outOfScope.length ? card.outOfScope.map((item) => `- ${item}`) : [zh ? "- （无）" : "- (none)"]),
    "",
    zh ? `## 企业目标对齐` : `## Enterprise alignment`,
    card.enterpriseAlignment,
    "",
    zh ? `## 可证伪假设` : `## Falsifiable hypotheses`,
    ...card.hypotheses.map(
      (item) =>
        `- **${item.id}** ${item.statement}  \n  ${zh ? "证伪条件" : "Falsify if"}: ${item.falsifyIf || (zh ? "（缺失）" : "(missing)")}`,
    ),
    "",
    zh ? `## 原始需求` : `## Raw demand`,
    card.rawDemand,
    ...groundsMarkdown(card.grounds, zh),
    "",
  ].join("\n");
}

export function majorityReportMarkdown(report: MajorityReport, locale: Locale | string = "en"): string {
  const zh = normalizeLocale(locale) === "zh-CN";
  return [
    zh ? `# 多数派调研报告` : `# Majority research report`,
    "",
    report.summary,
    "",
    zh ? `## 关键事实` : `## Key facts`,
    ...report.keyFacts.map(
      (fact) =>
        `- **${fact.id}** [${fact.status}] ${fact.statement}  \n  ${zh ? "信源" : "Sources"}: ${fact.sourceIds.join(", ")} | ${zh ? "独立出版方" : "Independent publishers"}: ${fact.independentPublishers.join(", ")}`,
    ),
    "",
    zh ? `## 关键结论` : `## Key conclusions`,
    ...report.keyConclusions.map(
      (item) =>
        `- **${item.id}** ${item.statement}  \n  ${zh ? "最高信源" : "Highest source"}: ${item.highestSourceLevel}${item.pendingVerification ? (zh ? " ｜ 待核实" : " | pending") : ""}`,
    ),
    "",
    zh ? `## 信源明细` : `## Source details`,
    ...report.sources.map(
      (source) =>
        `- **${source.level}** ${source.title} | ${source.publisher}${source.url ? ` | ${source.url}` : ""}`,
    ),
    "",
    zh ? `## 未查实边界` : `## Unverified boundaries`,
    ...report.unverifiedBoundaries.map((item) => `- ${item}`),
    "",
    zh ? `## 多数派意见` : `## Majority opinion`,
    report.majorityOpinion,
    "",
    zh ? `## 采纳项` : `## Accepted items`,
    ...report.acceptedItems.map((item) => `- ${item}`),
    "",
    zh ? `## 否决项` : `## Veto items`,
    ...report.vetoItems.map((item) => `- ${item}`),
    "",
    zh ? `## 资料库优先命中` : `## Library hits`,
    ...((report.libraryHits ?? []).length
      ? (report.libraryHits ?? []).map(
          (item) =>
            `- ${item.title} | ${item.category} | ${item.sourceLevel}${item.sourceUrl ? ` | ${item.sourceUrl}` : ""}`,
        )
      : [zh ? "- （无）" : "- (none)"]),
    "",
    zh ? `## 本次入库` : `## Saved to library`,
    ...((report.librarySaved ?? []).length
      ? (report.librarySaved ?? []).map(
          (item) =>
            `- ${item.action === "created" ? (zh ? "新建" : "created") : zh ? "更新" : "updated"} ${item.title} | ${item.category}`,
        )
      : [zh ? "- （无）" : "- (none)"]),
    ...groundsMarkdown(report.grounds, zh),
    "",
  ].join("\n");
}

export function tenthManMarkdown(report: TenthManReport, locale: Locale | string = "en"): string {
  const zh = normalizeLocale(locale) === "zh-CN";
  return [
    zh ? `# 第十人独立反向验证报告` : `# Tenth Man independent reverse-verification report`,
    "",
    report.overallDissent,
    "",
    zh ? `## 对多数派一致认可的挑战` : `## Challenges to majority consensus`,
    ...report.challengesToConsensus.map(
      (item) => `- **${item.id}** [${item.severity}] ${item.target}: ${item.argument}`,
    ),
    "",
    zh ? `## 对多数派否决项的反查` : `## Recheck of majority vetoes`,
    ...report.challengesToVetoes.map(
      (item) => `- **${item.id}** ${zh ? "否决" : "Veto"} "${item.vetoItem}": ${item.missedCompromise}`,
    ),
    ...groundsMarkdown(report.grounds, zh),
    "",
  ].join("\n");
}

export function resolutionMarkdown(resolution: Resolution, locale: Locale | string = "en"): string {
  const zh = normalizeLocale(locale) === "zh-CN";
  return [
    zh ? `# 可执行决议` : `# Executable resolution`,
    "",
    zh ? `## 结论` : `## Conclusion`,
    resolution.conclusion,
    "",
    zh ? `## 要做` : `## Do`,
    ...resolution.doList.map((item) => `- ${item}`),
    "",
    zh ? `## 不做清单` : `## Do-not list`,
    ...resolution.dontList.map((item) => `- ${item}`),
    "",
    zh ? `## 未查实边界` : `## Unverified boundaries`,
    ...resolution.unverifiedBoundaries.map((item) => `- ${item}`),
    "",
    zh ? `## 可检验验收口径` : `## Testable acceptance criteria`,
    ...resolution.acceptanceCriteria.map(
      (item) => `- **${item.id}** ${item.metric}: ${item.threshold}`,
    ),
    "",
    zh ? `## 交办` : `## Assignees`,
    ...resolution.assignees.map((item) => `- ${item.owner}: ${item.task}`),
    "",
    zh ? `## 定量推演` : `## Quantitative notes`,
    resolution.quantitativeNotes,
    ...groundsMarkdown(resolution.grounds, zh),
    "",
  ].join("\n");
}

export function inquiryMarkdown(report: InquiryReport, locale: Locale | string = "en"): string {
  const zh = normalizeLocale(locale) === "zh-CN";
  return [
    zh ? `# 议会问询报告` : `# Council inquiry report`,
    "",
    zh
      ? `结论：${report.verdict === "pass" ? "通过，建议结案" : "未通过"}`
      : `Verdict: ${report.verdict === "pass" ? "pass, recommend closure" : "fail"}`,
    "",
    report.notes,
    ...groundsMarkdown(report.grounds, zh),
    "",
    zh ? `## 证据路径` : `## Evidence paths`,
    ...report.evidencePaths.map((item) => `- ${item}`),
    "",
    zh ? `## 验收核验` : `## Acceptance checks`,
    ...report.criteriaChecks.map(
      (item) =>
        `- **${item.id}** ${item.target}: ${item.passed ? (zh ? "通过" : "pass") : zh ? "未通过" : "fail"} | ${item.evidencePath} | ${item.notes}`,
    ),
    "",
    zh ? `## 第十人风险复核` : `## Tenth Man risk review`,
    ...report.tenthManRiskChecks.map(
      (item) =>
        `- **${item.challengeId}** ${item.stillPresent ? (zh ? "风险仍在" : "still present") : zh ? "已关闭" : "closed"}: ${item.response}`,
    ),
    "",
  ].join("\n");
}
