English | [简体中文](./README.zh-CN.md)

# TheTwelveSpies

TheTwelveSpies is a single-node council workbench for enterprise-grade complex systems. Issues move through five role nodes. Each role has one responsibility, a Context ACL, and a role-tuned model. Deterministic code gates block incomplete artifacts before the next stage can start.

This repository is the current MVP: a Bun monorepo with Hono, React Flow, SQLite, a Nobel-domain knowledge library, a seeded `T0` Library Charter, and a mandatory grounds gate. With no API key, the Demo Provider still runs the full flow, gate blocks, and a simulated cost ledger.

The default language is **English**. The workbench header can switch to **中文**. The choice is stored in `localStorage` and backend settings.

## Why TheTwelveSpies

For complex enterprise systems, the scarce work is **formulating designs, debating proposals, and forming executable resolutions**. That deliberation is what makes a later build accountable.

### Institutionalized dissent: the Twelve Spies and the Tenth Man

The workflow is inspired by the Twelve Spies and the Tenth Man rule. When nine agree on a conclusion, the tenth is obligated to investigate from the opposite side. The Tenth Man stresses blind spots in the majority report and reverse-verifies the consensus.

### Systems engineering methodology

The council is grounded in Qian Xuesen's *Engineering Cybernetics* (`《工程控制论》`) and *On Systems Engineering* (`《论系统工程》`), the **Overall Design Department** (`总体设计部`), and **Metasynthesis** (`从定性到定量综合集成法`). Qualitative deliberation, quantitative validation, and iterative feedback loops run across specialized roles:

- Proposal converges the demand into an issue card.
- Research gathers graded evidence and a majority opinion.
- The Tenth Man reverse-verifies consensus and vetoes.
- Prototype pushes qualitative judgment into quantitative notes and an executable resolution.
- Inquiry rechecks delivery evidence, acceptance criteria, and every Tenth Man risk before closure.

### Single role, single responsibility, strict isolation

Each Agent has one role and one responsibility. Context is assembled from a role whitelist (Context ACL). Readable artifacts, tools, and library permission (`none` / `read` / `write`) plus allowed Nobel categories are configured per role. Each role also has its own provider and model, so quality and cost can be tuned independently.

## Five-node council workflow and code hard gates

```mermaid
flowchart TD
  raw[Raw demand] --> proposal[proposal]
  proposal -->|Initiation gate + Grounds gate pass| research[research]
  research -->|Evidence gate + Grounds gate pass| tenth_man[tenth_man]
  tenth_man -->|Tenth Man report + Grounds gate| councilWait[awaiting_council]
  councilWait -->|Council answers every challenge; Tenth Man gate pass| prototype[prototype]
  prototype -->|Tenth Man gate + Resolution gate + Grounds gate pass| deliveryWait[awaiting_delivery]
  deliveryWait -->|Delivery evidence submitted| inquiry[inquiry]
  inquiry -->|Inquiry gate + Grounds gate pass| closed[closed]

  proposal -.->|Initiation or Grounds fail| proposal
  research -.->|Evidence or Grounds fail| research
  tenth_man -.->|Grounds fail| tenth_man
  councilWait -.->|Tenth Man gate fail| councilWait
  prototype -.->|Tenth Man, Resolution, or Grounds fail| prototype
  inquiry -.->|Inquiry or Grounds fail| inquiry

  proposal -.->|reject| proposal
  research -.->|reject| proposal
  tenth_man -.->|reject| research
  prototype -.->|reject| tenth_man
  inquiry -.->|reject| prototype
```

Forward order is `proposal` → `research` → `tenth_man` → `prototype` → `inquiry`. After the Tenth Man report, the issue waits in `awaiting_council` until every challenge has an adopt/reject decision and a reason. After a passing resolution, the issue waits in `awaiting_delivery` until evidence paths are submitted, then inquiry can run. A failed gate keeps the issue on the current node with status `blocked`. Manual reject loops back as shown above and resets later nodes to `idle`.

### Roles, responsibilities, and ACL boundaries

Default Context ACLs:

| Role | Responsibility | Readable artifacts | Tools | Library |
| --- | --- | --- | --- | --- |
| `proposal` Proposal Officer | Converge the raw demand into an issue card: goal, scope boundary, out-of-scope list, enterprise alignment, and 3–7 falsifiable hypotheses, each with `falsifyIf`. | `raw_demand` | none | `none` |
| `research` Research Officer | Grade sources `L1–L4`, cross-check key facts, record unverified boundaries, and write the majority report. Also writes an internal `research_draft`. | `raw_demand`, `issue_card` | `web_search`, `native_search` | `write`, all six categories |
| `tenth_man` Tenth Man | Reverse-verify the majority: challenge consensus, recheck vetoes for missed compromises, and state overall dissent. | `issue_card`, `majority_report` | `web_search`, `native_search` | `read`, all six categories |
| `prototype` Prototype Officer | Push qualitative judgment into quantitative notes and an executable resolution: conclusion, do / do-not lists, unverified boundaries, acceptance criteria, assignees. | `issue_card`, `majority_report`, `tenth_man_report`, `council_responses` | `calculator` | `read`, all six categories |
| `inquiry` Inquiry Officer | Recheck the resolution, acceptance criteria, delivery evidence, and every Tenth Man risk. Recommend closure only when every check passes. | `issue_card`, `resolution`, `tenth_man_report`, `delivery_evidence` | `read_evidence` | `read`, all six categories |

**Tenth Man isolation.** The Tenth Man context contains only the issue card and the majority report. `research_draft` is excluded. Assembly asserts that research internal notes, raw search logs, discarded leads, and the `research_draft` field do not appear in the serialized context. After the model returns, the orchestrator also rejects a Tenth Man artifact that contains the research internal notes.

**Research and the Knowledge Library.** Before research runs, the orchestrator classifies the issue into a Nobel category, searches the library by category and keywords, and injects hits as priority context. After research, verified findings that are not L4-only are written back by category. The majority report records `libraryHits` and `librarySaved` (`created`, `updated`, or `proposed`). Agent write-back cannot overwrite a human-locked revision; it opens a pending proposal instead.

### Source credibility tiers (`L1–L4`)

| Tier | Sources | Use |
| --- | --- | --- |
| `L1` | Government rules, official standards, filings, primary official documents | Highest credibility |
| `L2` | Authoritative press, papers, top institutions | Strong secondary evidence |
| `L3` | Specialist media, first-hand tests | Supporting evidence |
| `L4` | Social media and rumor | Lead only; never a conclusion |

Key facts need at least two independent publishers and cannot rest on `L4` alone. A key conclusion that cites only `L4`, or that has no valid source, fails the Evidence gate. Weaker conclusions that lack two independent publishers are marked pending verification.

### Deterministic code hard gates

Gates are zero-model-cost code checks. A stage advances only when its stage gate **and** the Grounds gate both pass.

**Initiation gate (`initiation`)** — after `proposal`. Requires a structured issue card with a goal, a scope boundary, and 3–7 falsifiable hypotheses. Each hypothesis needs a statement and a `falsifyIf` condition.

**Evidence gate (`evidence`)** — after `research`. Requires a majority report with key facts, key conclusions, and an unverified-boundary list. Facts without two independent publishers, or supported only by `L4`, are marked `pending_verification`. An `L4`-only key conclusion, missing facts, missing conclusions, or a missing unverified-boundary list fails the gate. Other cross-check gaps return `pending`, which the orchestrator treats as a block.

**Mandatory Grounds / Evidence gate (`grounds`)** — after every stage output (`issue_card`, `majority_report`, `tenth_man_report`, `resolution`, `inquiry_report`) and on the final resolution. Every output must cite verifiable grounds. Each ground needs a concrete note and one of:

- a library `workId` (and `revisionId` when supplied) that exists in the catalog
- an external `L1–L4` source URL (`http`/`https`)
- a concrete verification artifact path

The gate blocks missing grounds, placeholder notes or URLs (`tbd`, `todo`, `n/a`, `none`, `placeholder`, `unknown`, and the Chinese placeholders `待补充` / `无`), non-existent library works, and non-existent revision IDs.

**Tenth Man gate (`tenth_man`)** — after the Tenth Man report, the council must answer every challenge. The report must raise at least one challenge and include overall dissent. Each challenge needs an `adopt` or `reject` decision and a reason. The same gate is rechecked before a resolution can pass.

**Resolution gate (`resolution`)** — after `prototype`. Requires a conclusion, a do-not list, unverified boundaries, at least one testable acceptance criterion (`metric` + `threshold`), and assignees. Citations of Red-flagged library works (`flag: negative`, or status other than `active`) and unresolved Yellow-flagged works (`flag: disputed`) are blocked. A resolution that proposes a silent breach without Article III procedure is also blocked under the `T0` Charter.

**Inquiry gate (`inquiry`)** — after `inquiry`. Requires a real evidence path, item-by-item acceptance checks, a response to every Tenth Man risk, and a `pass` verdict.

## Foundational `T0` Library Charter

On first start the library seeds the cross-domain **`T0` Library Charter** (`lib-t0-charter`, revision `lib-t0-charter-r0001`). It sits above all six Nobel domains as the substantive foundation of tier `T0`. Scope is `global`, speciality is `general`, source level is `L1`, and the work is stored in the `peace` category with tags covering every Nobel domain. Restarts do not duplicate it. The charter applies equally to humans, organizations, and AI agents.

**Article I — Minima Moralia (Foundational Moral Floor for Rational Cooperation).** Constraints no rational actor can deny without contradicting the premise of cooperation itself. Agreements must be kept (*pacta sunt servanda*). Ratified resolutions and baseline facts may not be silently altered. Sources must remain traceable.

**Article II — Negative Duties from Vulnerability & Interdependence.** Constraints derived from vulnerability and mutual dependence: do no unjustified harm, and do not arbitrarily strip the conditions of cooperation. Article II is a Red Flag trigger and a veto criterion for the Tenth Man and the Resolution gate.

**Article III — Procedural Justice Conditions.** Equal standing in deliberation. No one-sided listening (*audi alteram partem*). A duty to give reasons. Full accountability: human edits and agent runs leave an immutable audit trail.

**Article IV — Inter-Principle Conflict Rule.** When Article I (keeping agreements) collides with Article II (preventing unjustified harm), performance may be suspended under Article II **only** via Article III procedure: publicly stated reasons, an immutable audit record, and formal re-vote or ratification. Silent breach is forbidden.

The Library view pins the charter at the top of the entry list.

## Knowledge library governance and indexing

### Orthogonal dual-axis taxonomy

The library is partitioned by the six Nobel Prize domains:

`physics`, `chemistry`, `physiology_medicine`, `literature`, `peace`, `economics`

That domain axis is crossed with **Authority Tiers (`T0–T4`)**, inspired by legal hierarchy (Constitution → Statutes → Administrative Regulations → Standards → Working Notes):

| Tier | Role in the library |
| --- | --- |
| `T0` | Foundational charter |
| `T1` | Highest ordinary authority below the charter |
| `T2` | Default for `L1` and `L2` sources |
| `T3` | Default for `L3` sources |
| `T4` | Default for `L4` sources; working notes |

Each work also carries `scope`, a general-vs-special marker (`speciality`: `general` / `special`, used with *lex specialis*), an issuer, and an `L1–L4` source level. Conflict detection applies `lex_superior` (higher tier overrides), `lex_posterior` (newer work from the same issuer and scope supersedes), and `lex_specialis` (a special rule is preferred in its scope). A new general rule that conflicts with an older special rule from the same issuer stays open for human adjudication.

### Immutable works, revisions, and the change ledger

Each library item is a permanent `Work` plus immutable `Revision` records, inspired by FRBR, Akoma Ntoso, KeyCite / Shepard's, and 21 CFR 11.10(e). Content hashes and a hash-chained change ledger record create, revise, propose, accept/reject proposal, supersede, retract, flag, resolve conflict, tier change, and `markdown_sync`.

Delete in the UI is a retraction: status becomes `retracted`, the flag becomes Red, and history is preserved. Every council task can record a Change Manifest (`libraryHits`, `librarySaved`, and per-issue `taskChanges` with revision diffs). The Library view shows version history, conflicts, and the change ledger.

### Human-agent conflict protection and signal flags

Agent write-backs never overwrite a human revision. A human edit locks the work (`humanLocked`). A later agent write creates a pending proposal, raises a `human_vs_agent` conflict, and logs the attempt.

| Flag | Code value | Meaning |
| --- | --- | --- |
| Red | `negative` | Retracted, superseded, or overridden by a higher tier |
| Yellow | `disputed` | Unresolved open conflict |
| Orange | `risk` | A depended-on work is invalid |
| Blue | `proposed` | Pending agent proposal |

The Tenth Man may record a suggestion on a conflict (`POST /api/library/conflicts/:id/suggest`). A human confirms the final ruling (`POST /api/library/conflicts/:id/resolve`). The Resolution gate blocks citations of Red-flagged works and unresolved Yellow-flagged works.

### Bidirectional local Markdown editing and workflow trigger

Library files are exported under `data/library/<category>/<workId>/`:

- `current.md` — editable current revision
- `current.json` — work + current revision
- `history.md` — revision list with diffs
- `revisions/rNNNN.md` — immutable revision snapshots

Users can edit `current.md` and sync it back as a human revision (`markdown_sync`). Sync happens through **Sync Markdown** in the Library view, `POST /api/library/sync-markdown`, or the file watcher on `data/library/**/current.md`.

**Auto-trigger Council workflow on Markdown edit** is **OFF by default**. When off, sync only creates a new human revision. When on, a Markdown edit that changes title, summary, or body creates the revision and starts a full five-node Council run titled `Markdown edit review: <work title>`.

The library also seeds one sample work per Nobel domain (`lib-physics-clock`, `lib-chem-battery`, `lib-med-evidence`, `lib-lit-terms`, `lib-peace-compliance`, `lib-econ-dual-run`, `lib-econ-audit`).

## Tech stack, architecture, configuration, and quick start

### Architecture

```
apps/web          React + Vite + Tailwind + @xyflow/react council canvas
apps/server       Hono REST + SSE, bun:sqlite + Drizzle ORM
packages/core     State machine, Context ACL, hard gates, model router, Demo Provider, library governance
data/             SQLite plus Markdown/JSON exports
scripts/dev.ts    Starts server and web together
```

- Runtime: Bun workspaces (`apps/*`, `packages/*`)
- API: Hono with SSE at `/api/issues/:id/events`
- Validation: Zod schemas on structured role outputs
- Models: Vercel AI SDK (`ai`) with official OpenAI, Anthropic, and Google providers, plus OpenAI-compatible gateways
- Persistence: `bun:sqlite` + Drizzle ORM, database file `data/council.sqlite`

This MVP is **single-node**. The UI defaults to **English**, with an optional **中文** switch.

### Dual-mode model routing

Open **Models & roles** in the header.

All roles default to `demo / demo-council` and need no key. Research and Tenth Man enable native search by default.

**Official providers** — fill keys on the config page, or set:

- OpenAI: `OPENAI_API_KEY`
- Anthropic: `ANTHROPIC_API_KEY`
- Google: `GOOGLE_GENERATIVE_AI_API_KEY`

Then set the role provider to `openai` / `anthropic` / `google` and a model name such as `gpt-4o-mini`, `claude-3-5-sonnet-latest`, or `gemini-2.0-flash`. Keys are stored in local SQLite and masked on read.

**OpenRouter / LiteLLM / OpenAI-compatible gateways**

- OpenRouter: provider `openrouter`, `OPENROUTER_API_KEY`, default base URL `https://openrouter.ai/api/v1`
- LiteLLM: provider `litellm`, `LITELLM_API_KEY` or `LITELLM_BASE_URL`, default base URL `http://127.0.0.1:4000/v1`
- Other OpenAI-compatible gateways: provider `openai_compatible`, `OPENAI_COMPATIBLE_API_KEY` or `OPENAI_COMPATIBLE_BASE_URL`

Research and Tenth Man can enable native search on official providers. `packages/core` exposes a pluggable `SearchProvider`. The current server build uses the mock searcher. `tavily`, `brave`, and `enterprise` are reserved kinds that throw until configured.

Agent prompts default to English. Set the issue locale to `zh-CN` to switch prompts and demo artifacts to Chinese.

### Quick start

Requires [Bun](https://bun.sh) 1.2+.

```bash
bun install
bun run dev
```

- Frontend: http://127.0.0.1:5173
- Backend: http://127.0.0.1:8787 (`PORT` overrides the backend port)

First start seeds the `T0` charter, sample library works, and sample issues:

- `Should the core settlement path move to an event-driven architecture?` — full five-node closure
- `Emergency launch of an unreviewed payment rail` — initiation gate block
- `Library-first review before the settlement rewrite` — research library hits and write-back

You can also start the apps separately:

```bash
bun run dev:server
bun run dev:web
```

Reseed sample data with `bun run seed`.

After a production build, the backend can host the frontend:

```bash
bun run build
bun run start
```

Then open http://127.0.0.1:8787

### Tests

```bash
bun test
```

Current status on this tree: **39 pass, 0 fail** across 11 files.

Coverage includes:

- State-machine flow and reject loops
- Tenth Man ACL isolation (research drafts stay hidden)
- Pass and fail cases for the initiation, evidence, Tenth Man, resolution, and inquiry gates
- Grounds gate: valid library and source citations; empty, placeholder, and missing-work failures
- `T0` charter seeded once with all four articles
- Demo Provider end-to-end issue run and initiation-gate block
- Cost ledger totals
- Nobel library CRUD, category classification, library-first research hits, ingest, and ACL category isolation
- Library governance: immutable revisions, retract-without-delete, human-vs-agent proposals, Red/Yellow flags, resolution citation blocks, Markdown sync, and the auto-trigger switch
- English default locale, with `zh-CN` still available

### Data on disk

- Database: `data/council.sqlite`
- Issue artifacts: `data/issues/<issueId>/` Markdown and JSON, plus `evidence/`
- Library: `data/library/<category>/<workId>/current.md` (and `current.json`, `history.md`, `revisions/`)
- Library index: `data/library/INDEX.md`, `data/library/index/conflicts.md`, `data/library/index/changelog.md`

`data/*.sqlite`, `data/issues`, and `data/library` are gitignored. The tracked placeholder is `data/.gitkeep`.

### UI

- Header: **Issue flow**, **Library**, **Models & roles**, language switch **EN** / **中文**, token and estimated-cost totals
- The canvas shows the five role nodes, live status, and the research / Tenth Man reject edges
- Click a node to open the drawer: ACL, model, artifacts, structured grounds, `L1–L4` sources, gate logs (including the Evidence / Grounds gate), cost, manual advance, reject-and-rerun, council answers, delivery evidence, and the Markdown resolution
- Research drawer shows priority library hits and entries saved in that run
- SSE streams node start, gate results, and status changes
- Library view: Nobel category navigation, search, create/edit, retract, version history, conflicts, Tenth Man suggestion, human resolve, change ledger, Sync Markdown, and the auto-trigger switch
