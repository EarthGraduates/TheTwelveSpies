import { describe, expect, test } from "bun:test";
import { MemoryCouncilStore, newIssueRecord } from "../src/memory-store";
import { CouncilOrchestrator } from "../src/orchestrator";
import { summarizeLedger } from "../src/pricing";
import type { ResearchDraft } from "../src/types";

describe("Demo Provider 端到端与费用账本", () => {
  test("零配置跑通完整五节点流转并汇总费用", async () => {
    const store = new MemoryCouncilStore();
    await store.seedLibraryIfEmpty();
    const issue = newIssueRecord({
      id: "demo-pass",
      title: "核心结算链路是否迁到事件驱动架构",
      rawDemand: "评估本季度是否立项结算链路事件驱动改造",
    });
    await store.saveIssue(issue);
    await store.saveArtifact({
      issueId: issue.id,
      kind: "raw_demand",
      payload: issue.rawDemand,
      updatedAt: new Date().toISOString(),
    });

    const orchestrator = new CouncilOrchestrator({ store });
    const closed = await orchestrator.autoRun(issue.id);
    expect(closed.status).toBe("closed");
    expect(closed.nodeStatuses.inquiry).toBe("passed");

    const artifacts = await store.getArtifacts(issue.id);
    const kinds = artifacts.map((item) => item.kind);
    expect(kinds).toContain("issue_card");
    expect(kinds).toContain("research_draft");
    expect(kinds).toContain("majority_report");
    expect(kinds).toContain("tenth_man_report");
    expect(kinds).toContain("resolution");
    expect(kinds).toContain("inquiry_report");

    const draft = artifacts.find((item) => item.kind === "research_draft")
      ?.payload as ResearchDraft;
    const tenthContext = await orchestrator.assembleRoleContext(issue.id, "tenth_man");
    expect(tenthContext.serialized.includes(draft.internalNotes)).toBe(false);

    const ledger = await store.listLedger(issue.id);
    expect(ledger.length).toBe(5);
    const summary = summarizeLedger(ledger.map((item) => item.usage));
    expect(summary.inputTokens).toBeGreaterThan(0);
    expect(summary.outputTokens).toBeGreaterThan(0);
    expect(summary.estimatedCostUsd).toBeGreaterThan(0);

    const gates = await store.listGateLogs(issue.id);
    expect(gates.some((item) => item.result.gate === "initiation" && item.result.verdict === "pass")).toBe(true);
    expect(gates.some((item) => item.result.gate === "inquiry" && item.result.verdict === "pass")).toBe(true);
  });

  test("故意违规的立项门会拦截自动流转", async () => {
    const store = new MemoryCouncilStore();
    const issue = newIssueRecord({
      id: "demo-block",
      title: "未收束议题",
      rawDemand: "尽快上线",
      demoFault: "initiation",
    });
    await store.saveIssue(issue);
    const orchestrator = new CouncilOrchestrator({ store });
    const blocked = await orchestrator.autoRun(issue.id);
    expect(blocked.status).toBe("blocked");
    expect(blocked.currentNode).toBe("proposal");
    const gates = await store.listGateLogs(issue.id);
    expect(gates[0]?.result.verdict).toBe("fail");
  });
});
