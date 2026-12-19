import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, Output, tool, isStepCount } from "ai";
import { z } from "zod";
import { generateDemoRoleOutput, type DemoFault } from "./demo-provider";
import { usageFromTokens } from "./pricing";
import { contextPromptPrefix, roleSystemPrompt } from "./prompts";
import { normalizeLocale, type Locale } from "./locale";
import {
  inquiryReportSchema,
  issueCardSchema,
  majorityReportSchema,
  researchDraftSchema,
  resolutionSchema,
  tenthManReportSchema,
} from "./schemas";
import type {
  ProviderKind,
  ProviderSettings,
  RoleId,
  RoleModelConfig,
  SearchProvider,
  TokenUsage,
} from "./types";

export interface RoleRunInput {
  role: RoleId;
  issueId: string;
  rawDemand: string;
  contextJson: string;
  allowedTools: string[];
  modelConfig: RoleModelConfig;
  settings: ProviderSettings;
  searchProvider: SearchProvider;
  demoFault?: DemoFault;
  locale?: Locale | string;
}

export interface RoleRunOutput {
  artifacts: Record<string, unknown>;
  usage: TokenUsage;
  model: string;
  provider: ProviderKind;
  rawText?: string;
}

function envOr(value: string | undefined, envName: string): string | undefined {
  return value || process.env[envName] || undefined;
}

function resolveLanguageModel(
  config: RoleModelConfig,
  settings: ProviderSettings,
) {
  const provider = config.provider;
  if (provider === "openai") {
    const apiKey = envOr(settings.openaiApiKey, "OPENAI_API_KEY");
    if (!apiKey) throw new Error("未配置 OPENAI_API_KEY");
    return createOpenAI({ apiKey })(config.model);
  }
  if (provider === "anthropic") {
    const apiKey = envOr(settings.anthropicApiKey, "ANTHROPIC_API_KEY");
    if (!apiKey) throw new Error("未配置 ANTHROPIC_API_KEY");
    return createAnthropic({ apiKey })(config.model);
  }
  if (provider === "google") {
    const apiKey = envOr(settings.googleApiKey, "GOOGLE_GENERATIVE_AI_API_KEY");
    if (!apiKey) throw new Error("未配置 GOOGLE_GENERATIVE_AI_API_KEY");
    return createGoogleGenerativeAI({ apiKey })(config.model);
  }
  if (provider === "openrouter") {
    const apiKey = envOr(settings.openrouterApiKey, "OPENROUTER_API_KEY");
    if (!apiKey) throw new Error("未配置 OPENROUTER_API_KEY");
    return createOpenAICompatible({
      name: "openrouter",
      apiKey,
      baseURL: settings.openrouterBaseUrl || "https://openrouter.ai/api/v1",
    })(config.model);
  }
  if (provider === "litellm" || provider === "openai_compatible") {
    const apiKey =
      envOr(settings.litellmApiKey, "LITELLM_API_KEY") ||
      envOr(settings.compatibleApiKey, "OPENAI_COMPATIBLE_API_KEY") ||
      "litellm";
    const baseURL =
      settings.litellmBaseUrl ||
      settings.compatibleBaseUrl ||
      process.env.LITELLM_BASE_URL ||
      process.env.OPENAI_COMPATIBLE_BASE_URL;
    if (!baseURL) throw new Error("未配置 LiteLLM / OpenAI 兼容网关 Base URL");
    return createOpenAICompatible({
      name: provider,
      apiKey,
      baseURL,
    })(config.model);
  }
  throw new Error(`不支持的供应商：${provider}`);
}

function nativeSearchTools(config: RoleModelConfig, settings: ProviderSettings) {
  if (!config.enableNativeSearch) return {};
  try {
    if (config.provider === "openai") {
      const apiKey = envOr(settings.openaiApiKey, "OPENAI_API_KEY");
      if (!apiKey) return {};
      const openai = createOpenAI({ apiKey });
      return { web_search: openai.tools.webSearch({}) };
    }
    if (config.provider === "anthropic") {
      const apiKey = envOr(settings.anthropicApiKey, "ANTHROPIC_API_KEY");
      if (!apiKey) return {};
      const anthropic = createAnthropic({ apiKey });
      return { web_search: anthropic.tools.webSearch_20250305({}) };
    }
    if (config.provider === "google") {
      const apiKey = envOr(settings.googleApiKey, "GOOGLE_GENERATIVE_AI_API_KEY");
      if (!apiKey) return {};
      const google = createGoogleGenerativeAI({ apiKey });
      return { google_search: google.tools.googleSearch({}) };
    }
  } catch {
    return {};
  }
  return {};
}

function schemaForRole(role: RoleId) {
  if (role === "proposal") return z.object({ issue_card: issueCardSchema });
  if (role === "research") {
    return z.object({
      research_draft: researchDraftSchema,
      majority_report: majorityReportSchema,
    });
  }
  if (role === "tenth_man") {
    return z.object({ tenth_man_report: tenthManReportSchema });
  }
  if (role === "prototype") return z.object({ resolution: resolutionSchema });
  return z.object({ inquiry_report: inquiryReportSchema });
}

export async function runRoleModel(input: RoleRunInput): Promise<RoleRunOutput> {
  if (input.modelConfig.provider === "demo" || input.settings.defaultProvider === "demo" && input.modelConfig.provider === "demo") {
    const demo = generateDemoRoleOutput(
      input.role,
      input.rawDemand,
      input.issueId,
      input.demoFault ?? "none",
      input.locale ?? "en",
    );
    return {
      artifacts: demo.artifacts,
      usage: demo.usage,
      model: demo.model,
      provider: "demo",
    };
  }

  if (input.modelConfig.provider === "demo") {
    const demo = generateDemoRoleOutput(
      input.role,
      input.rawDemand,
      input.issueId,
      input.demoFault ?? "none",
      input.locale ?? "en",
    );
    return {
      artifacts: demo.artifacts,
      usage: demo.usage,
      model: demo.model,
      provider: "demo",
    };
  }

  const model = resolveLanguageModel(input.modelConfig, input.settings);
  const schema = schemaForRole(input.role);
  const tools: Record<string, unknown> = {
    ...nativeSearchTools(input.modelConfig, input.settings),
  };

  if (input.allowedTools.includes("web_search")) {
    tools.search_web = tool({
      description:
        normalizeLocale(input.locale) === "zh-CN"
          ? "通过可插拔 SearchProvider 检索公开资料"
          : "Search public sources through the pluggable SearchProvider",
      inputSchema: z.object({ query: z.string() }),
      execute: async ({ query }) => input.searchProvider.search(query, { maxResults: 5 }),
    });
  }

  const result = await generateText({
    model,
    system: roleSystemPrompt(input.role, input.locale),
    prompt: `${contextPromptPrefix(input.locale)}${input.contextJson}`,
    output: Output.object({ schema }),
    tools: Object.keys(tools).length ? (tools as never) : undefined,
    stopWhen: Object.keys(tools).length ? isStepCount(6) : undefined,
  });

  const usage = usageFromTokens(
    input.modelConfig.model,
    input.modelConfig.provider,
    result.usage?.inputTokens ?? 0,
    result.usage?.outputTokens ?? 0,
  );

  return {
    artifacts: (result.output ?? {}) as Record<string, unknown>,
    usage,
    model: input.modelConfig.model,
    provider: input.modelConfig.provider,
    rawText: result.text,
  };
}

export function defaultRoleModels(): RoleModelConfig[] {
  return [
    { role: "proposal", provider: "demo", model: "demo-council", enableNativeSearch: false },
    { role: "research", provider: "demo", model: "demo-council", enableNativeSearch: true },
    { role: "tenth_man", provider: "demo", model: "demo-council", enableNativeSearch: true },
    { role: "prototype", provider: "demo", model: "demo-council", enableNativeSearch: false },
    { role: "inquiry", provider: "demo", model: "demo-council", enableNativeSearch: false },
  ];
}

export function defaultProviderSettings(): ProviderSettings {
  return {
    defaultProvider: "demo",
    locale: "en",
    autoTriggerCouncilOnMarkdownEdit: false,
    openrouterBaseUrl: "https://openrouter.ai/api/v1",
    litellmBaseUrl: "http://127.0.0.1:4000/v1",
  };
}
