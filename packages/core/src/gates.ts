import { normalizeLocale, type Locale } from "./locale";
import type {
  CouncilResponse,
  GateResult,
  InquiryReport,
  IssueCard,
  LibraryEntry,
  MajorityReport,
  Resolution,
  SourceRef,
  TenthManReport,
} from "./types";

function fail(
  gate: GateResult["gate"],
  reasons: string[],
  details?: Record<string, unknown>,
): GateResult {
  return { gate, verdict: "fail", reasons, details };
}

function pass(gate: GateResult["gate"], details?: Record<string, unknown>): GateResult {
  return { gate, verdict: "pass", reasons: [], details };
}

function pending(
  gate: GateResult["gate"],
  reasons: string[],
  details?: Record<string, unknown>,
): GateResult {
  return { gate, verdict: "pending", reasons, details };
}

function isBlank(value: string | undefined | null): boolean {
  return !value || value.trim().length === 0;
}

function t(locale: Locale, en: string, zh: string) {
  return locale === "zh-CN" ? zh : en;
}

export function evaluateInitiationGate(
  card: IssueCard | null | undefined,
  locale: Locale | string = "en",
): GateResult {
  const lang = normalizeLocale(locale);
  const reasons: string[] = [];
  if (!card) {
    return fail("initiation", [t(lang, "Missing structured issue card", "缺少结构化议题卡")]);
  }
  if (isBlank(card.scopeBoundary)) {
    reasons.push(t(lang, "Missing scope boundary; research is blocked", "缺少口径边界，不准进入调研"));
  }
  if (!card.hypotheses || card.hypotheses.length < 3) {
    reasons.push(t(lang, "Fewer than 3 falsifiable hypotheses", "可证伪假设不足 3 条"));
  }
  if (card.hypotheses && card.hypotheses.length > 7) {
    reasons.push(t(lang, "More than 7 hypotheses; the issue is not converged", "可证伪假设超过 7 条，议题未收束"));
  }
  for (const hypothesis of card.hypotheses ?? []) {
    if (isBlank(hypothesis.statement) || isBlank(hypothesis.falsifyIf)) {
      reasons.push(
        t(
          lang,
          `Hypothesis ${hypothesis.id || "unnumbered"} is missing a statement or falsifier`,
          `假设 ${hypothesis.id || "未编号"} 缺少陈述或证伪条件`,
        ),
      );
    }
  }
  if (isBlank(card.goal)) {
    reasons.push(t(lang, "Missing issue goal", "缺少议题目标"));
  }
  return reasons.length ? fail("initiation", reasons) : pass("initiation");
}

function sourceMap(sources: SourceRef[]): Map<string, SourceRef> {
  return new Map(sources.map((source) => [source.id, source]));
}

function independentPublishers(
  sourceIds: string[],
  sources: Map<string, SourceRef>,
): string[] {
  const publishers = new Set<string>();
  for (const id of sourceIds) {
    const source = sources.get(id);
    if (source?.publisher) publishers.add(source.publisher.trim());
  }
  return [...publishers];
}

function highestLevel(sourceIds: string[], sources: Map<string, SourceRef>) {
  const rank = { L1: 1, L2: 2, L3: 3, L4: 4 } as const;
  let best: keyof typeof rank | null = null;
  for (const id of sourceIds) {
    const source = sources.get(id);
    if (!source) continue;
    if (!best || rank[source.level] < rank[best]) best = source.level;
  }
  return best;
}

export function evaluateEvidenceGate(
  report: MajorityReport | null | undefined,
  locale: Locale | string = "en",
): GateResult {
  const lang = normalizeLocale(locale);
  if (!report) {
    return fail("evidence", [t(lang, "Missing majority research report", "缺少多数派调研报告")]);
  }

  const sources = sourceMap(report.sources ?? []);
  const reasons: string[] = [];
  const pendingItems: string[] = [];
  let hardBlock = false;
  const annotatedFacts = (report.keyFacts ?? []).map((fact) => {
    const publishers = independentPublishers(fact.sourceIds, sources);
    const onlyL4 =
      fact.sourceIds.length > 0 &&
      fact.sourceIds.every((id) => sources.get(id)?.level === "L4");
    const verified = publishers.length >= 2 && !onlyL4;
    if (!verified) {
      pendingItems.push(fact.id);
      reasons.push(
        t(
          lang,
          `Key fact ${fact.id} lacks ≥2 independent sources and is marked pending`,
          `关键事实 ${fact.id} 未完成 ≥2 独立信源交叉验证，强制标为待核实`,
        ),
      );
    }
    return {
      ...fact,
      independentPublishers: publishers,
      status: verified ? ("verified" as const) : ("pending_verification" as const),
    };
  });

  const annotatedConclusions = (report.keyConclusions ?? []).map((conclusion) => {
    const level = highestLevel(conclusion.sourceIds, sources);
    const publishers = independentPublishers(conclusion.sourceIds, sources);
    const l4Only = level === "L4" || conclusion.sourceIds.length === 0;
    const weak = l4Only || publishers.length < 2;
    if (l4Only) {
      hardBlock = true;
      reasons.push(
        t(
          lang,
          `Key conclusion ${conclusion.id} cites only L4 or has no valid source and cannot stand`,
          `关键结论 ${conclusion.id} 仅挂 L4 来源或缺少有效信源，禁止作为结论`,
        ),
      );
    } else if (publishers.length < 2) {
      reasons.push(
        t(
          lang,
          `Key conclusion ${conclusion.id} lacks ≥2 independent sources`,
          `关键结论 ${conclusion.id} 缺少 ≥2 独立信源交叉验证`,
        ),
      );
    }
    if (weak) pendingItems.push(conclusion.id);
    return {
      ...conclusion,
      highestSourceLevel: level ?? "L4",
      pendingVerification: weak,
    };
  });

  if ((report.keyFacts ?? []).length === 0) {
    hardBlock = true;
    reasons.push(t(lang, "Majority report is missing key facts", "多数派报告缺少关键事实清单"));
  }
  if ((report.keyConclusions ?? []).length === 0) {
    hardBlock = true;
    reasons.push(t(lang, "Majority report is missing key conclusions", "多数派报告缺少关键结论"));
  }
  if ((report.unverifiedBoundaries ?? []).filter((item) => !isBlank(item)).length === 0) {
    hardBlock = true;
    reasons.push(t(lang, "Missing unverified-boundary list", "缺少未查实边界清单"));
  }

  const details = {
    annotatedFacts,
    annotatedConclusions,
    pendingItems,
  };

  if (reasons.length === 0) {
    return pass("evidence", details);
  }

  return hardBlock ? fail("evidence", reasons, details) : pending("evidence", reasons, details);
}

export function collectChallengeIds(report: TenthManReport): string[] {
  return [
    ...report.challengesToConsensus.map((item) => item.id),
    ...report.challengesToVetoes.map((item) => item.id),
  ];
}

export function evaluateTenthManGate(
  report: TenthManReport | null | undefined,
  responses: CouncilResponse[] | null | undefined,
  locale: Locale | string = "en",
): GateResult {
  const lang = normalizeLocale(locale);
  const reasons: string[] = [];
  if (!report) {
    return fail("tenth_man", [
      t(lang, "Missing independent Tenth Man report; no resolution may form", "缺少独立第十人报告，不准形成决议"),
    ]);
  }
  const challengeIds = collectChallengeIds(report);
  if (challengeIds.length === 0) {
    reasons.push(t(lang, "Tenth Man report raised no challenge", "第十人报告未提出任何挑战"));
  }
  if (isBlank(report.overallDissent)) {
    reasons.push(t(lang, "Tenth Man report is missing overall dissent", "第十人报告缺少总体反向意见"));
  }

  const responseMap = new Map(
    (responses ?? []).map((item) => [item.challengeId, item]),
  );
  for (const id of challengeIds) {
    const response = responseMap.get(id);
    if (!response) {
      reasons.push(t(lang, `Council has not answered Tenth Man challenge ${id}`, `议会未回应第十人挑战 ${id}`));
      continue;
    }
    if (response.decision !== "adopt" && response.decision !== "reject") {
      reasons.push(t(lang, `Challenge ${id} is missing an adopt/reject decision`, `挑战 ${id} 缺少采纳/驳回决定`));
    }
    if (isBlank(response.reason)) {
      reasons.push(t(lang, `Challenge ${id} is missing an adopt or reject reason`, `挑战 ${id} 缺少采纳或驳回理由`));
    }
  }

  return reasons.length ? fail("tenth_man", reasons) : pass("tenth_man");
}

export function evaluateResolutionGate(
  resolution: Resolution | null | undefined,
  locale: Locale | string = "en",
  library: LibraryEntry[] = [],
): GateResult {
  const lang = normalizeLocale(locale);
  if (!resolution) {
    return fail("resolution", [t(lang, "Missing executable resolution", "缺少可执行决议")]);
  }
  const reasons: string[] = [];
  if (isBlank(resolution.conclusion)) {
    reasons.push(t(lang, "Resolution is missing a conclusion", "决议缺少结论"));
  }
  if ((resolution.dontList ?? []).filter((item) => !isBlank(item)).length === 0) {
    reasons.push(t(lang, "Missing do-not list; assignment is blocked", "缺少不做清单，不准交办"));
  }
  if (
    (resolution.unverifiedBoundaries ?? []).filter((item) => !isBlank(item)).length ===
    0
  ) {
    reasons.push(t(lang, "Missing unverified boundaries; assignment is blocked", "缺少未查实边界，不准交办"));
  }
  const criteria = (resolution.acceptanceCriteria ?? []).filter(
    (item) => !isBlank(item.metric) && !isBlank(item.threshold),
  );
  if (criteria.length === 0) {
    reasons.push(t(lang, "Missing testable acceptance criteria; assignment is blocked", "缺少可验证验收口径，不准交办"));
  }
  if ((resolution.assignees ?? []).length === 0) {
    reasons.push(t(lang, "Missing assignees", "缺少交办对象"));
  }
  const charterBlob = [
    resolution.conclusion,
    ...(resolution.doList ?? []),
    resolution.quantitativeNotes,
  ].join("\n");
  if (
    /silent(ly)? (alter|overwrite|breach|override)/i.test(charterBlob) &&
    !/article iii|Article III|第三条/i.test(charterBlob)
  ) {
    reasons.push(
      t(
        lang,
        "Resolution proposes a silent breach, which T0 Charter Article II/IV forbids without Article III procedure",
        "决议提出静默违约，违反 T0 宪章第二、四条，且未履行第三条程序",
      ),
    );
  }
  const blob = [
    resolution.conclusion,
    ...(resolution.doList ?? []),
    ...(resolution.dontList ?? []),
    resolution.quantitativeNotes,
    ...(resolution.citedLibraryIds ?? []),
  ].join("\n");
  for (const entry of library) {
    const cited =
      (resolution.citedLibraryIds ?? []).includes(entry.id) ||
      blob.includes(entry.id) ||
      (entry.title.length >= 12 && blob.includes(entry.title));
    if (!cited) continue;
    if (entry.flag === "negative" || (entry.status && entry.status !== "active")) {
      reasons.push(
        t(
          lang,
          `Resolution cites red-flagged library work ${entry.id}`,
          `决议引用了红旗资料 ${entry.id}`,
        ),
      );
    }
    if (entry.flag === "disputed") {
      reasons.push(
        t(
          lang,
          `Resolution cites unresolved yellow-flag library work ${entry.id}`,
          `决议引用了未解决黄旗资料 ${entry.id}`,
        ),
      );
    }
  }
  return reasons.length ? fail("resolution", reasons) : pass("resolution");
}

function looksLikeEvidencePath(path: string): boolean {
  const value = path.trim();
  if (value.length < 3) return false;
  return (
    value.includes("/") ||
    value.includes("\\") ||
    value.endsWith(".md") ||
    value.endsWith(".json") ||
    value.endsWith(".txt") ||
    value.endsWith(".pdf") ||
    value.startsWith("data/")
  );
}

export function evaluateInquiryGate(
  inquiry: InquiryReport | null | undefined,
  tenthMan: TenthManReport | null | undefined,
  locale: Locale | string = "en",
): GateResult {
  const lang = normalizeLocale(locale);
  if (!inquiry) {
    return fail("inquiry", [t(lang, "Missing inquiry report", "缺少问询报告")]);
  }
  const reasons: string[] = [];
  const paths = (inquiry.evidencePaths ?? []).filter(looksLikeEvidencePath);
  if (paths.length === 0) {
    reasons.push(t(lang, "Missing real evidence path; closure is blocked", "缺少真实证据路径，不准结案"));
  }
  if (!tenthMan) {
    reasons.push(t(lang, "Tenth Man report is missing at closure", "结案时找不到第十人报告，无法核对风险项"));
  } else {
    const required = collectChallengeIds(tenthMan);
    const checks = new Map(
      (inquiry.tenthManRiskChecks ?? []).map((item) => [item.challengeId, item]),
    );
    for (const id of required) {
      const check = checks.get(id);
      if (!check || isBlank(check.response)) {
        reasons.push(t(lang, `Tenth Man risk ${id} was not answered`, `未逐条回应第十人风险项 ${id}`));
      }
    }
  }
  if ((inquiry.criteriaChecks ?? []).length === 0) {
    reasons.push(t(lang, "Acceptance criteria were not checked item by item", "未对照验收口径逐项核验"));
  }
  if (inquiry.verdict !== "pass") {
    reasons.push(t(lang, "Inquiry verdict did not pass; closure is blocked", "问询结论未通过，不准结案"));
  }
  return reasons.length ? fail("inquiry", reasons) : pass("inquiry");
}
