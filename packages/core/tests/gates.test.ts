import { describe, expect, test } from "bun:test";
import {
  buildDemoCouncilResponses,
  buildDemoInquiry,
  buildDemoIssueCard,
  buildDemoResearch,
  buildDemoResolution,
  buildDemoTenthMan,
} from "../src/demo-provider";
import {
  evaluateEvidenceGate,
  evaluateInitiationGate,
  evaluateInquiryGate,
  evaluateResolutionGate,
  evaluateTenthManGate,
} from "../src/gates";

describe("Five deterministic gates", () => {
  test("initiation gate passes a complete issue card", () => {
    const result = evaluateInitiationGate(buildDemoIssueCard("demand", "none"));
    expect(result.verdict).toBe("pass");
  });

  test("initiation gate blocks a missing scope boundary or hypotheses", () => {
    const result = evaluateInitiationGate(buildDemoIssueCard("demand", "initiation"));
    expect(result.verdict).toBe("fail");
    expect(result.reasons.join("")).toContain("scope boundary");
  });

  test("证据门：交叉验证充分则通过", () => {
    const result = evaluateEvidenceGate(buildDemoResearch("none").report);
    expect(result.verdict).toBe("pass");
  });

  test("证据门：关键结论仅挂 L4 被拦截", () => {
    const result = evaluateEvidenceGate(buildDemoResearch("evidence").report);
    expect(result.verdict).toBe("fail");
    expect(result.reasons.join("")).toContain("L4");
  });

  test("第十人门：报告与逐条回应齐全则通过", () => {
    const report = buildDemoTenthMan("none");
    const result = evaluateTenthManGate(report, buildDemoCouncilResponses());
    expect(result.verdict).toBe("pass");
  });

  test("第十人门：缺少报告或缺少回应理由被拦截", () => {
    expect(evaluateTenthManGate(null, []).verdict).toBe("fail");
    const report = buildDemoTenthMan("none")!;
    const incomplete = evaluateTenthManGate(report, [
      { challengeId: "TM-C1", decision: "adopt", reason: "" },
    ]);
    expect(incomplete.verdict).toBe("fail");
  });

  test("决议门：完整决议通过", () => {
    expect(evaluateResolutionGate(buildDemoResolution("none")).verdict).toBe("pass");
  });

  test("决议门：缺少不做清单/未查实边界/验收口径被拦截", () => {
    const result = evaluateResolutionGate(buildDemoResolution("resolution"));
    expect(result.verdict).toBe("fail");
    expect(result.reasons.join("")).toContain("do-not list");
  });

  test("问询门：证据路径与第十人风险复核齐全则通过", () => {
    const inquiry = buildDemoInquiry("demo", "none");
    const tenth = buildDemoTenthMan("none");
    expect(evaluateInquiryGate(inquiry, tenth).verdict).toBe("pass");
  });

  test("问询门：缺少证据路径或未回应第十人风险被拦截", () => {
    const tenth = buildDemoTenthMan("none");
    expect(evaluateInquiryGate(buildDemoInquiry("demo", "inquiry"), tenth).verdict).toBe(
      "fail",
    );
    const inquiry = buildDemoInquiry("demo", "none");
    inquiry.tenthManRiskChecks = [];
    expect(evaluateInquiryGate(inquiry, tenth).verdict).toBe("fail");
  });
});
