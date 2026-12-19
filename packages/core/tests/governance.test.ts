import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateResolutionGate } from "../src/gates";
import { LibraryCatalog, parseLibraryMarkdown, renderWorkMarkdown } from "../src/library-governance";
import { MemoryCouncilStore, newIssueRecord } from "../src/memory-store";
import { CouncilOrchestrator } from "../src/orchestrator";
import { buildDemoResolution } from "../src/demo-provider";

describe("Library governance", () => {
  test("human edits create immutable revisions and retract never deletes history", () => {
    const catalog = new LibraryCatalog();
    const created = catalog.write({
      workId: "work-1",
      title: "Audit trail rule",
      category: "economics",
      summary: "Paths must be reconstructable",
      body: "v1",
      actorType: "human",
      actorId: "editor",
      reason: "manual create",
    });
    const revised = catalog.write({
      workId: "work-1",
      title: "Audit trail rule",
      category: "economics",
      summary: "Paths must be reconstructable",
      body: "v2",
      actorType: "human",
      actorId: "editor",
      reason: "manual edit",
    });
    expect(catalog.history("work-1")).toHaveLength(2);
    expect(created.revision.revisionId).not.toBe(revised.revision.revisionId);
    expect(catalog.history("work-1")[0]?.body).toBe("v1");
    catalog.retract("work-1", { actorType: "human", actorId: "editor", reason: "retract" });
    expect(catalog.works.get("work-1")?.status).toBe("retracted");
    expect(catalog.history("work-1")).toHaveLength(2);
    expect(catalog.ledger.some((item) => item.action === "retract")).toBe(true);
  });

  test("agent write-back cannot overwrite a human revision and opens a proposal", () => {
    const catalog = new LibraryCatalog();
    catalog.write({
      workId: "human-work",
      title: "Dual-run required",
      category: "economics",
      summary: "Human text",
      body: "Human body",
      actorType: "human",
      actorId: "editor",
      reason: "manual",
    });
    const result = catalog.write({
      workId: "human-work",
      title: "Dual-run required",
      category: "economics",
      summary: "Agent text",
      body: "Agent body",
      actorType: "agent",
      actorId: "research",
      issueId: "issue-1",
      nodeId: "research",
      reason: "research write-back",
    });
    expect(result.proposed).toBe(true);
    expect(catalog.currentRevision("human-work")?.body).toBe("Human body");
    expect(catalog.history("human-work").some((item) => item.revisionState === "proposed")).toBe(true);
    expect(catalog.conflicts.some((item) => item.conflictType === "human_vs_agent" && item.status === "open")).toBe(true);
    expect(catalog.taskManifest("issue-1").some((item) => item.changeKind === "proposed")).toBe(true);
  });

  test("conflict types set red and yellow flags", () => {
    const catalog = new LibraryCatalog();
    catalog.write({
      workId: "t1",
      title: "Statute claim",
      category: "peace",
      summary: "A",
      body: "Statute says yes",
      authorityTier: 1,
      claimKey: "payment-review",
      issuer: "legislature",
      scope: "payments",
      actorType: "human",
      actorId: "editor",
      reason: "seed",
    });
    catalog.write({
      workId: "t3",
      title: "Empirical claim",
      category: "peace",
      summary: "B",
      body: "Study says no",
      authorityTier: 3,
      claimKey: "payment-review",
      issuer: "lab",
      scope: "payments",
      actorType: "agent",
      actorId: "research",
      reason: "seed",
    });
    expect(catalog.works.get("t3")?.flag).toBe("negative");
    expect(catalog.conflicts.some((item) => item.conflictType === "hierarchy")).toBe(true);

    catalog.write({
      workId: "peer-a",
      title: "Peer A",
      category: "economics",
      summary: "A",
      body: "Source A",
      authorityTier: 3,
      claimKey: "cutover-risk",
      issuer: "source-a",
      actorType: "agent",
      actorId: "research",
      reason: "seed",
    });
    catalog.write({
      workId: "peer-b",
      title: "Peer B",
      category: "economics",
      summary: "B",
      body: "Source B",
      authorityTier: 3,
      claimKey: "cutover-risk",
      issuer: "source-b",
      actorType: "agent",
      actorId: "research",
      reason: "seed",
    });
    expect(catalog.works.get("peer-a")?.flag).toBe("disputed");
    expect(catalog.works.get("peer-b")?.flag).toBe("disputed");
    expect(catalog.conflicts.some((item) => item.conflictType === "peer_sources")).toBe(true);

    catalog.addRelation({
      fromWorkId: "peer-a",
      toWorkId: "t3",
      relation: "depends_on",
      at: new Date().toISOString(),
    });
    expect(["disputed", "risk"]).toContain(catalog.works.get("peer-a")?.flag);
  });

  test("resolution gate blocks red and unresolved yellow citations", async () => {
    const store = new MemoryCouncilStore();
    const catalog = await store.getLibraryCatalog();
    catalog.write({
      workId: "red-work",
      title: "Obsolete clearing rule",
      category: "economics",
      summary: "old",
      body: "old",
      actorType: "human",
      actorId: "editor",
      reason: "seed",
    });
    catalog.retract("red-work", { actorType: "human", actorId: "editor", reason: "obsolete" });
    catalog.write({
      workId: "yellow-a",
      title: "Disputed claim A",
      category: "economics",
      summary: "A",
      body: "A",
      claimKey: "dispute-1",
      authorityTier: 3,
      issuer: "a",
      actorType: "agent",
      actorId: "research",
      reason: "seed",
    });
    catalog.write({
      workId: "yellow-b",
      title: "Disputed claim B",
      category: "economics",
      summary: "B",
      body: "B",
      claimKey: "dispute-1",
      authorityTier: 3,
      issuer: "b",
      actorType: "agent",
      actorId: "research",
      reason: "seed",
    });
    await store.saveLibraryCatalog(catalog);
    const library = await store.listLibrary();
    const red = evaluateResolutionGate(
      { ...buildDemoResolution("none"), citedLibraryIds: ["red-work"], conclusion: "Use red-work" },
      "en",
      await store.getLibraryCatalog().then((item) => item.listCurrent({ includeRetracted: true })),
    );
    expect(red.verdict).toBe("fail");
    expect(red.reasons.join(" ")).toContain("red-flagged");
    const yellow = evaluateResolutionGate(
      { ...buildDemoResolution("none"), citedLibraryIds: ["yellow-a"] },
      "en",
      library,
    );
    expect(yellow.verdict).toBe("fail");
    expect(yellow.reasons.join(" ")).toContain("yellow-flag");
  });

  test("markdown sync creates a human revision and trigger switch controls workflow", async () => {
    const store = new MemoryCouncilStore();
    const catalog = await store.getLibraryCatalog();
    const created = catalog.write({
      workId: "md-work",
      title: "Markdown source",
      category: "economics",
      summary: "Original summary",
      body: "Original body",
      actorType: "human",
      actorId: "editor",
      reason: "manual",
    });
    await store.saveLibraryCatalog(catalog);

    const dir = mkdtempSync(join(tmpdir(), "tts-md-"));
    const file = join(dir, "current.md");
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, renderWorkMarkdown(created.work, created.revision).replace("Original body", "Edited body"));
    const parsed = parseLibraryMarkdown(readFileSync(file, "utf8"));
    const nextCatalog = await store.getLibraryCatalog();
    const synced = nextCatalog.write({
      workId: "md-work",
      title: parsed.title,
      category: "economics",
      summary: parsed.summary,
      body: parsed.body,
      actorType: "human",
      actorId: "markdown_sync",
      reason: "markdown_sync",
    });
    await store.saveLibraryCatalog(nextCatalog);
    expect(synced.revision.reason).toBe("markdown_sync");
    expect(synced.revision.actorType).toBe("human");
    expect(nextCatalog.history("md-work")).toHaveLength(2);
    expect(nextCatalog.currentRevision("md-work")?.body).toContain("Edited body");

    const settingsOff = await store.getProviderSettings();
    expect(settingsOff.autoTriggerCouncilOnMarkdownEdit ?? false).toBe(false);
    const issuesBefore = await store.listIssues();
    expect(issuesBefore).toHaveLength(0);

    await store.saveProviderSettings({
      ...settingsOff,
      autoTriggerCouncilOnMarkdownEdit: true,
    });
    const issue = newIssueRecord({
      id: "md-trigger",
      title: "Markdown edit review: Markdown source",
      rawDemand: `Triggered by markdown edit of md-work revision ${synced.revision.revisionId}`,
    });
    await store.saveIssue(issue);
    const closed = await new CouncilOrchestrator({ store }).autoRun(issue.id);
    expect(closed.status).toBe("closed");
    expect((await store.getProviderSettings()).autoTriggerCouncilOnMarkdownEdit).toBe(true);
  });
});
