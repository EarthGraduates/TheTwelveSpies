import type { ProviderKind, TokenUsage } from "./types";

export interface ModelPrice {
  inputPerMillion: number;
  outputPerMillion: number;
}

const DEFAULT_PRICE: ModelPrice = { inputPerMillion: 1, outputPerMillion: 3 };

const PRICE_TABLE: Record<string, ModelPrice> = {
  "demo-council": { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  "gpt-4o-mini": { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  "gpt-4o": { inputPerMillion: 2.5, outputPerMillion: 10 },
  "gpt-4.1-mini": { inputPerMillion: 0.4, outputPerMillion: 1.6 },
  "gpt-4.1": { inputPerMillion: 2, outputPerMillion: 8 },
  "claude-3-5-haiku-latest": { inputPerMillion: 0.8, outputPerMillion: 4 },
  "claude-3-5-sonnet-latest": { inputPerMillion: 3, outputPerMillion: 15 },
  "claude-sonnet-4-0": { inputPerMillion: 3, outputPerMillion: 15 },
  "gemini-2.0-flash": { inputPerMillion: 0.1, outputPerMillion: 0.4 },
  "gemini-2.5-flash": { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  "gemini-2.5-pro": { inputPerMillion: 1.25, outputPerMillion: 10 },
};

export function lookupPrice(model: string, provider: ProviderKind): ModelPrice {
  if (provider === "demo") return PRICE_TABLE["demo-council"];
  return PRICE_TABLE[model] ?? DEFAULT_PRICE;
}

export function estimateCostUsd(
  model: string,
  provider: ProviderKind,
  inputTokens: number,
  outputTokens: number,
): number {
  const price = lookupPrice(model, provider);
  const cost =
    (inputTokens / 1_000_000) * price.inputPerMillion +
    (outputTokens / 1_000_000) * price.outputPerMillion;
  return Number(cost.toFixed(6));
}

export function usageFromTokens(
  model: string,
  provider: ProviderKind,
  inputTokens: number,
  outputTokens: number,
): TokenUsage {
  return {
    inputTokens,
    outputTokens,
    estimatedCostUsd: estimateCostUsd(model, provider, inputTokens, outputTokens),
  };
}

export function summarizeLedger(
  entries: Array<{ inputTokens: number; outputTokens: number; estimatedCostUsd: number }>,
): TokenUsage {
  return entries.reduce(
    (acc, entry) => ({
      inputTokens: acc.inputTokens + entry.inputTokens,
      outputTokens: acc.outputTokens + entry.outputTokens,
      estimatedCostUsd: Number(
        (acc.estimatedCostUsd + entry.estimatedCostUsd).toFixed(6),
      ),
    }),
    { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
  );
}
