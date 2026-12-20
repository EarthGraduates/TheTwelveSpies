[English](./README.md) | 简体中文

# TheTwelveSpies

TheTwelveSpies 是面向企业级复杂系统的单节点议会工作台。议题沿五个角色节点流转。每个角色只有一项职责、一份 Context ACL，以及按角色配置的模型。确定性代码门禁会拦截不完整产物，阻止进入下一阶段。

本仓库是当前 MVP：Bun monorepo，包含 Hono、React Flow、SQLite、诺贝尔奖领域知识库、预置的 `T0` 资料库宪章，以及强制依据门。无需 API Key 时，Demo Provider 仍可跑通全流程、门禁拦截和模拟费用账本。

默认语言为 **English**。工作台页眉可切换到 **中文**。选择会写入 `localStorage` 与后端设置。

## 为什么做 TheTwelveSpies

对复杂企业系统而言，稀缺工作是 **形成设计、辩论方案、作出可执行决议**。直接跳进实现细节，会跳过让后续建设可问责的审议过程。

### 制度化异议：十二探子与第十人

工作流借鉴十二探子与第十人规则。当九人同意某一结论时，第十人有义务从对立面调查。第十人针对多数派报告中的盲区施压，职责是反向核查，而不是附和共识。

### 系统工程方法论

议会方法立足于钱学森《工程控制论》《论系统工程》、**总体设计部**，以及**从定性到定量综合集成法**。定性审议、定量验证与迭代反馈回路，分布在专职角色之间：

- 提案官把需求收束为议题卡。
- 调研官收集分级证据并形成多数派意见。
- 第十人对共识与否决项做反向验证。
- 推演验证官把定性判断推进到定量说明与可执行决议。
- 议会问询官在结案前复核交付证据、验收口径，以及每一项第十人风险。

### 单一角色、单一职责、严格隔离

每个 Agent 只有一个角色、一项职责。上下文按角色白名单组装（Context ACL）。可读产物、工具、资料库权限（`none` / `read` / `write`）以及允许的诺贝尔分类，均按角色配置。每个角色还有独立的供应商与模型，便于分别权衡质量与成本。

## 五节点议会流程与代码硬门禁

```mermaid
flowchart TD
  raw[原始需求] --> proposal[proposal]
  proposal -->|立项门 + 依据门通过| research[research]
  research -->|证据门 + 依据门通过| tenth_man[tenth_man]
  tenth_man -->|第十人报告 + 依据门| councilWait[awaiting_council]
  councilWait -->|议会逐条回应且第十人门通过| prototype[prototype]
  prototype -->|第十人门 + 决议门 + 依据门通过| deliveryWait[awaiting_delivery]
  deliveryWait -->|提交交付证据| inquiry[inquiry]
  inquiry -->|问询门 + 依据门通过| closed[closed]

  proposal -.->|立项门或依据门失败| proposal
  research -.->|证据门或依据门失败| research
  tenth_man -.->|依据门失败| tenth_man
  councilWait -.->|第十人门失败| councilWait
  prototype -.->|第十人门、决议门或依据门失败| prototype
  inquiry -.->|问询门或依据门失败| inquiry

  proposal -.->|驳回| proposal
  research -.->|驳回| proposal
  tenth_man -.->|驳回| research
  prototype -.->|驳回| tenth_man
  inquiry -.->|驳回| prototype
```

正向顺序为 `proposal` → `research` → `tenth_man` → `prototype` → `inquiry`。第十人报告生成后，议题停在 `awaiting_council`，直到每条挑战都有采纳/驳回决定和理由。决议通过后，议题停在 `awaiting_delivery`，提交证据路径后才能进入问询。门禁失败时，议题留在当前节点，状态为 `blocked`。人工驳回按上图回退，并把后续节点重置为 `idle`。

### 角色、职责与 ACL 边界

默认 Context ACL：

| 角色 | 职责 | 可读产物 | 工具 | 资料库 |
| --- | --- | --- | --- | --- |
| `proposal` 提案官 | 把原始需求收束为议题卡：目标、口径边界、明确不做、企业目标对齐，以及 3–7 条可证伪假设，每条含 `falsifyIf`。 | `raw_demand` | 无 | `none` |
| `research` 调研官 | 按 `L1–L4` 分级信源，交叉验证关键事实，记录未查实边界，并写出多数派报告。同时写出内部 `research_draft`。 | `raw_demand`、`issue_card` | `web_search`、`native_search` | `write`，六个分类 |
| `tenth_man` 第十人 | 反向验证多数派：挑战共识，反查否决项中被漏掉的折中路径，并给出总体反向意见。 | `issue_card`、`majority_report` | `web_search`、`native_search` | `read`，六个分类 |
| `prototype` 推演验证官 | 把定性判断推进到定量说明与可执行决议：结论、要做/不做清单、未查实边界、验收口径、交办对象。 | `issue_card`、`majority_report`、`tenth_man_report`、`council_responses` | `calculator` | `read`，六个分类 |
| `inquiry` 议会问询官 | 复核决议、验收口径、交付证据，以及每一项第十人风险。全部通过才建议结案。 | `issue_card`、`resolution`、`tenth_man_report`、`delivery_evidence` | `read_evidence` | `read`，六个分类 |

**第十人隔离。** 第十人上下文只包含议题卡与多数派报告，不含 `research_draft`。组装时会断言：调研内部笔记、原始检索日志、丢弃线索，以及 `research_draft` 字段，都不会出现在序列化上下文中。模型返回后，编排器还会拒绝含有调研内部笔记的第十人产物。

**调研与知识库。** 调研开始前，编排器把议题分类到某一诺贝尔领域，按分类与关键词检索资料库，并把命中条目作为优先上下文注入。调研结束后，已核实且并非仅 `L4` 的发现按分类写回。多数派报告记录 `libraryHits` 与 `librarySaved`（`created`、`updated` 或 `proposed`）。Agent 写回不能覆盖已被人工锁定的修订，只能打开待审提案。

### 信源可信度分级（`L1–L4`）

| 等级 | 来源 | 用途 |
| --- | --- | --- |
| `L1` | 政府法规、官方标准、备案文件、一手官方文献 | 最高可信度 |
| `L2` | 权威媒体、论文、顶级机构 | 较强的二手证据 |
| `L3` | 专业媒体、一手实测 | 辅助证据 |
| `L4` | 社交媒体与传闻 | 仅作线索，不得作为结论 |

关键事实需要至少两个独立出版方，且不能只靠 `L4`。关键结论若只引用 `L4`，或缺少有效信源，证据门失败。缺少两个独立出版方的较弱结论会被标为待核实。

### 确定性代码硬门禁

门禁是零模型成本的代码检查。某一阶段只有在本阶段门禁 **与** 依据门都通过后才能前进。

**立项门（`initiation`）** — 在 `proposal` 之后。要求结构化议题卡包含目标、口径边界，以及 3–7 条可证伪假设。每条假设需要陈述和 `falsifyIf` 条件。

**证据门（`evidence`）** — 在 `research` 之后。要求多数派报告包含关键事实、关键结论和未查实边界清单。缺少两个独立出版方、或仅由 `L4` 支持的事实，会被标为 `pending_verification`。仅挂 `L4` 的关键结论、缺少事实、缺少结论，或缺少未查实边界清单，都会使门禁失败。其他交叉验证缺口返回 `pending`，编排器按拦截处理。

**强制依据 / 证据门（`grounds`）** — 在每一阶段输出之后（`issue_card`、`majority_report`、`tenth_man_report`、`resolution`、`inquiry_report`），并覆盖最终决议。每份输出都必须引用可核验依据。每条依据需要具体说明，并满足下列之一：

- 资料库中存在的 `workId`（若提供 `revisionId`，该版本也必须存在）
- 带 `L1–L4` 等级的外部信源 URL（`http`/`https`）
- 具体的核验产物路径

门禁会拦截缺失依据、占位说明或 URL（`tbd`、`todo`、`n/a`、`none`、`placeholder`、`unknown`，以及中文占位 `待补充` / `无`）、不存在的资料库条目，以及不存在的版本 ID。

**第十人门（`tenth_man`）** — 第十人报告生成后，议会必须逐条回应挑战。报告至少提出一条挑战，并包含总体反向意见。每条挑战需要 `adopt` 或 `reject` 决定及理由。决议通过前会再次核验同一门禁。

**决议门（`resolution`）** — 在 `prototype` 之后。要求结论、不做清单、未查实边界、至少一条可检验验收口径（`metric` + `threshold`），以及交办对象。引用红旗资料（`flag: negative`，或状态不是 `active`）以及未解决的黄旗资料（`flag: disputed`）会被拦截。决议若提出静默违约且未履行第三条程序，也会按 `T0` 宪章拦截。

**问询门（`inquiry`）** — 在 `inquiry` 之后。要求真实证据路径、逐项验收核验、对每一项第十人风险的回应，以及 `pass` 结论。

## 奠基性 `T0` 资料库宪章

首次启动时，资料库会预置跨领域 **`T0` 资料库宪章**（`lib-t0-charter`，版本 `lib-t0-charter-r0001`）。它位于六个诺贝尔领域之上，构成 `T0` 位阶的实质基础。范围为 `global`，特殊性为 `general`，信源等级为 `L1`，条目存放在 `peace` 分类，标签覆盖全部诺贝尔领域。重启不会重复写入。宪章同等适用于人类、组织与 AI Agent。

**第一条 — 道德底线（理性合作的最低约束）。** 任何理性行动者都不能否认这些约束，否则就否定了合作本身。约定必须遵守（*pacta sunt servanda*）。已批准的决议与基线事实不得被静默改写。来源必须可追溯。

**第二条 — 源于脆弱性与相互依存的消极义务。** 由脆弱性与相互依存导出的约束：不得施加无正当理由的伤害，不得任意剥夺合作条件。第二条是第十人与决议门的红旗触发条件和否决标准。

**第三条 — 程序正义条件。** 各方在审议中地位平等。不得只听一面之词（*audi alteram partem*）。必须给出理由。人工修改与 Agent 运行都必须留下不可变审计轨迹。

**第四条 — 原则冲突规则。** 当第一条（守约）与第二条（防止不正当伤害）冲突时，只有遵循第三条程序，才可依第二条暂停履行：公开理由、不可变审计记录，以及正式再表决或再批准。禁止静默违约。

资料库视图会把宪章固定在条目列表顶部。

## 知识库治理与索引

### 正交双轴分类

资料库按六个诺贝尔奖领域分区：

`physics`、`chemistry`、`physiology_medicine`、`literature`、`peace`、`economics`

领域轴与 **权威位阶（`T0–T4`）** 交叉。位阶借鉴法律层级（宪法 → 法律 → 行政法规 → 标准 → 工作笔记）：

| 位阶 | 在资料库中的角色 |
| --- | --- |
| `T0` | 奠基宪章 |
| `T1` | 宪章之下的最高普通权威 |
| `T2` | `L1` 与 `L2` 信源的默认位阶 |
| `T3` | `L3` 信源的默认位阶 |
| `T4` | `L4` 信源的默认位阶；工作笔记 |

每条资料还带有 `scope`、一般/特殊标记（`speciality`：`general` / `special`，配合特别法优于一般法 *lex specialis*）、发布方，以及 `L1–L4` 信源等级。冲突检测适用 `lex_superior`（高位阶覆盖低位阶）、`lex_posterior`（同一发布方、同一范围下较新条目取代较旧条目）和 `lex_specialis`（特别规则在其范围内优先）。同一发布方下，新的一般规则若与较旧的特别规则冲突，则保持开放，交由人工裁决。

### 不可变作品、修订与变更账本

每条资料是永久 `Work` 加上不可变 `Revision` 记录，借鉴 FRBR、Akoma Ntoso、KeyCite / Shepard's，以及 21 CFR 11.10(e)。内容哈希与哈希链变更账本记录创建、修订、提案、接受/驳回提案、取代、撤回、打旗、裁决冲突、位阶变更，以及 `markdown_sync`。

界面中的删除是撤回：状态变为 `retracted`，信号旗变为红旗，历史保留。每个议会任务可记录变更清单（`libraryHits`、`librarySaved`，以及带修订 diff 的按议题 `taskChanges`）。资料库视图展示版本历史、冲突与变更账本。

### 人机冲突保护与信号旗

Agent 写回不会覆盖人工修订。人工编辑会锁定该作品（`humanLocked`）。之后的 Agent 写入会创建待审提案，打开 `human_vs_agent` 冲突，并记录这次尝试。

| 信号旗 | 代码值 | 含义 |
| --- | --- | --- |
| 红旗 | `negative` | 已撤回、已被取代，或被更高位阶覆盖 |
| 黄旗 | `disputed` | 尚未解决的开放冲突 |
| 橙旗 | `risk` | 所依赖的作品已失效 |
| 蓝旗 | `proposed` | 待审的 Agent 提案 |

第十人可以对冲突写入建议（`POST /api/library/conflicts/:id/suggest`）。最终裁决由人工确认（`POST /api/library/conflicts/:id/resolve`）。决议门拦截对红旗资料和未解决黄旗资料的引用。

### 本地 Markdown 双向编辑与流程触发开关

资料库文件导出到 `data/library/<category>/<workId>/`：

- `current.md` — 可编辑的当前修订
- `current.json` — 作品 + 当前修订
- `history.md` — 带 diff 的修订列表
- `revisions/rNNNN.md` — 不可变修订快照

用户可以编辑 `current.md`，再同步回库，形成一条人工修订（`markdown_sync`）。同步可通过资料库视图中的 **同步 Markdown**、`POST /api/library/sync-markdown`，或对 `data/library/**/current.md` 的文件监视器完成。

**Markdown 编辑后自动触发议会全流程** 默认 **关闭**。关闭时，同步只创建新的人工修订。打开时，若 Markdown 编辑改变了标题、摘要或正文，会先创建修订，再启动一次完整五节点议会，议题标题为 `Markdown edit review: <作品标题>`。

资料库还会为每个诺贝尔领域预置一条示例条目（`lib-physics-clock`、`lib-chem-battery`、`lib-med-evidence`、`lib-lit-terms`、`lib-peace-compliance`、`lib-econ-dual-run`、`lib-econ-audit`）。

## 技术栈、架构、配置与快速开始

### 架构

```
apps/web          React + Vite + Tailwind + @xyflow/react 议会画布
apps/server       Hono REST + SSE，bun:sqlite + Drizzle ORM
packages/core     状态机、Context ACL、硬门禁、模型路由、Demo Provider、资料库治理
data/             SQLite 以及 Markdown/JSON 导出
scripts/dev.ts    同时启动服务端与前端
```

- 运行时：Bun workspaces（`apps/*`、`packages/*`）
- API：Hono，SSE 位于 `/api/issues/:id/events`
- 校验：结构化角色输出使用 Zod schema
- 模型：Vercel AI SDK（`ai`），官方 OpenAI、Anthropic、Google 供应商，以及 OpenAI 兼容网关
- 持久化：`bun:sqlite` + Drizzle ORM，数据库文件为 `data/council.sqlite`

本 MVP 为 **单节点**。界面默认 **English**，可选切换到 **中文**。

### 双模式模型路由

打开页眉中的 **模型与角色配置**。

所有角色默认使用 `demo / demo-council`，无需密钥。调研官与第十人默认开启原生搜索。

**官方供应商** — 在配置页填写密钥，或设置：

- OpenAI：`OPENAI_API_KEY`
- Anthropic：`ANTHROPIC_API_KEY`
- Google：`GOOGLE_GENERATIVE_AI_API_KEY`

然后将角色供应商设为 `openai` / `anthropic` / `google`，并填写模型名，例如 `gpt-4o-mini`、`claude-3-5-sonnet-latest` 或 `gemini-2.0-flash`。密钥保存在本地 SQLite，读取时会被掩码。

**OpenRouter / LiteLLM / OpenAI 兼容网关**

- OpenRouter：供应商 `openrouter`，`OPENROUTER_API_KEY`，默认 Base URL `https://openrouter.ai/api/v1`
- LiteLLM：供应商 `litellm`，`LITELLM_API_KEY` 或 `LITELLM_BASE_URL`，默认 Base URL `http://127.0.0.1:4000/v1`
- 其他 OpenAI 兼容网关：供应商 `openai_compatible`，`OPENAI_COMPATIBLE_API_KEY` 或 `OPENAI_COMPATIBLE_BASE_URL`

调研官与第十人可在官方供应商上启用原生搜索。`packages/core` 暴露可插拔的 `SearchProvider`。当前服务端构建使用 mock 检索器。`tavily`、`brave` 与 `enterprise` 为预留类型，配置完成前会抛错。

Agent 提示词默认英文。将议题语言设为 `zh-CN` 后，提示词与演示产物切换为中文。

### 快速开始

需要 [Bun](https://bun.sh) 1.2+。

```bash
bun install
bun run dev
```

- 前端：http://127.0.0.1:5173
- 后端：http://127.0.0.1:8787（可用 `PORT` 覆盖后端端口）

首次启动会预置 `T0` 宪章、示例资料条目和示例议题：

- `Should the core settlement path move to an event-driven architecture?` — 完整五节点结案
- `Emergency launch of an unreviewed payment rail` — 立项门拦截
- `Library-first review before the settlement rewrite` — 调研资料库命中与写回

也可以分别启动：

```bash
bun run dev:server
bun run dev:web
```

可用 `bun run seed` 重新准备示例数据。

生产构建后，后端可以托管前端：

```bash
bun run build
bun run start
```

然后打开 http://127.0.0.1:8787

### 测试

```bash
bun test
```

当前代码树状态：**39 通过，0 失败**，共 11 个文件。

覆盖范围包括：

- 状态机流转与驳回环路
- 第十人 ACL 隔离（调研草稿保持不可见）
- 立项门、证据门、第十人门、决议门、问询门的通过与失败用例
- 依据门：合法资料库与信源引用；空依据、占位依据、缺失作品的失败用例
- `T0` 宪章只预置一次，且包含全部四条
- Demo Provider 端到端议题跑通，以及立项门拦截
- 费用账本汇总
- 诺贝尔资料库 CRUD、分类、调研优先命中、入库，以及 ACL 分类隔离
- 资料库治理：不可变修订、撤回不删历史、人机提案、红/黄旗、决议引用拦截、Markdown 同步与自动触发开关
- 默认英文语言，同时保留 `zh-CN`

### 磁盘数据

- 数据库：`data/council.sqlite`
- 议题产物：`data/issues/<issueId>/` 下的 Markdown 与 JSON，以及 `evidence/`
- 资料库：`data/library/<category>/<workId>/current.md`（以及 `current.json`、`history.md`、`revisions/`）
- 资料库索引：`data/library/INDEX.md`、`data/library/index/conflicts.md`、`data/library/index/changelog.md`

`data/*.sqlite`、`data/issues` 与 `data/library` 已被 gitignore。纳入版本库的占位文件是 `data/.gitkeep`。

### 界面

- 页眉：**议题流转**、**资料库**、**模型与角色配置**，语言切换 **EN** / **中文**，以及 Token 与预估费用合计
- 画布展示五个角色节点、实时状态，以及调研 / 第十人的驳回边
- 点击节点打开抽屉：ACL、模型、产物、结构化依据、`L1–L4` 信源、门禁日志（含依据门）、费用、人工推进、驳回重跑、议会回应、交付证据，以及 Markdown 决议
- 调研抽屉展示优先命中的资料库条目，以及本次入库条目
- SSE 推送节点开始、门禁结果与状态变化
- 资料库视图：诺贝尔分类导航、搜索、新建/编辑、撤回、版本历史、冲突、第十人建议、人工裁决、变更账本、同步 Markdown，以及自动触发开关
