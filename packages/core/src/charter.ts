import type { LibraryCatalog } from "./library-governance";

export const CHARTER_WORK_ID = "lib-t0-charter";
export const CHARTER_REVISION_ID = "lib-t0-charter-r0001";

export const CHARTER_ARTICLES = [
  "Article I",
  "Article II",
  "Article III",
  "Article IV",
] as const;

export function charterText(locale: "en" | "zh-CN" = "en"): {
  title: string;
  summary: string;
  body: string;
} {
  if (locale === "zh-CN") {
    return {
      title: "T0 资料库宪章",
      summary: "跨领域最高位阶宪章：合作底线、消极义务、程序正义与原则冲突规则。",
      body: charterBodyZh(),
    };
  }
  return {
    title: "T0 Library Charter",
    summary:
      "Cross-domain foundational charter: cooperation floor, negative duties, procedural justice, and the inter-principle conflict rule.",
    body: charterBodyEn(),
  };
}

export function charterBodyEn(): string {
  return [
    "Article I — Minima Moralia (Foundational Floor for Rational Cooperation)",
    "No rational actor can deny these constraints without contradicting the premise of cooperation itself. Agreements must be kept (pacta sunt servanda). Ratified resolutions and baseline facts must never be silently altered or overwritten. Sources must remain traceable.",
    "",
    "Article II — Negative Duties from Vulnerability & Interdependence",
    "These constraints follow from vulnerability and mutual dependence: do no unjustified harm, and do not arbitrarily strip the conditions of cooperation. Article II is a Red Flag trigger and a veto criterion for the Tenth Man and the Resolution Gate.",
    "",
    "Article III — Procedural Justice Conditions",
    "All parties have equal standing in deliberation. No one-sided listening (audi alteram partem). Reasons must be given. Accountability is complete: human edits and agent runs leave an immutable audit trail.",
    "",
    "Article IV — Inter-Principle Conflict Rule",
    "When Article I (keeping agreements) collides with Article II (preventing unjustified harm) — for example, an existing agreement is later proven to cause serious harm — performance may be suspended under Article II only by following Article III procedure: publicly stated reasons, an immutable audit trail, and formal re-vote or ratification. Silent breach is forbidden.",
  ].join("\n");
}

export function charterBodyZh(): string {
  return [
    "第一条 — 道德底线（理性合作的最低约束）",
    "任何理性行动者都不能否认这些约束，否则就否定了合作本身。约定必须遵守。已批准的决议与基线事实不得被静默改写或覆盖。来源必须可追溯。",
    "",
    "第二条 — 源于脆弱性与相互依存的消极义务",
    "不得施加无正当理由的伤害，不得任意剥夺合作条件。本条是第十人与决议门的红旗触发条件和否决标准。",
    "",
    "第三条 — 程序正义条件",
    "各方在审议中地位平等。不得只听一面之词。必须给出理由。人工修改与 Agent 运行都必须留下不可变审计轨迹。",
    "",
    "第四条 — 原则冲突规则",
    "当第一条（守约）与第二条（防止不正当伤害）冲突时，例如既有约定后来被证明会造成严重伤害，只有遵循第三条程序（公开理由、不可变审计、正式再表决或再批准）才可依第二条暂停履行，禁止静默违约。",
  ].join("\n");
}

export function charterContainsAllArticles(body: string): boolean {
  return (
    body.includes("Article I") &&
    body.includes("Article II") &&
    body.includes("Article III") &&
    body.includes("Article IV")
  ) || (
    body.includes("第一条") &&
    body.includes("第二条") &&
    body.includes("第三条") &&
    body.includes("第四条")
  );
}

export function ensureCharter(catalog: LibraryCatalog, locale: "en" | "zh-CN" = "en"): boolean {
  if (catalog.works.has(CHARTER_WORK_ID)) return false;
  const text = charterText(locale);
  catalog.write({
    workId: CHARTER_WORK_ID,
    revisionId: CHARTER_REVISION_ID,
    title: text.title,
    category: "peace",
    tags: ["charter", "t0", "global", "peace", "economics", "physics", "chemistry", "physiology_medicine", "literature"],
    summary: text.summary,
    body: text.body,
    sourceLevel: "L1",
    authorityTier: 0,
    tierConfirmedBy: "charter-seed",
    issuer: "council-charter",
    scope: "global",
    speciality: "general",
    actorType: "system",
    actorId: "charter-seed",
    reason: "seed T0 library charter",
  });
  return true;
}
