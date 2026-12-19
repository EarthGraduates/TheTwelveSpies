import type {
  InquiryReport,
  IssueCard,
  MajorityReport,
  Resolution,
  TenthManReport,
} from "./types";

export function issueCardMarkdown(card: IssueCard): string {
  return [
    `# 议题卡：${card.title}`,
    "",
    `## 目标`,
    card.goal,
    "",
    `## 口径边界`,
    card.scopeBoundary || "（缺失）",
    "",
    `## 明确不做`,
    ...(card.outOfScope.length ? card.outOfScope.map((item) => `- ${item}`) : ["- （无）"]),
    "",
    `## 企业目标对齐`,
    card.enterpriseAlignment,
    "",
    `## 可证伪假设`,
    ...card.hypotheses.map(
      (item) => `- **${item.id}** ${item.statement}  \n  证伪条件：${item.falsifyIf || "（缺失）"}`,
    ),
    "",
    `## 原始需求`,
    card.rawDemand,
    "",
  ].join("\n");
}

export function majorityReportMarkdown(report: MajorityReport): string {
  return [
    `# 多数派调研报告`,
    "",
    report.summary,
    "",
    `## 关键事实`,
    ...report.keyFacts.map(
      (fact) =>
        `- **${fact.id}** [${fact.status}] ${fact.statement}  \n  信源：${fact.sourceIds.join(", ")} ｜ 独立出版方：${fact.independentPublishers.join("、")}`,
    ),
    "",
    `## 关键结论`,
    ...report.keyConclusions.map(
      (item) =>
        `- **${item.id}** ${item.statement}  \n  最高信源：${item.highestSourceLevel}${item.pendingVerification ? " ｜ 待核实" : ""}`,
    ),
    "",
    `## 信源明细`,
    ...report.sources.map(
      (source) =>
        `- **${source.level}** ${source.title} ｜ ${source.publisher}${source.url ? ` ｜ ${source.url}` : ""}`,
    ),
    "",
    `## 未查实边界`,
    ...report.unverifiedBoundaries.map((item) => `- ${item}`),
    "",
    `## 多数派意见`,
    report.majorityOpinion,
    "",
    `## 采纳项`,
    ...report.acceptedItems.map((item) => `- ${item}`),
    "",
    `## 否决项`,
    ...report.vetoItems.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

export function tenthManMarkdown(report: TenthManReport): string {
  return [
    `# 第十人独立反向验证报告`,
    "",
    report.overallDissent,
    "",
    `## 对多数派一致认可的挑战`,
    ...report.challengesToConsensus.map(
      (item) => `- **${item.id}** [${item.severity}] ${item.target}：${item.argument}`,
    ),
    "",
    `## 对多数派否决项的反查`,
    ...report.challengesToVetoes.map(
      (item) => `- **${item.id}** 否决「${item.vetoItem}」：${item.missedCompromise}`,
    ),
    "",
  ].join("\n");
}

export function resolutionMarkdown(resolution: Resolution): string {
  return [
    `# 可执行决议`,
    "",
    `## 结论`,
    resolution.conclusion,
    "",
    `## 要做`,
    ...resolution.doList.map((item) => `- ${item}`),
    "",
    `## 不做清单`,
    ...resolution.dontList.map((item) => `- ${item}`),
    "",
    `## 未查实边界`,
    ...resolution.unverifiedBoundaries.map((item) => `- ${item}`),
    "",
    `## 可检验验收口径`,
    ...resolution.acceptanceCriteria.map(
      (item) => `- **${item.id}** ${item.metric}：${item.threshold}`,
    ),
    "",
    `## 交办`,
    ...resolution.assignees.map((item) => `- ${item.owner}：${item.task}`),
    "",
    `## 定量推演`,
    resolution.quantitativeNotes,
    "",
  ].join("\n");
}

export function inquiryMarkdown(report: InquiryReport): string {
  return [
    `# 议会问询报告`,
    "",
    `结论：${report.verdict === "pass" ? "通过，建议结案" : "未通过"}`,
    "",
    report.notes,
    "",
    `## 证据路径`,
    ...report.evidencePaths.map((item) => `- ${item}`),
    "",
    `## 验收核验`,
    ...report.criteriaChecks.map(
      (item) =>
        `- **${item.id}** ${item.target}：${item.passed ? "通过" : "未通过"} ｜ ${item.evidencePath} ｜ ${item.notes}`,
    ),
    "",
    `## 第十人风险复核`,
    ...report.tenthManRiskChecks.map(
      (item) =>
        `- **${item.challengeId}** ${item.stillPresent ? "风险仍在" : "已关闭"}：${item.response}`,
    ),
    "",
  ].join("\n");
}
