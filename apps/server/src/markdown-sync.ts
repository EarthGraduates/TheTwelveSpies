import {
  newIssueRecord,
  parseLibraryMarkdown,
  type LibraryCatalog,
} from "@tts/core";
import { existsSync, readdirSync, readFileSync, statSync, watch } from "node:fs";
import { join } from "node:path";
import { DATA_DIR } from "./paths";
import type { SqliteCouncilStore } from "./sqlite-store";
import type { CouncilOrchestrator } from "@tts/core";

export interface MarkdownSyncResult {
  workId: string;
  revisionId: string;
  triggeredIssueId?: string;
}

export async function syncMarkdownWork(
  store: SqliteCouncilStore,
  workId: string,
  orchestrator?: CouncilOrchestrator,
): Promise<MarkdownSyncResult | null> {
  const catalog = await store.getLibraryCatalog();
  const work = catalog.works.get(workId);
  if (!work) return null;
  const file = join(DATA_DIR, "library", work.category, workId, "current.md");
  if (!existsSync(file)) return null;
  const parsed = parseLibraryMarkdown(readFileSync(file, "utf8"));
  const current = catalog.currentRevision(workId);
  if (
    current &&
    current.title === parsed.title &&
    current.summary === parsed.summary &&
    current.body === parsed.body
  ) {
    return null;
  }
  const result = catalog.write({
    workId,
    title: parsed.title,
    category: work.category,
    tags: work.tags,
    summary: parsed.summary,
    body: parsed.body,
    sourceLevel: work.sourceLevel,
    sourceUrl: work.sourceUrl,
    authorityTier: work.authorityTier,
    scope: work.scope,
    speciality: work.speciality,
    issuer: work.issuer,
    claimKey: work.claimKey,
    actorType: "human",
    actorId: "markdown_sync",
    reason: "markdown_sync",
  });
  await store.saveLibraryCatalog(catalog);

  const settings = await store.getProviderSettings();
  let triggeredIssueId: string | undefined;
  if (settings.autoTriggerCouncilOnMarkdownEdit && orchestrator) {
    const issue = newIssueRecord({
      id: crypto.randomUUID(),
      title: `Markdown edit review: ${parsed.title}`,
      rawDemand: `Auto-triggered by Markdown edit of work ${workId} revision ${result.revision.revisionId}.`,
      locale: settings.locale ?? "en",
    });
    await store.saveIssue(issue);
    await orchestrator.autoRun(issue.id);
    triggeredIssueId = issue.id;
  }
  return { workId, revisionId: result.revision.revisionId, triggeredIssueId };
}

export async function syncAllMarkdown(
  store: SqliteCouncilStore,
  orchestrator?: CouncilOrchestrator,
) {
  const catalog = await store.getLibraryCatalog();
  const results: MarkdownSyncResult[] = [];
  for (const work of catalog.works.values()) {
    const result = await syncMarkdownWork(store, work.workId, orchestrator);
    if (result) results.push(result);
  }
  return results;
}

export function startLibraryWatcher(
  store: SqliteCouncilStore,
  orchestrator: CouncilOrchestrator,
  persist: (catalog: LibraryCatalog) => Promise<void>,
) {
  const root = join(DATA_DIR, "library");
  if (!existsSync(root)) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(root, { recursive: true }, (_event, filename) => {
    if (!filename || !String(filename).endsWith("current.md")) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void (async () => {
        const results = await syncAllMarkdown(store, orchestrator);
        if (results.length) await persist(await store.getLibraryCatalog());
      })();
    }, 400);
  });
}

export function listCurrentMarkdownFiles() {
  const root = join(DATA_DIR, "library");
  if (!existsSync(root)) return [];
  const files: string[] = [];
  for (const category of readdirSync(root)) {
    const categoryDir = join(root, category);
    if (!statSync(categoryDir).isDirectory()) continue;
    for (const workId of readdirSync(categoryDir)) {
      const current = join(categoryDir, workId, "current.md");
      if (existsSync(current)) files.push(current);
    }
  }
  return files;
}
