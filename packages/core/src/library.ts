import type {
  IssueCard,
  LibraryEntry,
  LibraryHitRef,
  LibrarySavedRef,
  MajorityReport,
  NobelCategory,
  RoleAcl,
  SourceLevel,
} from "./types";
import { NOBEL_CATEGORIES } from "./types";

const CATEGORY_KEYWORDS: Record<NobelCategory, string[]> = {
  physics: ["物理", "量子", "测量", "时钟", "延迟测量", "physics", "latency", "clock"],
  chemistry: ["化学", "材料", "电池", "催化", "chemistry", "material"],
  physiology_medicine: ["医学", "临床", "医疗", "生理", "健康", "medicine", "clinical"],
  literature: ["文学", "叙事", "文本", "术语", "literature", "terminology"],
  peace: ["和平", "公共政策", "国际关系", "治理", "法律", "合规", "监管", "peace", "policy", "compliance", "legal"],
  economics: [
    "经济",
    "金融",
    "商业",
    "产业",
    "结算",
    "支付",
    "清算",
    "对账",
    "架构",
    "economics",
    "finance",
    "settlement",
    "clearing",
    "payment",
    "reconciliation",
    "architecture",
  ],
};

export function classifyIssueText(text: string): NobelCategory {
  const haystack = text.toLowerCase();
  let best: NobelCategory = "economics";
  let bestScore = 0;
  for (const category of NOBEL_CATEGORIES) {
    const score = CATEGORY_KEYWORDS[category].reduce(
      (sum, keyword) => sum + (haystack.includes(keyword.toLowerCase()) ? 1 : 0),
      0,
    );
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  }
  return best;
}

export function classifyIssue(input: {
  title?: string;
  rawDemand?: string;
  card?: IssueCard | null;
}): NobelCategory {
  return classifyIssueText(
    [input.title, input.rawDemand, input.card?.title, input.card?.goal, input.card?.scopeBoundary]
      .filter(Boolean)
      .join(" "),
  );
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2);
}

export function aclAllowsLibrary(acl: RoleAcl, category?: NobelCategory): boolean {
  if (acl.libraryPermission === "none") return false;
  if (!category) return acl.libraryCategories.length > 0;
  return acl.libraryCategories.includes(category);
}

export function filterLibraryByAcl(entries: LibraryEntry[], acl: RoleAcl): LibraryEntry[] {
  if (acl.libraryPermission === "none") return [];
  return entries.filter((entry) => acl.libraryCategories.includes(entry.category));
}

export function searchLibrary(
  entries: LibraryEntry[],
  opts: {
    category?: NobelCategory;
    query?: string;
    allowedCategories?: NobelCategory[];
  },
): LibraryEntry[] {
  const allowed = opts.allowedCategories;
  const tokens = tokenize(opts.query ?? "");
  return entries
    .filter((entry) => (allowed ? allowed.includes(entry.category) : true))
    .filter((entry) => (opts.category ? entry.category === opts.category || entry.tags.includes(opts.category) : true))
    .map((entry) => {
      const blob = `${entry.title} ${entry.summary} ${entry.body} ${entry.tags.join(" ")}`.toLowerCase();
      const score = tokens.reduce((sum, token) => sum + (blob.includes(token) ? 1 : 0), 0);
      return { entry, score };
    })
    .filter((item) => (tokens.length === 0 ? true : item.score > 0 || item.entry.category === opts.category))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.entry);
}

export function toLibraryHit(entry: LibraryEntry): LibraryHitRef {
  return {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    sourceLevel: entry.sourceLevel,
    sourceUrl: entry.sourceUrl,
  };
}

export function libraryContextPayload(entries: LibraryEntry[]) {
  return entries.map((entry) => ({
    source: "资料库",
    id: entry.id,
    title: entry.title,
    category: entry.category,
    tags: entry.tags,
    summary: entry.summary,
    body: entry.body,
    sourceLevel: entry.sourceLevel,
    sourceUrl: entry.sourceUrl,
    verificationStatus: entry.verificationStatus,
  }));
}

function slugTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, " ");
}

export function findDuplicate(
  entries: LibraryEntry[],
  candidate: Pick<LibraryEntry, "title" | "category" | "sourceUrl">,
): LibraryEntry | undefined {
  return entries.find((entry) => {
    if (entry.category !== candidate.category) return false;
    if (candidate.sourceUrl && entry.sourceUrl && entry.sourceUrl === candidate.sourceUrl) {
      return true;
    }
    return slugTitle(entry.title) === slugTitle(candidate.title);
  });
}

export function ingestResearchEntries(input: {
  existing: LibraryEntry[];
  report: MajorityReport;
  category: NobelCategory;
  issueId: string;
  now?: string;
}): { entries: LibraryEntry[]; saved: LibrarySavedRef[] } {
  const now = input.now ?? new Date().toISOString();
  const next = [...input.existing];
  const saved: LibrarySavedRef[] = [];

  const candidates: Array<Omit<LibraryEntry, "id" | "createdAt" | "updatedAt">> = [];

  for (const conclusion of input.report.keyConclusions ?? []) {
    if (conclusion.pendingVerification) continue;
    if (conclusion.highestSourceLevel === "L4") continue;
    const sources = input.report.sources.filter((source) =>
      conclusion.sourceIds.includes(source.id),
    );
    const best = sources.sort((a, b) => a.level.localeCompare(b.level))[0];
    candidates.push({
      title: conclusion.statement,
      category: input.category,
      tags: [input.category, "research"],
      summary: conclusion.statement,
      body: [
        conclusion.statement,
        `最高信源等级：${conclusion.highestSourceLevel}`,
        ...sources.map((source) => `${source.level} ${source.title} ${source.url ?? ""}`),
      ].join("\n"),
      sourceLevel: conclusion.highestSourceLevel,
      sourceUrl: best?.url,
      verificationStatus:
        conclusion.sourceIds.length >= 2 ? "cross_checked" : "verified",
      sourceIssueId: input.issueId,
      sourceNode: "research",
    });
  }

  for (const fact of input.report.keyFacts ?? []) {
    if (fact.status !== "verified") continue;
    const sources = input.report.sources.filter((source) => fact.sourceIds.includes(source.id));
    if (sources.length === 0 || sources.every((source) => source.level === "L4")) continue;
    const bestLevel = sources
      .map((source) => source.level)
      .sort()[0] as SourceLevel;
    candidates.push({
      title: fact.statement,
      category: input.category,
      tags: [input.category, "fact"],
      summary: fact.statement,
      body: [
        fact.statement,
        `独立出版方：${fact.independentPublishers.join("、")}`,
        ...sources.map((source) => `${source.level} ${source.title}`),
      ].join("\n"),
      sourceLevel: bestLevel,
      sourceUrl: sources.find((source) => source.url)?.url,
      verificationStatus: "cross_checked",
      sourceIssueId: input.issueId,
      sourceNode: "research",
    });
  }

  for (const candidate of candidates) {
    const duplicate = findDuplicate(next, candidate);
    if (duplicate) {
      const updated: LibraryEntry = {
        ...duplicate,
        ...candidate,
        id: duplicate.id,
        createdAt: duplicate.createdAt,
        updatedAt: now,
      };
      const index = next.findIndex((item) => item.id === duplicate.id);
      next[index] = updated;
      saved.push({
        id: updated.id,
        title: updated.title,
        category: updated.category,
        action: "updated",
      });
    } else {
      const created: LibraryEntry = {
        ...candidate,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      next.push(created);
      saved.push({
        id: created.id,
        title: created.title,
        category: created.category,
        action: "created",
      });
    }
  }

  return { entries: next, saved };
}

export function libraryEntryMarkdown(entry: LibraryEntry, locale: "en" | "zh-CN" = "en"): string {
  if (locale === "zh-CN") {
    return [
      `# ${entry.title}`,
      "",
      `- 诺贝尔奖分类：${entry.category}`,
      `- 信源等级：${entry.sourceLevel}`,
      `- 交叉验证：${entry.verificationStatus}`,
      entry.sourceUrl ? `- 出处：${entry.sourceUrl}` : "- 出处：（无）",
      entry.sourceIssueId ? `- 来源议题：${entry.sourceIssueId}` : "- 来源议题：手工录入",
      entry.sourceNode ? `- 来源节点：${entry.sourceNode}` : "- 来源节点：manual",
      `- 标签：${entry.tags.join("、") || "无"}`,
      "",
      "## 摘要",
      entry.summary,
      "",
      "## 正文",
      entry.body,
      "",
    ].join("\n");
  }
  return [
    `# ${entry.title}`,
    "",
    `- Nobel category: ${entry.category}`,
    `- Source level: ${entry.sourceLevel}`,
    `- Verification: ${entry.verificationStatus}`,
    entry.sourceUrl ? `- Source URL: ${entry.sourceUrl}` : "- Source URL: (none)",
    entry.sourceIssueId ? `- Source issue: ${entry.sourceIssueId}` : "- Source issue: manual entry",
    entry.sourceNode ? `- Source node: ${entry.sourceNode}` : "- Source node: manual",
    `- Tags: ${entry.tags.join(", ") || "none"}`,
    "",
    "## Summary",
    entry.summary,
    "",
    "## Body",
    entry.body,
    "",
  ].join("\n");
}

export function seedLibraryEntries(
  now = "2026-12-19T00:00:00.000Z",
  locale: "en" | "zh-CN" = "en",
): LibraryEntry[] {
  if (locale === "zh-CN") return seedLibraryEntriesZh(now);
  const base = (
    partial: Omit<LibraryEntry, "createdAt" | "updatedAt" | "verificationStatus"> & {
      verificationStatus?: LibraryEntry["verificationStatus"];
    },
  ): LibraryEntry => ({
    verificationStatus: "cross_checked",
    createdAt: now,
    updatedAt: now,
    ...partial,
  });

  return [
    base({
      id: "lib-physics-clock",
      title: "Clock-sync uncertainty in distributed measurement",
      category: "physics",
      tags: ["physics", "measurement", "latency", "clock"],
      summary: "Precision measurement must include clock-sync error in the latency scope, or peak conclusions are not comparable.",
      body: "Physics measurement requires reporting uncertainty. If engineering latency ignores clock drift, measurement error is misread as system regression.",
      sourceLevel: "L2",
      sourceUrl: "https://example.org/physics/clock-sync",
      sourceNode: "manual",
    }),
    base({
      id: "lib-chem-battery",
      title: "Material stability claims need a repeatable experiment scope",
      category: "chemistry",
      tags: ["chemistry", "materials"],
      summary: "Chemistry and materials conclusions must include repeatable conditions; a single observation is not a finding.",
      body: "Demo entry: stability claims should record temperature, batch, and control samples, with at least one independent cross-check.",
      sourceLevel: "L2",
      sourceUrl: "https://example.org/chemistry/stability",
      sourceNode: "manual",
    }),
    base({
      id: "lib-med-evidence",
      title: "Evidence grading for clinical decision support",
      category: "physiology_medicine",
      tags: ["medicine", "evidence"],
      summary: "Medical systems should separate guidelines, trials, and anecdotes before go-live; anecdotes must not rewrite care paths.",
      body: "In physiology or medicine issues, L4 anecdotes are leads only. Key efficacy conclusions need guideline or controlled-study cross-checks.",
      sourceLevel: "L1",
      sourceUrl: "https://example.org/medicine/evidence-grade",
      sourceNode: "manual",
    }),
    base({
      id: "lib-lit-terms",
      title: "Terminology consistency in technical prose",
      category: "literature",
      tags: ["literature", "terminology"],
      summary: "The same concept must keep the same term in the resolution and acceptance criteria.",
      body: "Literary material stresses narrative consistency. In council text, keywords in the scope boundary must not change meaning midstream.",
      sourceLevel: "L3",
      sourceUrl: "https://example.org/literature/terminology",
      sourceNode: "manual",
    }),
    base({
      id: "lib-peace-compliance",
      title: "Payment compliance and consumer-protection points",
      category: "peace",
      tags: ["peace", "compliance", "legal", "payment"],
      summary: "Payment-rail changes are public-policy and legal-governance issues; an unreviewed launch breaks traceability and consumer protection.",
      body: "The Peace category covers law and social governance. Clearing changes should keep audit trails, dual control, and a complaint remedy path.",
      sourceLevel: "L1",
      sourceUrl: "https://example.org/peace/payment-compliance",
      sourceNode: "manual",
    }),
    base({
      id: "lib-econ-dual-run",
      title: "Clearing changes should dual-run reconciliation before cutover",
      category: "economics",
      tags: ["economics", "settlement", "payment", "clearing", "reconciliation"],
      summary: "Financial-infrastructure rewrites should keep a rollback surface and prove correctness with dual-run reconciliation before cutover.",
      body: "Economics and financial-infrastructure practice show that a one-shot full cutover concentrates reconciliation risk. Dual-run compares old and new variance without stopping posting.",
      sourceLevel: "L2",
      sourceUrl: "https://example.org/economics/dual-run-clearing",
      sourceNode: "manual",
    }),
    base({
      id: "lib-econ-audit",
      title: "Settlement paths must reconstruct a single cash movement",
      category: "economics",
      tags: ["economics", "settlement", "audit", "clearing"],
      summary: "Critical cash paths in commercial and financial systems must be traceable and reconstructable.",
      body: "Demo L1 scope: if sampled cash-path reconstruction fails, the rewrite cannot be accepted. An event-driven change must not weaken the reconciliation loop.",
      sourceLevel: "L1",
      sourceUrl: "https://example.org/economics/audit-trail",
      sourceNode: "manual",
    }),
  ];
}

function seedLibraryEntriesZh(now: string): LibraryEntry[] {
  return seedLibraryEntries(now, "en").map((entry) => {
    const zh: Record<string, Partial<LibraryEntry>> = {
      "lib-physics-clock": {
        title: "分布式测量中的时钟同步不确定度",
        summary: "精密测量要求把时钟同步误差计入延迟口径，否则峰值结论不可比。",
        body: "物理学测量传统要求报告不确定度。工程延迟若忽略时钟漂移，会把测量误差误判为系统退化。",
      },
      "lib-chem-battery": {
        title: "材料稳定性评估需给出可重复实验口径",
        summary: "化学与材料结论必须附可重复实验条件，单次观测不得作为定论。",
        body: "示例条目：稳定性结论应记录温度、批次与对照样，并至少交叉一次独立实验。",
      },
      "lib-med-evidence": {
        title: "临床决策支持系统的证据分级",
        summary: "医学系统上线前应按证据等级区分指南、试验与个案，个案不得直接改写诊疗路径。",
        body: "生理学或医学议题中，L4 个案只能作为线索。关键疗效结论需要指南或对照研究交叉。",
      },
      "lib-lit-terms": {
        title: "技术文本的术语一致性",
        summary: "同一概念在决议与验收口径中必须使用同一术语，避免文学性歧义进入工程交办。",
        body: "文学类资料强调叙事一致。映射到议会文本时，口径边界中的关键词不得前后换义。",
      },
      "lib-peace-compliance": {
        title: "支付业务合规与消费者权益保护要点",
        summary: "支付通道变更属于公共政策与法律治理议题，未评审上线会破坏可追溯与消费者保护。",
        body: "和平奖口径覆盖法律与社会治理。支付清算变更应保留审计轨迹、双人复核与投诉救济路径。",
      },
      "lib-econ-dual-run": {
        title: "清算系统变更应先双轨对账再切流",
        summary: "金融基础设施改造应保留回滚面，用双轨对账验证正确性后再切流。",
        body: "经济学与金融基础设施实践表明：一次性全面切流会把对账风险集中暴露。双轨运行能在不中断入账的前提下比较新旧链路差异率。",
      },
      "lib-econ-audit": {
        title: "结算链路必须能还原单笔资金路径",
        summary: "商业与金融系统的关键资金路径应可追溯、可还原，这是结算正确性的前提。",
        body: "示例 L1 口径：抽检资金路径还原失败即判定改造不可验收。事件驱动改造不得削弱对账闭环。",
      },
    };
    return { ...entry, ...zh[entry.id] };
  });
}
