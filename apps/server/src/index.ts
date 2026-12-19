import {
  CouncilOrchestrator,
  newIssueRecord,
  summarizeLedger,
  type CouncilResponse,
  type DeliveryEvidence,
  type LibraryEntry,
  type NobelCategory,
  type ProviderSettings,
  type RoleAcl,
  type RoleId,
  type RoleModelConfig,
} from "@tts/core";
import { NOBEL_CATEGORIES } from "@tts/core";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { openDatabase } from "./db";
import { persistIssueFiles, persistLibraryFiles, writeDemoEvidence } from "./export-files";
import { startLibraryWatcher, syncAllMarkdown } from "./markdown-sync";
import { DB_PATH, WEB_DIST } from "./paths";
import { seedIfEmpty } from "./seed";
import { SqliteCouncilStore } from "./sqlite-store";

const { db, sqlite } = openDatabase(DB_PATH);
const store = new SqliteCouncilStore(db, sqlite);

type Listener = (payload: string) => void;
const listeners = new Map<string, Set<Listener>>();

function publish(issueId: string, event: unknown) {
  const payload = JSON.stringify(event);
  for (const listener of listeners.get(issueId) ?? []) listener(payload);
  for (const listener of listeners.get("*") ?? []) listener(payload);
}

const orchestrator = new CouncilOrchestrator({
  store,
  persistFiles: persistIssueFiles,
  persistLibrary: async () => {
    await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
  },
  onEvent: (event) => publish(event.issueId, event),
});

await seedIfEmpty(store);
await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
startLibraryWatcher(store, orchestrator, async (catalog) => {
  await persistLibraryFiles(await store.listLibrary(), catalog);
});

const app = new Hono();
app.use("*", cors());

app.get("/api/health", (c) => c.json({ ok: true, name: "TheTwelveSpies" }));

app.get("/api/issues", async (c) => {
  const issues = await store.listIssues();
  const ledger = await store.listLedger();
  return c.json({
    issues,
    ledger: summarizeLedger(ledger.map((item) => item.usage)),
  });
});

app.post("/api/issues", async (c) => {
  const body = await c.req.json<{
    title: string;
    rawDemand: string;
    demoFault?: string;
    locale?: string;
  }>();
  const settings = await store.getProviderSettings();
  const issue = newIssueRecord({
    id: crypto.randomUUID(),
    title: body.title,
    rawDemand: body.rawDemand,
    demoFault: body.demoFault ?? "none",
    locale: body.locale ?? settings.locale ?? "en",
  });
  await store.saveIssue(issue);
  await store.saveArtifact({
    issueId: issue.id,
    kind: "raw_demand",
    payload: issue.rawDemand,
    markdown: issue.rawDemand,
    updatedAt: new Date().toISOString(),
  });
  return c.json({ issue });
});

app.get("/api/issues/:id", async (c) => {
  const id = c.req.param("id");
  const issue = await store.getIssue(id);
  if (!issue) return c.json({ error: "Issue not found" }, 404);
  const artifacts = await store.getArtifacts(id);
  const gates = await store.listGateLogs(id);
  const ledger = await store.listLedger(id);
  const models = await store.getRoleModels();
  const acls = await store.getRoleAcls();
  return c.json({
    issue,
    artifacts,
    gates,
    ledger,
    ledgerSummary: summarizeLedger(ledger.map((item) => item.usage)),
    models,
    acls,
  });
});

app.post("/api/issues/:id/run", async (c) => {
  try {
    const issue = await orchestrator.runNode(c.req.param("id"));
    return c.json({ issue });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
});

app.post("/api/issues/:id/auto-run", async (c) => {
  try {
    const id = c.req.param("id");
    writeDemoEvidence(id);
    const issue = await orchestrator.autoRun(id);
    return c.json({ issue });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
});

app.post("/api/issues/:id/nodes/:node/run", async (c) => {
  try {
    const issue = await orchestrator.runNode(
      c.req.param("id"),
      c.req.param("node") as RoleId,
    );
    return c.json({ issue });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
});

app.post("/api/issues/:id/nodes/:node/reject", async (c) => {
  try {
    const issue = await orchestrator.rejectNode(
      c.req.param("id"),
      c.req.param("node") as RoleId,
    );
    return c.json({ issue });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
});

app.post("/api/issues/:id/council-responses", async (c) => {
  try {
    const body = await c.req.json<{ responses: CouncilResponse[] }>();
    const issue = await orchestrator.submitCouncilResponses(
      c.req.param("id"),
      body.responses,
    );
    return c.json({ issue });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
});

app.post("/api/issues/:id/delivery", async (c) => {
  try {
    const body = await c.req.json<DeliveryEvidence>();
    const issue = await orchestrator.submitDelivery(c.req.param("id"), body);
    return c.json({ issue });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
});

app.get("/api/issues/:id/events", (c) => {
  const issueId = c.req.param("id");
  return streamSSE(c, async (stream) => {
    const listener: Listener = (payload) => {
      void stream.writeSSE({ data: payload, event: "council" });
    };
    const set = listeners.get(issueId) ?? new Set<Listener>();
    set.add(listener);
    listeners.set(issueId, set);
    await stream.writeSSE({
      data: JSON.stringify({ type: "hello", issueId }),
      event: "council",
    });
    stream.onAbort(() => {
      set.delete(listener);
    });
    while (!stream.aborted) {
      await stream.sleep(15000);
      await stream.writeSSE({ data: "ping", event: "ping" });
    }
  });
});

app.get("/api/config", async (c) => {
  const settings = await store.getProviderSettings();
  return c.json({
    models: await store.getRoleModels(),
    acls: await store.getRoleAcls(),
    settings: maskSettings(settings),
  });
});

app.put("/api/config", async (c) => {
  const body = await c.req.json<{
    models?: RoleModelConfig[];
    acls?: RoleAcl[];
    settings?: ProviderSettings;
  }>();
  if (body.models) await store.saveRoleModels(body.models);
  if (body.acls) await store.saveRoleAcls(body.acls);
  if (body.settings) {
    const current = await store.getProviderSettings();
    await store.saveProviderSettings(mergeSecrets(current, body.settings));
  }
  return c.json({ ok: true });
});

app.get("/api/library", async (c) => {
  const category = c.req.query("category") as NobelCategory | undefined;
  const q = c.req.query("q") ?? undefined;
  const entries = await store.listLibrary({
    category: category && NOBEL_CATEGORIES.includes(category) ? category : undefined,
    q,
  });
  const counts = Object.fromEntries(
    NOBEL_CATEGORIES.map((item) => [item, 0]),
  ) as Record<NobelCategory, number>;
  for (const entry of await store.listLibrary()) {
    counts[entry.category] += 1;
  }
  return c.json({ entries, counts, categories: NOBEL_CATEGORIES });
});

app.get("/api/library/conflicts", async (c) => {
  const catalog = await store.getLibraryCatalog();
  return c.json({ conflicts: catalog.conflicts });
});

app.post("/api/library/conflicts/:id/suggest", async (c) => {
  const catalog = await store.getLibraryCatalog();
  const body = await c.req.json<{ suggestion: string }>();
  const conflict = catalog.suggestConflict(c.req.param("id"), body.suggestion);
  await store.saveLibraryCatalog(catalog);
  return c.json({ conflict });
});

app.post("/api/library/conflicts/:id/resolve", async (c) => {
  const catalog = await store.getLibraryCatalog();
  const body = await c.req.json<{
    resolution: string;
    resolvedBy?: string;
    reason: string;
    acceptProposal?: boolean;
  }>();
  const conflict = catalog.resolveConflict(c.req.param("id"), {
    resolution: body.resolution,
    resolvedBy: body.resolvedBy ?? "human",
    reason: body.reason,
    acceptProposal: body.acceptProposal,
  });
  await store.saveLibraryCatalog(catalog);
  await persistLibraryFiles(await store.listLibrary(), catalog);
  return c.json({ conflict });
});

app.get("/api/library/ledger", async (c) => {
  const catalog = await store.getLibraryCatalog();
  return c.json({ ledger: catalog.ledger, taskChanges: catalog.taskChanges });
});

app.post("/api/library/sync-markdown", async (c) => {
  const results = await syncAllMarkdown(store, orchestrator);
  await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
  return c.json({ results });
});

app.get("/api/library/:id/history", async (c) => {
  const catalog = await store.getLibraryCatalog();
  const work = catalog.works.get(c.req.param("id"));
  if (!work) return c.json({ error: "Library entry not found" }, 404);
  return c.json({
    work,
    revisions: catalog.history(work.workId),
    conflicts: catalog.conflicts.filter(
      (item) => item.workA === work.workId || item.workB === work.workId,
    ),
  });
});

app.get("/api/issues/:id/library-manifest", async (c) => {
  const catalog = await store.getLibraryCatalog();
  return c.json({ changes: catalog.taskManifest(c.req.param("id")) });
});

app.get("/api/library/:id", async (c) => {
  const entry = await store.getLibraryEntry(c.req.param("id"));
  if (!entry) return c.json({ error: "Library entry not found" }, 404);
  return c.json({ entry });
});

app.post("/api/library", async (c) => {
  const body = await c.req.json<Partial<LibraryEntry>>();
  if (!body.title || !body.category || !NOBEL_CATEGORIES.includes(body.category)) {
    return c.json({ error: "Title and Nobel category are required" }, 400);
  }
  const now = new Date().toISOString();
  const entry: LibraryEntry = {
    id: body.id || crypto.randomUUID(),
    title: body.title,
    category: body.category,
    tags: body.tags ?? [body.category],
    summary: body.summary ?? "",
    body: body.body ?? "",
    sourceLevel: body.sourceLevel ?? "L3",
    sourceUrl: body.sourceUrl,
    verificationStatus: body.verificationStatus ?? "pending",
    sourceIssueId: body.sourceIssueId,
    sourceNode: body.sourceNode ?? "manual",
    createdAt: now,
    updatedAt: now,
    authorityTier: body.authorityTier,
    scope: body.scope,
    speciality: body.speciality,
    issuer: body.issuer,
    claimKey: body.claimKey,
  };
  await store.saveLibraryEntry(entry);
  await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
  return c.json({ entry });
});

app.put("/api/library/:id", async (c) => {
  const current = await store.getLibraryEntry(c.req.param("id"));
  if (!current) return c.json({ error: "Library entry not found" }, 404);
  const body = await c.req.json<Partial<LibraryEntry>>();
  const entry: LibraryEntry = {
    ...current,
    ...body,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  };
  await store.saveLibraryEntry(entry);
  await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
  return c.json({ entry });
});

app.delete("/api/library/:id", async (c) => {
  await store.deleteLibraryEntry(c.req.param("id"));
  await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
  return c.json({ ok: true });
});

app.get("/api/issues/:id/library-activity", async (c) => {
  const artifacts = await store.getArtifacts(c.req.param("id"));
  const report = artifacts.find((item) => item.kind === "majority_report")?.payload as
    | { libraryHits?: unknown; librarySaved?: unknown }
    | undefined;
  return c.json({
    libraryHits: report?.libraryHits ?? [],
    librarySaved: report?.librarySaved ?? [],
  });
});

app.get("/api/ledger", async (c) => {
  const ledger = await store.listLedger();
  return c.json({
    entries: ledger,
    summary: summarizeLedger(ledger.map((item) => item.usage)),
  });
});

app.get("/*", (c) => {
  const url = new URL(c.req.url);
  const filePath = url.pathname === "/" ? "/index.html" : url.pathname;
  const abs = join(WEB_DIST, filePath);
  if (existsSync(abs) && !abs.endsWith("/")) {
    const ext = abs.split(".").pop();
    const types: Record<string, string> = {
      html: "text/html; charset=utf-8",
      js: "text/javascript; charset=utf-8",
      css: "text/css; charset=utf-8",
      svg: "image/svg+xml",
      json: "application/json",
    };
    return new Response(readFileSync(abs), {
      headers: { "Content-Type": types[ext ?? ""] ?? "application/octet-stream" },
    });
  }
  if (existsSync(join(WEB_DIST, "index.html"))) {
    return new Response(readFileSync(join(WEB_DIST, "index.html")), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
  return c.text("Frontend is not built yet. In development, run bun run dev:web", 404);
});

function maskSettings(settings: ProviderSettings) {
  const mask = (value?: string) => (value ? "********" : "");
  return {
    ...settings,
    openaiApiKey: mask(settings.openaiApiKey),
    anthropicApiKey: mask(settings.anthropicApiKey),
    googleApiKey: mask(settings.googleApiKey),
    openrouterApiKey: mask(settings.openrouterApiKey),
    litellmApiKey: mask(settings.litellmApiKey),
    compatibleApiKey: mask(settings.compatibleApiKey),
  };
}

function mergeSecrets(current: ProviderSettings, next: ProviderSettings): ProviderSettings {
  const keep = (incoming: string | undefined, previous: string | undefined) =>
    !incoming || incoming === "********" ? previous : incoming;
  return {
    ...current,
    ...next,
    openaiApiKey: keep(next.openaiApiKey, current.openaiApiKey),
    anthropicApiKey: keep(next.anthropicApiKey, current.anthropicApiKey),
    googleApiKey: keep(next.googleApiKey, current.googleApiKey),
    openrouterApiKey: keep(next.openrouterApiKey, current.openrouterApiKey),
    litellmApiKey: keep(next.litellmApiKey, current.litellmApiKey),
    compatibleApiKey: keep(next.compatibleApiKey, current.compatibleApiKey),
  };
}

const port = Number(process.env.PORT ?? 8787);
console.log(`TheTwelveSpies council server started at http://127.0.0.1:${port}`);

export default {
  port,
  fetch: app.fetch,
  hostname: "0.0.0.0",
  idleTimeout: 120,
};
