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

export function writeDemoEvidence(issueId: string) {
  const dir = join(DATA_DIR, "issues", issueId, "evidence");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "recon-month-end.md"),
    "# 日终对账\n\n完整月末差异率 0.011%，低于 0.02% 验收口径。\n",
    "utf8",
  );
  writeFileSync(
    join(dir, "latency-p99.json"),
    JSON.stringify({ p99Seconds: 2.4, replayCpu: 0.61 }, null, 2),
    "utf8",
  );
  writeFileSync(
    join(dir, "audit-replay.md"),
    "# 审计还原\n\n抽检 100 笔资金路径还原成功率 100%。\n",
    "utf8",
  );
}
