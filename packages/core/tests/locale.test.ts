import { describe, expect, test } from "bun:test";
import { buildDemoIssueCard } from "../src/demo-provider";
import { evaluateInitiationGate } from "../src/gates";
import { roleSystemPrompt } from "../src/prompts";
import { seedLibraryEntries } from "../src/library";

describe("Locale defaults", () => {
  test("default gate, prompt, demo card, and library seed are English", () => {
    const gate = evaluateInitiationGate(buildDemoIssueCard("demand", "initiation"));
    expect(gate.reasons.join(" ")).toContain("scope boundary");
    expect(roleSystemPrompt("research")).toContain("Research Officer");
    expect(buildDemoIssueCard("demand", "none").title).toContain("settlement");
    expect(seedLibraryEntries()[0]?.title).toMatch(/[A-Za-z]/);
  });

  test("zh-CN remains available as an option", () => {
    const gate = evaluateInitiationGate(buildDemoIssueCard("需求", "initiation", "zh-CN"), "zh-CN");
    expect(gate.reasons.join("")).toContain("口径边界");
    expect(roleSystemPrompt("research", "zh-CN")).toContain("调研官");
    expect(seedLibraryEntries(undefined, "zh-CN")[0]?.title).toContain("时钟");
  });
});
