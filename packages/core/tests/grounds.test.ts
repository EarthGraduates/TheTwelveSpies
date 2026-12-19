import { describe, expect, test } from "bun:test";
import {
  CHARTER_REVISION_ID,
  CHARTER_WORK_ID,
  charterContainsAllArticles,
} from "../src/charter";
import { evaluateGroundsGate, libraryViewFromCatalog } from "../src/grounds";
import { MemoryCouncilStore, newIssueRecord } from "../src/memory-store";
import { CouncilOrchestrator } from "../src/orchestrator";
import type { Ground } from "../src/types";

describe("T0 charter and grounds gate", () => {
  test("charter is seeded once and contains all four articles", async () => {
    const store = new MemoryCouncilStore();
    await store.seedLibraryIfEmpty();
    await store.seedLibraryIfEmpty();
    const charter = await store.getLibraryEntry(CHARTER_WORK_ID);
    expect(charter?.authorityTier).toBe(0);
    expect(charter?.scope).toBe("global");
    expect(charterContainsAllArticles(charter?.body ?? "")).toBe(true);
    const catalog = await store.getLibraryCatalog();
    expect([...catalog.works.keys()].filter((id) => id === CHARTER_WORK_ID)).toHaveLength(1);
    expect(catalog.currentRevision(CHARTER_WORK_ID)?.revisionId).toBe(CHARTER_REVISION_ID);
  });

  test("grounds gate passes valid library and source grounds", async () => {
    const store = new MemoryCouncilStore();
    await store.seedLibraryIfEmpty();
    const view = libraryViewFromCatalog(await store.getLibraryCatalog());
    const grounds: Ground[] = [
      {
        id: "G1",
        kind: "library",
        workId: CHARTER_WORK_ID,
        revisionId: CHARTER_REVISION_ID,
        note: "Article I requires traceable sources.",
      },
      {
        id: "G2",
        kind: "source",
        url: "https://example.org/economics/audit-trail",
        sourceLevel: "L1",
        note: "Official audit reconstruction requirement.",
      },
    ];
    expect(evaluateGroundsGate(grounds, view, "en", "resolution").verdict).toBe("pass");
  });

  test("grounds gate fails empty, placeholder, and missing library works", async () => {
    const store = new MemoryCouncilStore();
    await store.seedLibraryIfEmpty();
    const view = libraryViewFromCatalog(await store.getLibraryCatalog());
    expect(evaluateGroundsGate([], view).verdict).toBe("fail");
    expect(
      evaluateGroundsGate(
        [{ id: "G0", kind: "source", url: "https://example.org/x", sourceLevel: "L2", note: "TBD" }],
        view,
      ).verdict,
    ).toBe("fail");
    const missing = evaluateGroundsGate(
      [
        {
          id: "G9",
          kind: "library",
          workId: "does-not-exist",
          note: "Cites a missing work.",
        },
      ],
      view,
    );
    expect(missing.verdict).toBe("fail");
    expect(missing.reasons.join(" ")).toContain("non-existent");
  });

  test("demo workflow records structured grounds and passes the grounds gate", async () => {
    const store = new MemoryCouncilStore();
    await store.seedLibraryIfEmpty();
    const issue = newIssueRecord({
      id: "grounds-demo",
      title: "Settlement rewrite with charter grounds",
      rawDemand: "Decide whether the settlement path may move to event-driven dual-run.",
      locale: "en",
    });
    await store.saveIssue(issue);
    await store.saveArtifact({
      issueId: issue.id,
      kind: "raw_demand",
      payload: issue.rawDemand,
      updatedAt: new Date().toISOString(),
    });
    const closed = await new CouncilOrchestrator({ store }).autoRun(issue.id);
    expect(closed.status).toBe("closed");
    const artifacts = await store.getArtifacts(issue.id);
    for (const kind of [
      "issue_card",
      "majority_report",
      "tenth_man_report",
      "resolution",
      "inquiry_report",
    ]) {
      const payload = artifacts.find((item) => item.kind === kind)?.payload as { grounds?: Ground[] };
      expect(payload.grounds?.length ?? 0).toBeGreaterThan(0);
      expect(payload.grounds?.some((item) => item.workId === CHARTER_WORK_ID)).toBe(true);
    }
    const gates = await store.listGateLogs(issue.id);
    expect(gates.some((item) => item.result.gate === "grounds" && item.result.verdict === "pass")).toBe(
      true,
    );
    expect(
      gates.filter((item) => item.result.gate === "grounds" && item.result.verdict === "fail"),
    ).toHaveLength(0);
  });
});

