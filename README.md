# TheTwelveSpies（议会 / 十人团多 Agent 决策工作流）

面向复杂业务与系统设计决策的多 Agent 治理工作台。系统把议题送入五个角色节点，用资料白名单保证角色隔离，并用五道零模型成本的代码硬门槛拦住不合格产物。

本仓库是**单机最小可用版**：Bun Monorepo + Hono + React Flow。未配置任何 API Key 时，Demo Provider 也能一键跑通完整流转、门禁拦截和模拟费用账本。

## 架构

```
apps/web          React + Vite + Tailwind + @xyflow/react 议会画布
apps/server       Hono REST + SSE，bun:sqlite + Drizzle ORM
packages/core     状态机、Context ACL、五道硬门槛、模型路由、Demo Provider
data/             SQLite 与议题 Markdown/JSON 落盘
```

五个角色节点：

1. `proposal` 提案官：收束为议题卡（目标、口径边界、企业目标对齐、3–7 条可证伪假设）
2. `research` 调研官：L1–L4 信源分级、关键事实交叉验证、未查实边界、多数派意见
3. `tenth_man` 第十人：只读议题卡 + 多数派报告，禁止读取调研内部草稿
4. `prototype` 推演验证官：定量推演并形成可执行决议
5. `inquiry` 议会问询官：对照决议、验收口径与第十人风险项，通过才结案

五道硬门槛：立项门、证据门、第十人门、决议门、问询门。任一门失败即拦截，不准进入下一阶段。

## 快速启动

需要 [Bun](https://bun.sh) 1.2+。

```bash
bun install
bun run dev
```

- 前端：http://127.0.0.1:5173
- 后端：http://127.0.0.1:8787

首次启动会自动写入两条示例议题：

- `核心结算链路是否迁到事件驱动架构`：完整五节点结案，可打开流转图、节点抽屉、门禁结果和费用统计
- `紧急上线未评审支付通道`：立项门故意拦截，用来观察门禁失败

也可分别启动：

```bash
bun run dev:server
bun run dev:web
```

生产构建后可由后端托管前端：

```bash
bun run build
bun run start
```

然后打开 http://127.0.0.1:8787

## 模型配置

打开界面右上角「模型与角色配置」。

默认全部角色使用 `demo / demo-council`，无需密钥。

### 官方直连

在配置页填写对应密钥，或设置环境变量：

- OpenAI：`OPENAI_API_KEY`
- Anthropic：`ANTHROPIC_API_KEY`
- Google：`GOOGLE_GENERATIVE_AI_API_KEY`

然后把角色供应商改为 `openai` / `anthropic` / `google`，并填写模型名，例如 `gpt-4o-mini`、`claude-3-5-sonnet-latest`、`gemini-2.0-flash`。

调研官与第十人可勾选「原生搜索」，优先使用模型自带联网能力。

### OpenRouter / LiteLLM 兼容网关

- OpenRouter：供应商选 `openrouter`，填写 `OPENROUTER_API_KEY`，默认 Base URL 为 `https://openrouter.ai/api/v1`
- LiteLLM：供应商选 `litellm`，填写 Base URL（默认 `http://127.0.0.1:4000/v1`）与密钥
- 其他 OpenAI 兼容网关：供应商选 `openai_compatible`

`packages/core` 预留了可插拔 `SearchProvider` 接口。当前内置 Mock 检索；后续可接入 Tavily、Brave 或企业知识库。

## 测试

```bash
bun test
```

覆盖内容：

- 状态机流转与驳回环路
- 第十人资料白名单隔离（拿不到调研内部草稿）
- 五道硬门槛的通过与故意违规拦截
- Demo Provider 端到端跑通完整议题
- 费用账本汇总

## 数据落盘

- 数据库：`data/council.sqlite`
- 议题产物：`data/issues/<issueId>/` 下的 Markdown 与 JSON，便于纳入 Git

## 界面说明

- 主画布展示五节点流转、实时状态、门禁通过/拦截、Token 与预估费用
- 点击节点打开右侧抽屉：资料白名单、模型、产物、L1–L4 信源、门禁日志、费用明细，以及人工推进 / 驳回重跑 / Markdown 决议
- SSE 推送节点启动、门禁结果与状态变化
