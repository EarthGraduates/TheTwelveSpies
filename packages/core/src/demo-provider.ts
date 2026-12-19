import type {
  CouncilResponse,
  DeliveryEvidence,
  InquiryReport,
  IssueCard,
  MajorityReport,
  ResearchDraft,
  Resolution,
  RoleId,
  TenthManReport,
  TokenUsage,
} from "./types";
import { usageFromTokens } from "./pricing";
import { normalizeLocale, type Locale } from "./locale";
import {
  buildDemoCouncilResponsesZh,
  buildDemoDeliveryZh,
  buildDemoInquiryZh,
  buildDemoIssueCardZh,
  buildDemoResearchZh,
  buildDemoResolutionZh,
  buildDemoTenthManZh,
  generateDemoRoleOutputZh,
} from "./demo-provider-zh";

export type DemoFault =
  | "none"
  | "initiation"
  | "evidence"
  | "tenth_man"
  | "resolution"
  | "inquiry";

export interface DemoGeneration {
  artifacts: Record<string, unknown>;
  usage: TokenUsage;
  model: string;
}

const DEMO_MODEL = "demo-council";

function usage(input: number, output: number): TokenUsage {
  return usageFromTokens(DEMO_MODEL, "demo", input, output);
}

export function buildDemoIssueCard(
  rawDemand: string,
  fault: DemoFault,
  locale: Locale | string = "en",
): IssueCard {
  if (normalizeLocale(locale) === "zh-CN") {
    return buildDemoIssueCardZh(rawDemand, fault);
  }
  if (fault === "initiation") {
    return {
      title: "Unscoped emergency launch request",
      goal: "Ship immediately",
      scopeBoundary: "",
      outOfScope: [],
      enterpriseAlignment: "Short-term revenue",
      hypotheses: [
        {
          id: "H1",
          statement: "Launching now will not cause harm",
          falsifyIf: "",
        },
      ],
      rawDemand,
    };
  }

  return {
    title: "Should the core settlement path move to an event-driven architecture?",
    goal: "Decide whether an event-driven settlement rewrite should be approved this quarter without weakening reconciliation correctness.",
    scopeBoundary:
      "Domestic CNY settlement main path only (order success → clearing → reconciliation → posting). Cross-border, marketing subsidies, and historical migration are out of scope.",
    outOfScope: [
      "Cross-border settlement",
      "Marketing subsidy clearing",
      "Historical store migration beyond five years",
    ],
    enterpriseAlignment:
      "Aligns with “settlement correctness over throughput” and “auditable change”. If the rewrite weakens the reconciliation loop, it is not aligned.",
    hypotheses: [
      {
        id: "H1",
        statement: "After the event-driven rewrite, end-of-day reconciliation variance stays at or below the current 0.02% baseline.",
        falsifyIf: "Two-week canary end-of-day variance exceeds 0.02%.",
      },
      {
        id: "H2",
        statement: "Peak clearing latency stays within 3 seconds without upsizing the core ledger store.",
        falsifyIf: "Peak P99 clearing latency exceeds 3 seconds, or the ledger store must be upsized.",
      },
      {
        id: "H3",
        statement: "Required audit trails can reconstruct the full cash path of a single payment from the event log.",
        falsifyIf: "Any of 100 sampled payments cannot be fully reconstructed.",
      },
      {
        id: "H4",
        statement: "Dual-run reconciliation can finish within one quarter without a one-shot cutover.",
        falsifyIf: "Dual-run reconciliation cannot run stably for 90 days.",
      },
    ],
    rawDemand,
  };
}

export function buildDemoResearch(
  fault: DemoFault,
  locale: Locale | string = "en",
): {
  draft: ResearchDraft;
  report: MajorityReport;
} {
  if (normalizeLocale(locale) === "zh-CN") {
    return buildDemoResearchZh(fault);
  }

  const draft: ResearchDraft = {
    internalNotes:
      "INTERNAL_DRAFT_SECRET research draft: considered citing a social rumor that reconciliation had collapsed, then discarded it as unverified. The Tenth Man must never see this text.",
    workingHypotheses: ["Dual-run reconciliation before cutover", "Keep the old clearing job as rollback"],
    rawSearchLog: [
      "INTERNAL_SEARCH_LOG query site:gov payment clearing audit",
      "INTERNAL_SEARCH_LOG discarded L4 community rumor",
    ],
    discardedLeads: ["INTERNAL_DISCARDED anonymous forum claim that regulators will halt event-driven work"],
  };

  if (fault === "evidence") {
    return {
      draft,
      report: {
        summary: "The majority wants an immediate full cutover.",
        keyFacts: [
          {
            id: "F1",
            statement: "Community posts claim the current reconciliation path is unusable.",
            sourceIds: ["S-L4"],
            independentPublishers: ["Anonymous community"],
            status: "verified",
          },
        ],
        keyConclusions: [
          {
            id: "C1",
            statement: "Cut over fully to event-driven this week.",
            sourceIds: ["S-L4"],
            highestSourceLevel: "L4",
            pendingVerification: false,
          },
        ],
        sources: [
          {
            id: "S-L4",
            title: "Group-chat rumor",
            level: "L4",
            publisher: "Anonymous community",
            excerpt: "Heard reconciliation already collapsed",
          },
        ],
        unverifiedBoundaries: [],
        majorityOpinion: "Cut over immediately.",
        acceptedItems: ["Full cutover"],
        vetoItems: ["Keep dual-run"],
      },
    };
  }

  return {
    draft,
    report: {
      summary:
        "Compliance and engineering precedent support an event-driven rewrite that dual-runs first and cuts over later, with reconciliation variance and audit reconstruction as hard gates.",
      keyFacts: [
        {
          id: "F1",
          statement: "Payment-clearing changes must retain a reconstructable audit trail.",
          sourceIds: ["S1", "S2"],
          independentPublishers: ["Example central bank", "Example clearing standards body"],
          status: "verified",
        },
        {
          id: "F2",
          statement: "Peer institutions used dual-run reconciliation, and canary variance returned near baseline.",
          sourceIds: ["S3", "S4"],
          independentPublishers: ["Example financial daily", "First-hand engineering test"],
          status: "verified",
        },
      ],
      keyConclusions: [
        {
          id: "C1",
          statement: "The event-driven rewrite may be approved this quarter, but dual-run reconciliation cannot be skipped.",
          sourceIds: ["S1", "S3"],
          highestSourceLevel: "L1",
          pendingVerification: false,
        },
        {
          id: "C2",
          statement: "A one-shot full cutover exceeds the acceptable risk threshold and should be vetoed.",
          sourceIds: ["S2", "S4"],
          highestSourceLevel: "L2",
          pendingVerification: false,
        },
      ],
      sources: [
        {
          id: "S1",
          title: "Payment clearing audit requirements (demo L1)",
          url: "https://www.pbc.gov.example/audit",
          level: "L1",
          publisher: "Example central bank",
          excerpt: "Critical cash paths must be traceable and reconstructable.",
        },
        {
          id: "S2",
          title: "Clearing change-control standard (demo L1)",
          url: "https://standards.example/clearing",
          level: "L1",
          publisher: "Example clearing standards body",
          excerpt: "Material changes need a rollback surface and a reconciliation scope.",
        },
        {
          id: "S3",
          title: "Peer dual-run clearing transition (demo L2)",
          url: "https://www.ft.example/dual-run",
          level: "L2",
          publisher: "Example financial daily",
          excerpt: "Dual-run is a common transition strategy.",
        },
        {
          id: "S4",
          title: "Settlement peak latency test (demo L3)",
          url: "https://eng.example/latency",
          level: "L3",
          publisher: "First-hand engineering test",
          excerpt: "After peak shaving, P99 can return under 3 seconds.",
        },
        {
          id: "S5",
          title: "Community rumor: regulator halt (demo L4, lead only)",
          level: "L4",
          publisher: "Anonymous community",
          excerpt: "Unverified rumor; not used as a conclusion.",
        },
      ],
      unverifiedBoundaries: [
        "Whether cross-border clearing reuse the same event bus is unverified",
        "Ledger lock contention on peak promotion days lacks production data",
      ],
      majorityOpinion:
        "Approve the project, but require dual-run reconciliation, keep a rollback surface, and veto a one-shot full cutover.",
      acceptedItems: [
        "Approve this quarter",
        "Dual-run reconciliation for at least two weeks",
        "Keep the old clearing job as rollback",
      ],
      vetoItems: ["Full cutover this week", "Cancel end-of-day reconciliation"],
    },
  };
}

export function buildDemoTenthMan(
  fault: DemoFault,
  locale: Locale | string = "en",
): TenthManReport | null {
  if (normalizeLocale(locale) === "zh-CN") {
    return buildDemoTenthManZh(fault);
  }
  if (fault === "tenth_man") return null;
  return {
    challengesToConsensus: [
      {
        id: "TM-C1",
        target: "Two weeks of dual-run is enough before cutover",
        argument:
          "A two-week window may miss month-end interest posting and promotion peaks, so the agreed “two weeks” may systematically understate tail risk.",
        severity: "fatal",
      },
      {
        id: "TM-C2",
        target: "No need to upsize the core ledger store",
        argument:
          "Event replay amplifies read-repair traffic, and the majority did not size the ledger under a replay storm.",
        severity: "major",
      },
    ],
    challengesToVetoes: [
      {
        id: "TM-V1",
        vetoItem: "Full cutover this week",
        missedCompromise:
          "Low-risk internal adjustment accounts could shadow-cut over without killing the entire full-cutover veto, exposing idempotency defects earlier.",
      },
    ],
    overallDissent:
      "The majority direction is broadly sound, but the transition window and capacity math are too tight; the veto list also hides a recoverable compromise.",
  };
}

export function buildDemoCouncilResponses(locale: Locale | string = "en"): CouncilResponse[] {
  if (normalizeLocale(locale) === "zh-CN") return buildDemoCouncilResponsesZh();
  return [
    {
      challengeId: "TM-C1",
      decision: "adopt",
      reason: "Adopted. Extend dual-run to cover a full month-end and add a promotion drill.",
    },
    {
      challengeId: "TM-C2",
      decision: "adopt",
      reason: "Adopted. Add replay-storm capacity acceptance; no cutover until it passes.",
    },
    {
      challengeId: "TM-V1",
      decision: "adopt",
      reason: "Partial veto recovery: allow shadow cutover on internal adjustment accounts, still forbid customer-facing full cutover.",
    },
  ];
}

export function buildDemoResolution(
  fault: DemoFault,
  locale: Locale | string = "en",
): Resolution {
  if (normalizeLocale(locale) === "zh-CN") {
    return buildDemoResolutionZh(fault);
  }
  if (fault === "resolution") {
    return {
      conclusion: "Approve the rewrite.",
      doList: ["Start the rewrite"],
      dontList: [],
      unverifiedBoundaries: [],
      acceptanceCriteria: [],
      assignees: [],
      quantitativeNotes: "No accounting yet.",
    };
  }
  return {
    conclusion:
      "Approve the event-driven rewrite this quarter: dual-run first, then cut over; allow shadow cutover on internal adjustment accounts; forbid customer-facing full cutover.",
    doList: [
      "Build the settlement event bus and idempotent consumers",
      "Dual-run reconciliation across a full month-end and complete a promotion drill",
      "Shadow-cut over internal adjustment accounts",
    ],
    dontList: [
      "No customer-facing full cutover",
      "Do not cancel end-of-day reconciliation",
      "No cross-border or historical migration this quarter",
    ],
    unverifiedBoundaries: [
      "Whether cross-border clearing reuse the same event bus is unverified",
      "Ledger lock contention on peak promotion days lacks production data",
    ],
    acceptanceCriteria: [
      {
        id: "A1",
        metric: "End-of-day reconciliation variance",
        threshold: "≤ 0.02% across a full month-end",
      },
      {
        id: "A2",
        metric: "Clearing P99 latency",
        threshold: "Peak ≤ 3 seconds",
      },
      {
        id: "A3",
        metric: "Audit reconstruction success",
        threshold: "100 of 100 sampled cash paths reconstruct",
      },
      {
        id: "A4",
        metric: "Replay-storm capacity",
        threshold: "Ledger CPU < 70% and no lock-wait timeout under 3x replay",
      },
    ],
    assignees: [
      { owner: "Settlement engineering lead", task: "Deliver dual-run reconciliation and rollback" },
      { owner: "Ledger platform lead", task: "Complete replay-storm capacity verification" },
      { owner: "Compliance audit", task: "Sample cash-path reconstruction" },
    ],
    quantitativeNotes:
      "Demo accounting: two weeks of dual-run is about 6 person-weeks. Skipping dual-run makes one reconciliation incident an order of magnitude costlier than the transition. A month-end window raises tail-sample coverage from about 60% to 95%.",
  };
}

export function buildDemoDelivery(
  issueId: string,
  locale: Locale | string = "en",
): DeliveryEvidence {
  if (normalizeLocale(locale) === "zh-CN") return buildDemoDeliveryZh(issueId);
  return {
    summary: "Dual-run reconciliation, shadow cutover, and audit sampling were delivered against the resolution.",
    evidencePaths: [
      `data/issues/${issueId}/evidence/recon-month-end.md`,
      `data/issues/${issueId}/evidence/latency-p99.json`,
      `data/issues/${issueId}/evidence/audit-replay.md`,
    ],
    deliveredAt: new Date().toISOString(),
  };
}

export function buildDemoInquiry(
  issueId: string,
  fault: DemoFault,
  locale: Locale | string = "en",
): InquiryReport {
  if (normalizeLocale(locale) === "zh-CN") {
    return buildDemoInquiryZh(issueId, fault);
  }
  if (fault === "inquiry") {
    return {
      evidencePaths: [],
      criteriaChecks: [],
      tenthManRiskChecks: [],
      verdict: "fail",
      notes: "No real evidence path was submitted.",
    };
  }
  return {
    evidencePaths: [
      `data/issues/${issueId}/evidence/recon-month-end.md`,
      `data/issues/${issueId}/evidence/latency-p99.json`,
      `data/issues/${issueId}/evidence/audit-replay.md`,
    ],
    criteriaChecks: [
      {
        id: "A1",
        target: "End-of-day reconciliation variance",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/recon-month-end.md`,
        notes: "Full month-end variance was 0.011%.",
      },
      {
        id: "A2",
        target: "Clearing P99 latency",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/latency-p99.json`,
        notes: "Peak P99 was 2.4 seconds.",
      },
      {
        id: "A3",
        target: "Audit reconstruction success",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/audit-replay.md`,
        notes: "All 100 sampled payments reconstructed.",
      },
      {
        id: "A4",
        target: "Replay-storm capacity",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/latency-p99.json`,
        notes: "Ledger CPU was 61% under 3x replay.",
      },
    ],
    tenthManRiskChecks: [
      {
        challengeId: "TM-C1",
        response: "Full month-end and promotion drill completed; tail-window risk closed.",
        stillPresent: false,
      },
      {
        challengeId: "TM-C2",
        response: "Replay-storm capacity passed; no ledger upsize required.",
        stillPresent: false,
      },
      {
        challengeId: "TM-V1",
        response: "Internal adjustment shadow cutover completed; no customer-facing full cutover.",
        stillPresent: false,
      },
    ],
    verdict: "pass",
    notes: "Resolution scope, acceptance evidence, and Tenth Man risks are closed. Recommend closure.",
  };
}

export function generateDemoRoleOutput(
  role: RoleId,
  rawDemand: string,
  issueId: string,
  fault: DemoFault = "none",
  locale: Locale | string = "en",
): DemoGeneration {
  if (normalizeLocale(locale) === "zh-CN") {
    return attachDemoGrounds(generateDemoRoleOutputZh(role, rawDemand, issueId, fault), locale);
  }
  if (role === "proposal") {
    return attachDemoGrounds(
      {
        artifacts: { issue_card: buildDemoIssueCard(rawDemand, fault, locale) },
        usage: usage(820, 640),
        model: DEMO_MODEL,
      },
      locale,
    );
  }
  if (role === "research") {
    const { draft, report } = buildDemoResearch(fault, locale);
    return attachDemoGrounds(
      {
        artifacts: { research_draft: draft, majority_report: report },
        usage: usage(1460, 1180),
        model: DEMO_MODEL,
      },
      locale,
    );
  }
  if (role === "tenth_man") {
    return attachDemoGrounds(
      {
        artifacts: { tenth_man_report: buildDemoTenthMan(fault, locale) },
        usage: usage(980, 760),
        model: DEMO_MODEL,
      },
      locale,
    );
  }
  if (role === "prototype") {
    return attachDemoGrounds(
      {
        artifacts: { resolution: buildDemoResolution(fault, locale) },
        usage: usage(1320, 1100),
        model: DEMO_MODEL,
      },
      locale,
    );
  }
  return attachDemoGrounds(
    {
      artifacts: { inquiry_report: buildDemoInquiry(issueId, fault, locale) },
      usage: usage(1100, 840),
      model: DEMO_MODEL,
    },
    locale,
  );
}

function demoGrounds(locale: Locale | string): import("./types").Ground[] {
  const zh = normalizeLocale(locale) === "zh-CN";
  return [
    {
      id: "G-CHARTER",
      kind: "library",
      workId: "lib-t0-charter",
      revisionId: "lib-t0-charter-r0001",
      note: zh
        ? "T0 宪章第一条要求决议与基线事实可追溯，不得静默改写。"
        : "T0 Charter Article I requires ratified resolutions and baseline facts to stay traceable.",
    },
    {
      id: "G-L1",
      kind: "source",
      url: "https://example.org/economics/audit-trail",
      sourceLevel: "L1",
      note: zh
        ? "L1 出处支持结算正确性优先于一次性切流。"
        : "The L1 source supports settlement correctness over a one-shot cutover.",
    },
  ];
}

function attachDemoGrounds(
  result: DemoGeneration,
  locale: Locale | string,
): DemoGeneration {
  const grounds = demoGrounds(locale);
  for (const key of [
    "issue_card",
    "majority_report",
    "tenth_man_report",
    "resolution",
    "inquiry_report",
  ]) {
    const payload = result.artifacts[key];
    if (payload && typeof payload === "object") {
      (payload as { grounds?: unknown }).grounds = grounds;
    }
  }
  const resolution = result.artifacts.resolution as { citedLibraryIds?: string[] } | undefined;
  if (resolution) {
    resolution.citedLibraryIds = ["lib-t0-charter"];
  }
  return result;
}
