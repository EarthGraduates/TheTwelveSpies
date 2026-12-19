import {
  NOBEL_CATEGORIES,
  renderWorkMarkdown,
  type LibraryCatalog,
  type LibraryEntry,
} from "@tts/core";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR } from "./paths";

export async function persistIssueFiles(
  issueId: string,
  files: Record<string, string>,
) {
  const dir = join(DATA_DIR, "issues", issueId);
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(dir, "evidence"), { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content, "utf8");
  }
}

export async function persistLibraryFiles(entries: LibraryEntry[], catalog?: LibraryCatalog) {
  const root = join(DATA_DIR, "library");
  mkdirSync(join(root, "index"), { recursive: true });
  mkdirSync(join(root, "conflicts"), { recursive: true });
  for (const category of NOBEL_CATEGORIES) {
    mkdirSync(join(root, category), { recursive: true });
  }

  if (catalog) {
    const indexLines = ["# Library index", ""];
    for (const work of catalog.works.values()) {
      const revision = catalog.currentRevision(work.workId);
      if (!revision) continue;
      const dir = join(root, work.category, work.workId);
      mkdirSync(join(dir, "revisions"), { recursive: true });
      writeFileSync(join(dir, "current.md"), renderWorkMarkdown(work, revision), "utf8");
      writeFileSync(join(dir, "current.json"), JSON.stringify({ work, revision }, null, 2), "utf8");
      const history = catalog.history(work.workId);
      writeFileSync(
        join(dir, "history.md"),
        history
          .map(
            (item) =>
              `- r${String(item.revisionNo).padStart(4, "0")} ${item.recordedAt} ${item.actorType}/${item.actorId} ${item.reason}\n\n${item.diffPatch}`,
          )
          .join("\n\n"),
        "utf8",
      );
      for (const item of history) {
        writeFileSync(
          join(dir, "revisions", `r${String(item.revisionNo).padStart(4, "0")}.md`),
          renderWorkMarkdown(work, item),
          "utf8",
        );
      }
      indexLines.push(
        `- ${work.category} | T${work.authorityTier} | ${work.flag} | ${work.status} | ${work.workId} | ${revision.title}`,
      );
    }
    writeFileSync(join(root, "INDEX.md"), indexLines.join("\n"), "utf8");
    writeFileSync(
      join(root, "index", "conflicts.md"),
      catalog.conflicts
        .map(
          (item) =>
            `- ${item.conflictId} ${item.conflictType} ${item.status} ${item.workA} vs ${item.workB}`,
        )
        .join("\n") || "(none)",
      "utf8",
    );
    writeFileSync(
      join(root, "index", "changelog.md"),
      catalog.ledger.map((item) => `- ${item.seq} ${item.at} ${item.action} ${item.reason}`).join("\n"),
      "utf8",
    );
    return;
  }

  for (const entry of entries) {
    const dir = join(root, entry.category);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${entry.id}.json`), JSON.stringify(entry, null, 2), "utf8");
  }
}

export function writeDemoEvidence(issueId: string) {
  const dir = join(DATA_DIR, "issues", issueId, "evidence");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "recon-month-end.md"),
    "# End-of-day reconciliation\n\nFull month-end variance 0.011%, below the 0.02% acceptance line.\n",
    "utf8",
  );
  writeFileSync(
    join(dir, "latency-p99.json"),
    JSON.stringify({ p99Seconds: 2.4, replayCpu: 0.61 }, null, 2),
    "utf8",
  );
  writeFileSync(
    join(dir, "audit-replay.md"),
    "# Audit reconstruction\n\n100 of 100 sampled cash paths reconstructed.\n",
    "utf8",
  );
}
