import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assembleContext, DEFAULT_ROLE_ACLS } from "../src/acl";
import { buildDemoIssueCard, buildDemoResearch } from "../src/demo-provider";
import {
  classifyIssue,
  ingestResearchEntries,
  libraryEntryMarkdown,
  searchLibrary,
  seedLibraryEntries,
} from "../src/library";
import { MemoryCouncilStore, newIssueRecord } from "../src/memory-store";
import { CouncilOrchestrator } from "../src/orchestrator";
import { NOBEL_CATEGORIES, type LibraryEntry, type NobelCategory } from "../src/types";

function persistLibraryTo(dir: string, entries: LibraryEntry[]) {
  for (const category of NOBEL_CATEGORIES) {
    const categoryDir = join(dir, category);
    Bun.write(join(categoryDir, ".keep"), "");
  }
  for (const entry of entries) {
    const categoryDir = join(dir, entry.category);
    Bun.write(join(categoryDir, `${entry.id}.json`), JSON.stringify(entry, null, 2));
    Bun.write(join(categoryDir, `${entry.id}.md`), libraryEntryMarkdown(entry));
  }
}

describe("诺贝尔奖资料库", () => {
  test("六大分类均可 CRUD，并可按分类落盘", async () => {
    const store = new MemoryCouncilStore();
    const now = new Date().toISOString();
    for (const category of NOBEL_CATEGORIES) {
      const entry: LibraryEntry = {
        id: `crud-${category}`,
        title: `${category} 条目`,
        category,
        tags: [category],
        summary: "摘要",
        body: "正文",
        sourceLevel: "L2",
        sourceUrl: `https://example.org/${category}`,
        verificationStatus: "verified",
        sourceNode: "manual",
        createdAt: now,
        updatedAt: now,
      };
      await store.saveLibraryEntry(entry);
      const loaded = await store.getLibraryEntry(entry.id);
      expect(loaded?.category).toBe(category);
      await store.saveLibraryEntry({ ...entry, summary: "已更新", updatedAt: now });
      expect((await store.getLibraryEntry(entry.id))?.summary).toBe("已更新");
    }

    expect((await store.listLibrary()).length).toBe(6);
    expect((await store.listLibrary({ category: "physics" })).length).toBe(1);
    expect((await store.listLibrary({ q: "经济学" })).length).toBe(0);
    expect((await store.listLibrary({ q: "physics 条目" })).length).toBe(1);

    const dir = mkdtempSync(join(tmpdir(), "tts-library-"));
    persistLibraryTo(dir, await store.listLibrary());
    for (const category of NOBEL_CATEGORIES) {
      expect(existsSync(join(dir, category, `crud-${category}.md`))).toBe(true);
      const json = JSON.parse(readFileSync(join(dir, category, `crud-${category}.json`), "utf8"));
      expect(json.category).toBe(category);
    }

    await store.deleteLibraryEntry("crud-peace");
    expect((await store.getLibraryEntry("crud-peace"))?.status).toBe("retracted");
    expect((await store.listLibrary()).some((item) => item.id === "crud-peace")).toBe(false);
  });

  test("结算议题会被分类到经济学，并能按关键词命中预置条目", () => {
    const category = classifyIssue({
      title: "核心结算链路是否迁到事件驱动架构",
      rawDemand: "评估支付清算改造",
    });
    expect(category).toBe("economics");
    const hits = searchLibrary(seedLibraryEntries(), {
      category,
      query: "settlement clearing reconciliation",
      allowedCategories: [...NOBEL_CATEGORIES],
    });
    expect(hits.some((item) => item.id === "lib-econ-dual-run")).toBe(true);
    expect(hits.every((item) => item.category === "economics" || item.tags.includes("economics"))).toBe(
      true,
    );
  });

  test("调研节点优先查询资料库并记录命中，完成后按分类入库", async () => {
    const store = new MemoryCouncilStore();
    await store.seedLibraryIfEmpty();
    const issue = newIssueRecord({
      id: "lib-research",
      title: "核心结算链路是否迁到事件驱动架构",
      rawDemand: "评估本季度是否立项结算链路事件驱动改造",
    });
    await store.saveIssue(issue);

    const orchestrator = new CouncilOrchestrator({ store });
    await orchestrator.runNode(issue.id, "proposal");
    const researchIssue = await store.getIssue(issue.id);
    expect(researchIssue?.currentNode).toBe("research");

    const context = await orchestrator.assembleRoleContext(issue.id, "research");
    expect(context.serialized.includes("资料库")).toBe(true);
    expect(context.serialized.includes("lib-econ-dual-run")).toBe(true);
    expect(context.libraryEntries.length).toBeGreaterThan(0);

    await orchestrator.runNode(issue.id, "research");
    const report = (await store.getArtifacts(issue.id)).find(
      (item) => item.kind === "majority_report",
    )?.payload as { libraryHits?: Array<{ id: string }>; librarySaved?: Array<{ category: string }> };

    expect(report.libraryHits?.some((item) => item.id === "lib-econ-dual-run")).toBe(true);
    expect((report.librarySaved ?? []).length).toBeGreaterThan(0);
    expect(report.librarySaved?.every((item) => item.category === "economics")).toBe(true);

    const economics = await store.listLibrary({ category: "economics" });
    expect(economics.some((item) => item.sourceIssueId === issue.id)).toBe(true);
  });

  test("未授权分类不会泄漏到节点上下文", async () => {
    const store = new MemoryCouncilStore();
    await store.seedLibraryIfEmpty();
    const secret: LibraryEntry = {
      id: "secret-physics",
      title: "PHYSICS_SECRET_ENTRY",
      category: "physics",
      tags: ["physics"],
      summary: "PHYSICS_SECRET_SUMMARY",
      body: "PHYSICS_SECRET_BODY",
      sourceLevel: "L1",
      verificationStatus: "verified",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await store.saveLibraryEntry(secret);

    const acl = {
      ...DEFAULT_ROLE_ACLS.tenth_man,
      libraryPermission: "read" as const,
      libraryCategories: ["economics"] as NobelCategory[],
    };
    const assembled = assembleContext(
      "tenth_man",
      {
        issue_card: buildDemoIssueCard("结算改造", "none"),
        majority_report: buildDemoResearch("none").report,
        research_draft: buildDemoResearch("none").draft,
      },
      acl,
      await store.listLibrary(),
    );

    expect(assembled.serialized.includes("PHYSICS_SECRET_ENTRY")).toBe(false);
    expect(assembled.serialized.includes("PHYSICS_SECRET_BODY")).toBe(false);
    expect(assembled.libraryEntries.every((item) => item.category === "economics")).toBe(true);
    expect(assembled.serialized.includes("INTERNAL_DRAFT_SECRET")).toBe(false);
  });

  test("调研入库支持按标题去重更新", () => {
    const existing = seedLibraryEntries();
    const report = buildDemoResearch("none").report;
    const first = ingestResearchEntries({
      existing,
      report,
      category: "economics",
      issueId: "issue-1",
    });
    const second = ingestResearchEntries({
      existing: first.entries,
      report,
      category: "economics",
      issueId: "issue-1",
    });
    expect(second.saved.every((item) => item.action === "updated")).toBe(true);
  });
});
