[English](./README.md) | 简体中文

# TheTwelveSpies

TheTwelveSpies 是一套决策治理工作台，面向高风险的企业、监管与系统架构抉择。流程由人定义，角色在隔离条件下审议，确定性代码门禁拒绝任何拿不出依据的产物。

本仓库目前是这个概念的一个尝试，我们欢迎更多的人一起参与这个过程，仓库是单节点 MVP：Bun、Hono、React Flow、SQLite、受治理的知识库、预置的 T0 资料库宪章，以及六道零模型成本硬门禁。没有 API Key 时，Demo Provider 仍可跑通全流程，包括门禁拦截和模拟费用账本。

我希望这个理念能更多的传播，请不要将这个项目作为商业贩卖。

默认语言为 **English**。工作台页眉可切换到 **中文**。选择会写入 `localStorage` 与后端设置。

## 系统界面预览

以下截图来自默认英文界面、预置 Demo Provider 数据下的实时工作台，分别对应人掌控的议会回路、依据门，以及宪制性资料库。

![已结案结算议题的五节点议会画布，提案、调研、第十人、推演验证与问询均为已通过，页眉显示 Token 与费用账本](./docs/screenshots/01-council-canvas.png)

画布让五节点拓扑在议题运行中保持可检查：`proposal` → `research` → `tenth_man` → `prototype` → `inquiry`。节点状态、驳回边和 Token / 费用汇总始终可见，便于人工介入。

![推演验证官抽屉展示指向 T0 宪章与 L1 信源的结构化依据 / 证据，决议门与依据门均已通过](./docs/screenshots/02-grounds-and-gates.png)

打开节点即可查看产物、结构化 **依据 / 证据** 引用和硬门禁日志。某一阶段只有在本阶段门禁与依据门都通过后才能前进。

![资料库视图：置顶的 T0 资料库宪章、诺贝尔奖分类，以及默认关闭的 Markdown 编辑后自动触发议会全流程开关](./docs/screenshots/03-library-t0-charter.png)

资料库把跨领域 `T0` 宪章（`lib-t0-charter`，第一条至第四条）固定在六个诺贝尔分类之上。**Markdown 编辑后自动触发议会全流程** 默认关闭，人工改稿不会在明确选择之前启动议会。

![资料库治理详情：T2 作品升起 proposed 信号旗，展示不可变修订 diff，以及待人工裁决的 human-vs-agent 冲突](./docs/screenshots/04-library-governance-conflicts.png)

治理详情展示权威位阶、信号旗和不可变修订历史。Agent 写回不能覆盖人工修订时，冲突面板在第十人建议之后仍把最终裁决留给人工。

## 决策层真空

今天，**实现 / 执行层**的工具越来越强，**决策层**却几乎是空白。

工程约束工具——`pstack` skills 就是典型——在约束执行上确实有价值。它们把架构边界、lint 规则和验证门禁写进代码库，防止编码 Agent 悄悄跑偏。这件事重要。但它管的是代码落地之后的执行，管不到代码之前的那一层决定。

**代码约束 ≠ 决策治理。**

一条 lint 规则可以拦住非法 import，一道验证门禁可以让失败的测试停下来。它们回答不了：谁有权拍板，依据是什么、能否核验，又经过了怎样的对抗性审查。等 diff 出来再审计，对架构切流、监管上线或关键经营变更来说已经太晚。谁提案、谁取证、谁必须唱反调、谁签字、谁复核交付——整条决策层级仍然无人治理。

TheTwelveSpies 要治理的就是这一层。它把关键决策从封闭会议室、也从单一黑盒 Agent 里抽出来，放进一条透明、可审计、可随时介入的治理回路。

## 为什么不能让 AI 自己设计治理流程

当前模型并不是为真正的对抗性协作训练出来的。把流程主导权交给它们，默认动作就是偷懒盖章：客气的共识、谄媚式附和、被藏起来的前提。放任下去，它们会以机器速度复刻一套**橡皮图章官僚体系**。

所以，**流程必须由人定义、由人掌控，而不能交给 Agent。** Agent 只在人写好的拓扑里执行角色。五节点议会、驳回路径、Context ACL、硬门禁和宪章，都是人写下的约束。指望提示词里的礼貌，构不成控制。

## 范围：什么才真正值得烧 Token

TheTwelveSpies 面向**真正值得烧 Token 的高风险决策**：企业级、监管级、复杂系统架构级的抉择。

它不适合琐碎选择：幻灯片文案、配色、一次性脚本。这些事情不需要五角色议会、第十人或一部宪章式资料库。拿议会去跑它们，既浪费 Token，也会把习惯带歪。

该上议会的，是决议一旦做错就很难撤回的事：结算链路改造、未经评审的支付通道、合规边界、跨团队架构承诺。仓库里的示例议题，就是按这个量级写的。

## 方法论渊源

实现底下有两条传统。

**十二探子与第十人。** 九人同意某一结论时，第十人有义务从对立面去调查。制度化异议是职责，不是性格。共识先被当成假说，必须经得起攻击。

**钱学森的系统工程。** 《工程控制论》《论系统工程》、**总体设计部**，以及**从定性到定量综合集成法**，主张复杂工程系统需要一个独立的总体设计与审议机构。定性判断与定量建模相互校验，然后才把可执行决议交给下游执行团队。议会就是这个机构：提案对应总体设计，调研对应取证，第十人对应反向验证，推演验证对应从定性到定量的算账，问询对应结案前的负反馈。

## 五条设计不变式

下面每一项机制，都是为了落实其中一条不变式。对不上这五条的功能，就不该进议会。

### 1. 人定义、可介入的工作流

五阶段拓扑由人定义：

`proposal` → `research` → `tenth_man` → `prototype` → `inquiry`

合法流转由 `packages/core/src/state-machine.ts` 掌管。第十人报告生成后，议题停在 `awaiting_council`，直到人工议会逐条回应挑战。决议通过后，议题停在 `awaiting_delivery`，提交证据路径后才能进入问询。人工驳回沿明确路径回退，并把后续节点重置为 `idle`。

React Flow 画布和 SSE（`/api/issues/:id/events`）让回路在运行中可被看见。人可以打开任一节点，查看 ACL 与产物，推进、驳回重跑、回应第十人，或提交交付证据。每个节点都保持可介入。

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

门禁失败时，议题留在当前节点，状态为 `blocked`。画布目前画出调研与第十人的驳回边；状态机同时还支持从 `proposal`、`prototype`、`inquiry` 驳回。

### 2. 权威拆到多个模型与 Agent

没有任何一个 Agent 掌握全局。每个角色只有一项职责、一份 Context ACL，以及自己的供应商与模型。质量和成本可以按角色分别配置，走官方 API，或走 OpenRouter / LiteLLM / OpenAI 兼容网关。

`packages/core/src/acl.ts` 中的默认 Context ACL：

| 角色 | 职责 | 可读产物 | 工具 | 资料库 |
| --- | --- | --- | --- | --- |
| `proposal` 提案官 | 总体设计：把原始需求收束为议题卡，包含目标、口径边界、明确不做、企业目标对齐，以及 3–7 条可证伪假设，每条含 `falsifyIf`。 | `raw_demand` | 无 | `none` |
| `research` 调研官 | 收集分级证据，交叉验证关键事实，记录未查实边界，并写出多数派报告。同时写出内部 `research_draft`。 | `raw_demand`、`issue_card` | `web_search`、`native_search` | `write`，六个分类 |
| `tenth_man` 第十人 | 反向验证多数派：挑战共识，反查否决项中被漏掉的折中路径，并给出总体反向意见。 | `issue_card`、`majority_report` | `web_search`、`native_search` | `read`，六个分类 |
| `prototype` 推演验证官 | 把定性判断推进到定量说明与可执行决议：结论、要做/不做清单、未查实边界、验收口径、交办对象。 | `issue_card`、`majority_report`、`tenth_man_report`、`council_responses` | `calculator` | `read`，六个分类 |
| `inquiry` 议会问询官 | 复核决议、验收口径、交付证据，以及每一项第十人风险。全部通过才建议结案。 | `issue_card`、`resolution`、`tenth_man_report`、`delivery_evidence` | `read_evidence` | `read`，六个分类 |

上下文按角色白名单组装。角色拿不到名单之外的产物。因此，同一个 Agent 不能既撰写证据，又签发结论。

**调研与资料库。** 调研开始前，编排器把议题分类到某一诺贝尔领域，检索资料库，并把命中条目作为优先上下文注入。调研结束后，已核实且并非仅 `L4` 的发现写回资料库。多数派报告记录 `libraryHits` 与 `librarySaved`（`created`、`updated` 或 `proposed`）。

### 3. 每一步都必须给出可核验依据

每一阶段输出和最终决议都必须给出结构化 `grounds`。每条依据需要具体说明，并满足下列之一：

- 资料库中存在的 `workId`；若引用写明了具体版本，则同时核验 `revisionId`
- 带 `L1–L4` 等级的外部权威 URL（`http`/`https`）
- 具体的核验产物路径

Zod schema 要求 `issue_card`、`majority_report`、`tenth_man_report`、`resolution`、`inquiry_report` 都带非空 `grounds` 数组。依据门再核对这些引用是否真实存在。缺失依据、占位说明或 URL（`tbd`、`todo`、`n/a`、`none`、`placeholder`、`unknown`、`待补充`、`无`）、不存在的资料库条目、不存在的版本 ID，一律失败。

六道零模型成本的确定性代码门禁守住这条回路。某一阶段只有在本阶段门禁 **与** 依据门都通过后才能前进。系统从不把提示词里的礼貌当成控制手段。

**立项门（`initiation`）** — 在 `proposal` 之后。要求结构化议题卡包含目标、口径边界，以及 3–7 条可证伪假设。每条假设需要陈述和 `falsifyIf` 条件。

**证据门（`evidence`）** — 在 `research` 之后。要求关键事实、关键结论和未查实边界清单。关键事实需要至少两个独立出版方，且不能只靠 `L4`。关键结论若只引用 `L4`，或缺少有效信源，门禁失败。其他交叉验证缺口返回 `pending`，编排器按拦截处理。

**依据门（`grounds`）** — 在上述每一阶段输出之后，并覆盖最终决议。

**第十人门（`tenth_man`）** — 报告至少提出一条挑战，并包含总体反向意见。议会必须对每条挑战给出 `adopt` 或 `reject` 及理由。决议通过前会再次核验同一门禁。

**决议门（`resolution`）** — 在 `prototype` 之后。要求结论、不做清单、未查实边界、至少一条可检验验收口径（`metric` + `threshold`），以及交办对象。引用红旗资料（`flag: negative`，或状态不是 `active`）以及未解决的黄旗资料（`flag: disputed`）会被拦截。决议若提出静默违约且未履行第三条程序，也会按 `T0` 宪章拦截。

**问询门（`inquiry`）** — 要求真实证据路径、逐项验收核验、对每一项第十人风险的回应，以及 `pass` 结论。

信源按 `L1–L4` 分级：

| 等级 | 来源 | 用途 |
| --- | --- | --- |
| `L1` | 政府法规、官方标准、备案文件、一手官方文献 | 最高可信度 |
| `L2` | 权威媒体、论文、顶级机构 | 较强的二手证据 |
| `L3` | 专业媒体、一手实测 | 辅助证据 |
| `L4` | 社交媒体与传闻 | 仅作线索，不得作为结论 |

### 4. 把制度化异议写进回路

第十人的职责，是在任何人签字之前打破共识。该角色与调研原始草稿结构性隔离。组装时只给议题卡和多数派报告，不含 `research_draft`。组装器会断言：调研内部笔记、原始检索日志、丢弃线索，以及 `research_draft` 字段，都不会出现在序列化上下文中。模型返回后，编排器还会拒绝含有调研内部笔记的第十人产物。

第十人双向出击：既打多数派已经接受的致命盲区，也反查多数派否决项里被漏掉的工程或商业折中。随后议会必须对每条挑战作出采纳或驳回，并给出理由。问询阶段再对照交付证据，复核每一项第十人风险。

### 5. 宪制性的制度记忆

决策不该从失忆开始，Agent 也不该悄悄改写机构真相。知识库是议会的记忆：调研前可检索，写入必须受治理，只有状态仍然有效的条目才可被引用。

#### 奠基性 `T0` 资料库宪章

首次启动时，资料库预置 **`lib-t0-charter`**（版本 `lib-t0-charter-r0001`）。它是权威位阶 `T0` 的实质源头，位于六个诺贝尔领域之上。范围为 `global`，特殊性为 `general`，信源等级为 `L1`，条目存放在 `peace` 分类，标签覆盖全部诺贝尔领域。重启不会重复写入。

宪章来自任何理性合作的逻辑前提，同等适用于人类、组织与 AI Agent。

**第一条 — 最低限度道德（Minima Moralia）。** 这是合作底线。约定必须遵守（*pacta sunt servanda*）。已批准的决议与基线事实不得被静默改写。来源必须可追溯。

**第二条 — 消极义务（源于脆弱性与相互依存）。** 不得施加无正当理由的伤害，不得任意剥夺合作条件。第二条是第十人与决议门的红旗触发条件和否决标准。

**第三条 — 程序性正义。** 各方在审议中地位平等。不得只听一面之词（*audi alteram partem*）。必须给出理由。人工修改与 Agent 运行都必须留下不可变审计轨迹。

**第四条 — 原则冲突规则。** 当守约与防止严重伤害冲突时，只有走第三条的公开、说理、可审计再表决或再批准，才可依第二条暂停履行。禁止静默违约。

资料库视图会把宪章固定在条目列表顶部。

#### 正交双轴治理与索引

资料库按六个诺贝尔奖领域分区：

`physics`、`chemistry`、`physiology_medicine`、`literature`、`peace`、`economics`

领域轴与 **权威位阶（`T0–T4`）** 交叉，对应法律层级（宪法 → 法律 → 行政法规 → 标准 → 工作笔记）：

| 位阶 | 在资料库中的角色 |
| --- | --- |
| `T0` | 奠基宪章 |
| `T1` | 宪章之下的最高普通权威 |
| `T2` | `L1` 与 `L2` 信源的默认位阶 |
| `T3` | `L3` 信源的默认位阶 |
| `T4` | `L4` 信源的默认位阶；工作笔记 |

每条资料还带有 `scope`、一般/特殊标记（`speciality`：`general` / `special`）、发布方，以及 `L1–L4` 信源等级。冲突检测适用 `lex_superior`、`lex_posterior` 和 `lex_specialis`。同一发布方下，新的一般规则若与较旧的特别规则冲突，则保持开放，交由人工裁决。

每条资料是永久 `Work` 加上不可变 `Revision` 记录。内容哈希与哈希链变更账本记录创建、修订、提案、接受/驳回提案、取代、撤回、打旗、裁决冲突、位阶变更，以及 `markdown_sync`。界面中的删除是撤回：状态变为 `retracted`，信号旗变为红旗，历史保留。每个议会任务可记录变更清单（`libraryHits`、`librarySaved`，以及带修订 diff 的按议题 `taskChanges`）。

Agent 写回不能覆盖人工编辑。人工编辑会锁定该作品（`humanLocked`）。之后的 Agent 写入会打开待审提案，升起 `human_vs_agent` 冲突，并记录这次尝试。第十人可以对冲突写入建议（`POST /api/library/conflicts/:id/suggest`）。最终裁决由人工确认（`POST /api/library/conflicts/:id/resolve`）。

| 信号旗 | 代码值 | 含义 |
| --- | --- | --- |
| 红旗 | `negative` | 已撤回、已被取代，或被更高位阶覆盖 |
| 黄旗 | `disputed` | 尚未解决的开放冲突 |
| 橙旗 | `risk` | 所依赖的作品已失效 |
| 蓝旗 | `proposed` | 待审的 Agent 提案 |

决议门拦截对红旗资料和未解决黄旗资料的引用。

资料库文件导出到 `data/library/<category>/<workId>/`：

- `current.md` — 可编辑的当前修订
- `current.json` — 作品 + 当前修订
- `history.md` — 带 diff 的修订列表
- `revisions/rNNNN.md` — 不可变修订快照

用户可以编辑 `current.md`，再同步回库，形成一条人工修订（`markdown_sync`）。同步可通过 **同步 Markdown**、`POST /api/library/sync-markdown`，或对 `data/library/**/current.md` 的文件监视器完成。

**Markdown 编辑后自动触发议会全流程** 默认 **关闭**，避免人工改稿在未明确选择之前就烧掉 Token。关闭时，同步只创建新的人工修订。打开时，若 Markdown 编辑改变了标题、摘要或正文，会先创建修订，再启动一次完整五节点议会，议题标题为 `Markdown edit review: <作品标题>`。

资料库还会为每个诺贝尔领域预置一条示例条目（`lib-physics-clock`、`lib-chem-battery`、`lib-med-evidence`、`lib-lit-terms`、`lib-peace-compliance`、`lib-econ-dual-run`、`lib-econ-audit`）。

## 仓库结构与运行时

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

## 模型配置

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

## 快速开始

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

## 测试

```bash
bun test
```

当前代码树状态：**39 通过，0 失败**，共 11 个文件。

覆盖范围包括：状态机流转与驳回环路；第十人 ACL 隔离；立项门、证据门、第十人门、决议门、问询门的通过与失败用例；依据门对空依据、占位依据、缺失作品的失败用例；`T0` 宪章只预置一次；Demo Provider 端到端跑通；费用账本汇总；诺贝尔资料库 CRUD、调研优先命中与 ACL 分类隔离；资料库治理（含 Markdown 同步与自动触发开关）；以及默认英文、同时保留 `zh-CN`。

## 磁盘数据

- 数据库：`data/council.sqlite`
- 议题产物：`data/issues/<issueId>/` 下的 Markdown 与 JSON，以及 `evidence/`
- 资料库：`data/library/<category>/<workId>/current.md`（以及 `current.json`、`history.md`、`revisions/`）
- 资料库索引：`data/library/INDEX.md`、`data/library/index/conflicts.md`、`data/library/index/changelog.md`

`data/*.sqlite`、`data/issues` 与 `data/library` 已被 gitignore。纳入版本库的占位文件是 `data/.gitkeep`。

## 工作台

- 页眉：**议题流转**、**资料库**、**模型与角色配置**，语言切换 **EN** / **中文**，以及 Token 与预估费用合计
- 画布展示五个角色节点、实时状态，以及调研 / 第十人的驳回边
- 点击节点打开抽屉：ACL、模型、产物、结构化依据、`L1–L4` 信源、门禁日志（含依据门）、费用、人工推进、驳回重跑、议会回应、交付证据，以及 Markdown 决议
- 调研抽屉展示优先命中的资料库条目，以及本次入库条目
- SSE 推送节点开始、门禁结果与状态变化
- 资料库视图：诺贝尔分类导航、搜索、新建/编辑、撤回、版本历史、冲突、第十人建议、人工裁决、变更账本、同步 Markdown，以及自动触发开关

## 协议说明

本仓库按范围拆分授权。

- **源代码**适用 [PolyForm Noncommercial License 1.0.0](./LICENSE)（`PolyForm-Noncommercial-1.0.0`）。欢迎非商业使用、修改与分享；禁止商业使用与商业转售。
- **文档、方法论与 `T0` 宪章**——包括 `README.md`、`README.zh-CN.md`，以及宪章/治理文档——适用 [CC BY-NC-SA 4.0](./docs/LICENSE-DOCS.md)（`CC-BY-NC-SA-4.0`）。须署名，仅限非商业使用，演绎作品须以相同方式共享。
