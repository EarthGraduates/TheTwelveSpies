import { describe, expect, test } from "bun:test";
import { estimateCostUsd, summarizeLedger, usageFromTokens } from "../src/pricing";

describe("费用账本", () => {
  test("按 token 估算 USD 费用并汇总", () => {
    const a = usageFromTokens("demo-council", "demo", 1_000_000, 1_000_000);
    expect(a.estimatedCostUsd).toBe(0.75);
    const b = usageFromTokens("gpt-4o-mini", "openai", 500_000, 0);
    const summary = summarizeLedger([a, b]);
    expect(summary.inputTokens).toBe(1_500_000);
    expect(summary.estimatedCostUsd).toBeCloseTo(0.75 + 0.075, 6);
    expect(estimateCostUsd("unknown-model", "openrouter", 1_000_000, 0)).toBe(1);
  });
});
