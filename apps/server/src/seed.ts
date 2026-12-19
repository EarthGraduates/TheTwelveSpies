import { CouncilOrchestrator, newIssueRecord } from "@tts/core";
import { mkdirSync } from "node:fs";
import { openDatabase } from "./db";
import { persistIssueFiles, writeDemoEvidence } from "./export-files";
import { DATA_DIR, DB_PATH } from "./paths";
import { SqliteCouncilStore } from "./sqlite-store";

export async function seedIfEmpty(store: SqliteCouncilStore) {
  const existing = await store.listIssues();
  if (existing.length > 0) return existing;

  mkdirSync(DATA_DIR, { recursive: true });

  const pass = newIssueRecord({
    id: "demo-settlement",
    title: "核心结算链路是否迁到事件驱动架构",
    rawDemand:
      "结算峰值压力上升，工程团队提议本季度把核心结算链路迁到事件驱动架构。请议会判断是否立项、如何过渡、哪些事情明确不做。",
  });
  const blocked = newIssueRecord({
    id: "demo-blocked",
    title: "紧急上线未评审支付通道",
    rawDemand: "业务要求本周紧急上线一条未评审支付通道，先上车再补手续。",
    demoFault: "initiation",
  });

  await store.saveIssue(pass);
  await store.saveIssue(blocked);

  const orchestrator = new CouncilOrchestrator({
    store,
    persistFiles: persistIssueFiles,
  });

  writeDemoEvidence(pass.id);
  await orchestrator.autoRun(pass.id);
  await orchestrator.autoRun(blocked.id);
  return store.listIssues();
}

if (import.meta.main) {
  const { db } = openDatabase(DB_PATH);
  const store = new SqliteCouncilStore(db);
  const issues = await seedIfEmpty(store);
  console.log(`已准备 ${issues.length} 条示例议题`);
}
