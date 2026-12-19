# TheTwelveSpies (Council / Tenth Man multi-agent decision workflow)

A governance workbench for complex business and system-design decisions. Issues move through five role nodes. Context ACLs isolate each role, and five zero-model-cost code gates block incomplete artifacts.

This repository is the **single-node MVP**: Bun monorepo + Hono + React Flow. With no API key, the Demo Provider can still run the full flow, gate blocks, and a simulated cost ledger.

The default language is **English**. The workbench header can switch to **中文**. The choice is stored in `localStorage` and backend settings.

## Architecture

```
apps/web          React + Vite + Tailwind + @xyflow/react council canvas
apps/server       Hono REST + SSE, bun:sqlite + Drizzle ORM
packages/core     State machine, Context ACL, five hard gates, model router, Demo Provider, Nobel library
data/             SQLite plus Markdown/JSON exports
```

Five role nodes:

1. `proposal` Proposal Officer: converge the demand into an issue card (goal, scope boundary, enterprise alignment, 3–7 falsifiable hypotheses)
2. `research` Research Officer: L1–L4 source grading, cross-checked key facts, unverified boundaries, majority opinion. Research searches the Nobel library first.
3. `tenth_man` Tenth Man: reads only the issue card and majority report; research drafts stay isolated
4. `prototype` Prototype Officer: quantitative reasoning and an executable resolution
5. `inquiry` Inquiry Officer: recheck the resolution, acceptance criteria, and Tenth Man risks before closure

Hard gates: initiation, evidence, grounds, Tenth Man, resolution, inquiry. A failed gate blocks the next stage. Every stage output and the final resolution must cite verifiable grounds: a library work and revision, an external L1–L4 source URL, or a concrete verification artifact.

## Nobel knowledge library

The library is partitioned by the six Nobel categories: `physics`, `chemistry`, `physiology_medicine`, `literature`, `peace`, and `economics`.

- Before research starts, the orchestrator searches the library by issue category and keywords, then injects hits as priority context
- After research, valid L1–L4 findings are written back by category. The research artifact records `libraryHits` and `librarySaved`
- Each role ACL can set library permission (`none` / `read` / `write`) and the allowed Nobel categories
- The **Library** view supports category navigation, search, and manual create/edit
- Files are exported to `data/library/<category>/` as Markdown and JSON
- Each work has an immutable revision history. Deletes are retractions; history is never physically removed
- The library is seeded with the cross-domain `T0` Library Charter (`lib-t0-charter`, scope `global`). It states Article I Minima Moralia, Article II negative duties, Article III procedural justice, and Article IV the inter-principle conflict rule. Restarts do not duplicate it.
- Authority tiers `T0–T4`, scope, and general/special marks sit beside Nobel category and L1–L4 source grade
- Conflicts raise signal flags: red for retracted/superseded/overridden, yellow for unresolved disputes, orange when a depended-on work is invalid, blue for pending proposals
- Agent research write-back cannot overwrite a human revision; it opens a pending proposal instead
- The Tenth Man may suggest a conflict ruling; a human makes the final confirmation
- The resolution gate blocks citations of red-flagged or unresolved yellow-flagged library works
- Local Markdown under `data/library/<category>/<workId>/current.md` can be edited and synced back as a new human revision (`markdown_sync`)
- **Auto-trigger Council workflow on Markdown edit** is off by default. When off, sync only writes a revision. When on, sync creates a revision and starts a full five-node council run

## Quick start

Requires [Bun](https://bun.sh) 1.2+.

```bash
bun install
bun run dev
```

- Frontend: http://127.0.0.1:5173
- Backend: http://127.0.0.1:8787

First start seeds sample issues:

- `Should the core settlement path move to an event-driven architecture?`: full five-node closure
- `Emergency launch of an unreviewed payment rail`: initiation gate block
- `Library-first review before the settlement rewrite`: research hits and library writes

You can also start the apps separately:

```bash
bun run dev:server
bun run dev:web
```

After a production build, the backend can host the frontend:

```bash
bun run build
bun run start
```

Then open http://127.0.0.1:8787

## Model configuration

Open **Models & roles** in the header.

All roles default to `demo / demo-council` and need no key.

### Official providers

Fill in keys on the config page, or set:

- OpenAI: `OPENAI_API_KEY`
- Anthropic: `ANTHROPIC_API_KEY`
- Google: `GOOGLE_GENERATIVE_AI_API_KEY`

Then set the role provider to `openai` / `anthropic` / `google` and a model name such as `gpt-4o-mini`, `claude-3-5-sonnet-latest`, or `gemini-2.0-flash`.

Research and Tenth Man can enable native search.

### OpenRouter / LiteLLM compatible gateways

- OpenRouter: provider `openrouter`, `OPENROUTER_API_KEY`, default base URL `https://openrouter.ai/api/v1`
- LiteLLM: provider `litellm`, base URL default `http://127.0.0.1:4000/v1`
- Other OpenAI-compatible gateways: provider `openai_compatible`

`packages/core` exposes a pluggable `SearchProvider`. The current build ships a mock searcher; Tavily, Brave, or an enterprise knowledge base can be added later.

Agent prompts default to English. Set the issue/user locale to `zh-CN` to switch prompts and demo artifacts to Chinese.

## Tests

```bash
bun test
```

Coverage includes:

- State-machine flow and reject loops
- Tenth Man ACL isolation (research drafts stay hidden)
- Pass and fail cases for all five hard gates
- Demo Provider end-to-end issue run
- Cost ledger totals
- Nobel library CRUD and per-category file export
- Research library-first hits, automatic ingest, and ACL category isolation

## Data on disk

- Database: `data/council.sqlite`
- Issue artifacts: `data/issues/<issueId>/` Markdown and JSON
- Library: `data/library/<nobelCategory>/` Markdown and JSON

## UI

- The canvas shows the five-node flow, live status, gate pass/block, tokens, and estimated cost
- Click a node to open the drawer: ACL, model, artifacts, L1–L4 sources, gate logs, cost, manual advance / reject-and-rerun / Markdown resolution
- Research drawer shows priority library hits and entries saved in that run
- SSE streams node start, gate results, and status changes
- Header language switch: **EN** / **中文**
