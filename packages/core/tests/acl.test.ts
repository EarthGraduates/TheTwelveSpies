import { describe, expect, test } from "bun:test";
import { assembleContext, DEFAULT_ROLE_ACLS } from "../src/acl";
import { buildDemoIssueCard, buildDemoResearch } from "../src/demo-provider";

describe("节点级资料白名单隔离", () => {
  test("第十人只能读取议题卡与多数派报告", () => {
    expect(DEFAULT_ROLE_ACLS.tenth_man.readableArtifacts).toEqual([
      "issue_card",
      "majority_report",
    ]);
  });

  test("第十人拿不到调研官内部草稿", () => {
    const { draft, report } = buildDemoResearch("none");
    const card = buildDemoIssueCard("是否改造结算链路", "none");
    const assembled = assembleContext("tenth_man", {
      raw_demand: "是否改造结算链路",
      issue_card: card,
      research_draft: draft,
      majority_report: report,
    });

    expect(assembled.artifacts.issue_card).toBeDefined();
    expect(assembled.artifacts.majority_report).toBeDefined();
    expect(assembled.artifacts.research_draft).toBeUndefined();
    expect(assembled.serialized.includes("INTERNAL_DRAFT_SECRET")).toBe(false);
    expect(assembled.serialized.includes("INTERNAL_SEARCH_LOG")).toBe(false);
    expect(assembled.serialized.includes("INTERNAL_DISCARDED")).toBe(false);
    expect(assembled.serialized.includes("research_draft")).toBe(false);
    expect(assembled.serialized.includes(card.scopeBoundary)).toBe(true);
    expect(assembled.serialized.includes(report.majorityOpinion)).toBe(true);
  });

  test("调研官可以读取议题卡，但不能读取第十人报告", () => {
    const card = buildDemoIssueCard("需求", "none");
    const assembled = assembleContext("research", {
      issue_card: card,
      tenth_man_report: { overallDissent: "SECRET_TENTH" },
    });
    expect(assembled.artifacts.issue_card).toBeDefined();
    expect(assembled.serialized.includes("SECRET_TENTH")).toBe(false);
  });
});
