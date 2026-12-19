import { CouncilOrchestrator, newIssueRecord, seedLibraryEntries } from "@tts/core";
import { mkdirSync } from "node:fs";
import { openDatabase } from "./db";
import { persistIssueFiles, persistLibraryFiles, writeDemoEvidence } from "./export-files";
import { DATA_DIR, DB_PATH } from "./paths";
import { SqliteCouncilStore } from "./sqlite-store";

const DEMO_ISSUES = {
  settlement: {
    id: "demo-settlement",
    title: "Should the core settlement path move to an event-driven architecture?",
    rawDemand:
      "Settlement peak pressure is rising. Engineering proposes moving the core settlement path to an event-driven architecture this quarter. The council should decide whether to approve, how to transition, and what is explicitly out of scope.",
  },
  blocked: {
    id: "demo-blocked",
    title: "Emergency launch of an unreviewed payment rail",
    rawDemand:
      "Business asks to launch an unreviewed payment rail this week and complete the paperwork later.",
    demoFault: "initiation",
  },
  library: {
    id: "demo-library-hit",
    title: "Library-first review before the settlement rewrite",
    rawDemand:
      "Ask research to search the library first for settlement, clearing, reconciliation, and payment-compliance entries before adding external evidence.",
  },
} as const;

export async function seedIfEmpty(store: SqliteCouncilStore) {
  mkdirSync(DATA_DIR, { recursive: true });
  await store.seedLibraryIfEmpty("en");
  for (const entry of await store.listLibrary()) {
    if (
      entry.id !== "lib-t0-charter" &&
      /[\u4e00-\u9fff]/.test(`${entry.title}${entry.summary}${entry.body}`)
    ) {
      await store.deleteLibraryEntry(entry.id);
    }
  }
  await store.refreshCanonicalLibrary("en");
  await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());

  const orchestrator = new CouncilOrchestrator({
    store,
    persistFiles: persistIssueFiles,
    persistLibrary: persistLibraryFiles,
  });

  const existing = await store.listIssues();
  if (existing.length === 0) {
    const pass = newIssueRecord({ ...DEMO_ISSUES.settlement, locale: "en" });
    const blocked = newIssueRecord({ ...DEMO_ISSUES.blocked, locale: "en" });
    await store.saveIssue(pass);
    await store.saveIssue(blocked);
    writeDemoEvidence(pass.id);
    await orchestrator.autoRun(pass.id);
    await orchestrator.autoRun(blocked.id);
  } else {
    for (const demo of Object.values(DEMO_ISSUES)) {
      const current = await store.getIssue(demo.id);
      if (!current) continue;
      await store.saveIssue({
        ...current,
        title: demo.title,
        rawDemand: demo.rawDemand,
        locale: "en",
        updatedAt: new Date().toISOString(),
      });
    }
  }

  const libraryDemo = await store.getIssue("demo-library-hit");
  const artifacts = libraryDemo ? await store.getArtifacts("demo-library-hit") : [];
  const report = artifacts.find((item) => item.kind === "majority_report")?.payload as
    | { summary?: string; libraryHits?: unknown[] }
    | undefined;
  const needsEnglishResearch =
    !libraryDemo ||
    !report?.libraryHits?.length ||
    Boolean(report.summary && /[\u4e00-\u9fff]/.test(report.summary)) ||
    Boolean(
      (report.libraryHits as Array<{ title?: string }> | undefined)?.some((item) =>
        /[\u4e00-\u9fff]/.test(item.title ?? ""),
      ),
    );

  if (needsEnglishResearch) {
    const issue = newIssueRecord({ ...DEMO_ISSUES.library, locale: "en" });
    await store.saveIssue(issue);
    await orchestrator.runNode(issue.id, "proposal");
    await orchestrator.runNode(issue.id, "research");
  }

  // Keep canonical English seed entries after research ingest.
  for (const entry of seedLibraryEntries(undefined, "en")) {
    const current = await store.getLibraryEntry(entry.id);
    if (current) {
      await store.saveLibraryEntry({ ...entry, createdAt: current.createdAt });
    }
  }

  await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
  return store.listIssues();
}

if (import.meta.main) {
  const { db, sqlite } = openDatabase(DB_PATH);
  const store = new SqliteCouncilStore(db, sqlite);
  const issues = await seedIfEmpty(store);
  console.log(`Prepared ${issues.length} sample issues`);
}
