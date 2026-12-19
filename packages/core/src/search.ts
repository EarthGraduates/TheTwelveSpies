import type { SearchHit, SearchProvider } from "./types";

export class MockSearchProvider implements SearchProvider {
  id = "mock-search";

  async search(query: string, opts?: { maxResults?: number }): Promise<SearchHit[]> {
    const max = opts?.maxResults ?? 5;
    const hits: SearchHit[] = [
      {
        title: `官方口径检索：${query}`,
        url: "https://www.gov.example/policy/demo",
        snippet: "演示检索结果：监管口径要求关键变更保留审计轨迹与双人复核。",
        publisher: "示例监管机构",
      },
      {
        title: `行业标准对照：${query}`,
        url: "https://standards.example/arch/demo",
        snippet: "演示检索结果：事件驱动改造需给出幂等、重放与对账口径。",
        publisher: "示例标准组织",
      },
      {
        title: `一线实测纪要：${query}`,
        url: "https://eng.example/notes/demo",
        snippet: "演示检索结果：灰度期峰值延迟上升 18%，可通过削峰填谷缓解。",
        publisher: "示例工程团队",
      },
    ];
    return hits.slice(0, max);
  }
}

export class UnconfiguredSearchProvider implements SearchProvider {
  constructor(public id: string) {}

  async search(): Promise<SearchHit[]> {
    throw new Error(
      `${this.id} 尚未配置。请在 packages/core 的 SearchProvider 接口接入 Tavily / Brave / 企业知识库。`,
    );
  }
}

export function createSearchProvider(kind: string | undefined): SearchProvider {
  if (!kind || kind === "mock") return new MockSearchProvider();
  if (kind === "tavily") return new UnconfiguredSearchProvider("tavily");
  if (kind === "brave") return new UnconfiguredSearchProvider("brave");
  if (kind === "enterprise") return new UnconfiguredSearchProvider("enterprise-kb");
  return new MockSearchProvider();
}
