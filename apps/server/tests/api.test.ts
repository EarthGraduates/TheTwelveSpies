import { describe, expect, test } from "bun:test";
import { summarizeLedger } from "@tts/core";

describe("费用汇总辅助", () => {
  test("空账本汇总为零", () => {
    expect(summarizeLedger([])).toEqual({
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
    });
  });
});
