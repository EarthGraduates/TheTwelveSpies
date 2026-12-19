import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NOBEL_CATEGORIES, seedLibraryEntries } from "@tts/core";
import { openDatabase } from "../src/db";
import { persistLibraryFiles } from "../src/export-files";
import { SqliteCouncilStore } from "../src/sqlite-store";

describe("SQLite 资料库存储", () => {
  test("六大分类可写入 SQLite 并列出", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tts-sqlite-"));
    const { db, sqlite } = openDatabase(join(dir, "council.sqlite"));
    const store = new SqliteCouncilStore(db, sqlite);
    for (const entry of seedLibraryEntries()) {
      await store.saveLibraryEntry(entry);
    }
    const all = await store.listLibrary();
    await store.seedLibraryIfEmpty();
    const seeded = await store.listLibrary();
    expect(seeded.some((item) => item.id === "lib-t0-charter")).toBe(true);
    await store.seedLibraryIfEmpty();
    expect((await store.listLibrary()).filter((item) => item.id === "lib-t0-charter")).toHaveLength(1);
    expect(all.length).toBeGreaterThanOrEqual(6);
    for (const category of NOBEL_CATEGORIES) {
      expect((await store.listLibrary({ category })).length).toBeGreaterThan(0);
    }
    const first = all[0];
    await store.saveLibraryEntry({ ...first, summary: "sqlite-updated" });
    expect((await store.getLibraryEntry(first.id))?.summary).toBe("sqlite-updated");
    await persistLibraryFiles(await store.listLibrary(), await store.getLibraryCatalog());
    const { readFileSync } = await import("node:fs");
    const { DATA_DIR } = await import("../src/paths");
    const charterText = readFileSync(
      join(DATA_DIR, "library/peace/lib-t0-charter/current.md"),
      "utf8",
    );
    expect(charterText).toContain("Article I");
    expect(charterText).toContain("Article II");
    expect(charterText).toContain("Article III");
    expect(charterText).toContain("Article IV");
  });
});
