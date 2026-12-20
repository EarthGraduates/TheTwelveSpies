English | [简体中文](./README.zh-CN.md)

# TheTwelveSpies

TheTwelveSpies is a decision-governance workbench for high-stakes enterprise, regulatory, and system-architecture choices. Humans define the council. Specialized roles deliberate under isolation. Deterministic code gates refuse any artifact that cannot show its grounds.

This repository is currently an early attempt at this concept, and we welcome more people to join and build it together. It is a single-node MVP: Bun, Hono, React Flow, SQLite, a governed knowledge library, a seeded `T0` Library Charter, and six zero-model-cost hard gates. Without an API key, the Demo Provider still runs the full flow, including gate blocks and a simulated cost ledger.

I hope this idea spreads as widely as possible—please do not sell or commercialize this project.

The default language is **English**. The workbench header can switch to **中文**. The choice is stored in `localStorage` and backend settings.

## Workbench Preview

These screenshots are from the live English workbench on the seeded Demo Provider data. They show the human-owned council loop, the Grounds gate, and the constitutional library.

![Five-node council canvas for a closed settlement issue, with Passed status on proposal, research, Tenth Man, prototype, and inquiry, plus the header token and cost ledger](./docs/screenshots/01-council-canvas.png)

The canvas keeps the five-node topology inspectable while an issue runs: `proposal` → `research` → `tenth_man` → `prototype` → `inquiry`. Node status, reject edges, and the token/cost summary stay visible so a human can steer the loop.

![Prototype Officer drawer showing structured Grounds / Evidence citations to the T0 Charter and an L1 source, with the Resolution gate and Evidence / Grounds gate passing](./docs/screenshots/02-grounds-and-gates.png)

Opening a node exposes the artifact, its structured **Grounds / Evidence** citations, and the hard-gate log. A stage advances only when the stage gate and the Evidence / Grounds gate both pass.

![Library view with the pinned T0 Library Charter, Nobel Prize categories, and the Auto-trigger Council workflow on Markdown edit switch turned off](./docs/screenshots/03-library-t0-charter.png)

The Library pins the cross-domain `T0` charter (`lib-t0-charter`, Articles I–IV) above the six Nobel categories. **Auto-trigger Council workflow on Markdown edit** stays off by default, so a human edit does not start a council run until someone opts in.

![Library governance detail for a T2 work flagged proposed, with immutable revision diffs and an open human-versus-agent conflict awaiting a human ruling](./docs/screenshots/04-library-governance-conflicts.png)

Governance detail shows authority tiers, signal flags, and immutable revision history. When an agent write-back cannot overwrite a human revision, the Conflicts panel keeps the ruling with a human after any Tenth Man suggestion.

## The decision-layer vacuum

Today the industry has increasingly strong tools for the **implementation / execution layer**, and almost nothing for the **decision layer**.

Engineering constraint toolkits — `pstack` skills are a clear example — are genuinely valuable at constraining execution. They bake architectural boundaries, lint rules, and verification gates into the codebase so coding agents cannot silently drift. That work matters. It is also the wrong layer for the decisions that precede the code.

**Execution constraints ≠ decision governance.**

A lint rule can stop a forbidden import. A verification gate can fail a broken test. Neither can answer who was allowed to decide, on what verifiable rationale, under what adversarial scrutiny. Auditing a diff after the fact is already too late for an architecture cutover, a regulatory launch, or a business-critical operating change. The decision hierarchy — who proposes, who gathers evidence, who is obligated to dissent, who signs, who rechecks delivery — remains ungoverned.

TheTwelveSpies exists to govern that layer. It pulls critical decisions out of opaque meeting rooms and out of single black-box agents, and puts them into a transparent, auditable, steerable loop.

## Why agents must not design their own governance

Current models are not trained for genuine adversarial collaboration. Hand them workflow authority and they default to **lazy rubber-stamping**: polite consensus, sycophantic validation, hidden assumptions. Left alone, they recreate **corporate bureaucracy at machine speed**.

That is why **humans must own and define the workflow**. Agents execute roles inside a topology they did not invent. The five-node council, the reject paths, the Context ACLs, the hard gates, and the charter are human-authored constraints. Prompt politeness is not a control.

## Scope: what is worth serious tokens

TheTwelveSpies is built for **high-stakes enterprise, regulatory, and complex system-architecture decisions** that are genuinely worth spending serious tokens to get right.

It is the wrong instrument for trivial choices: slide copy, color palettes, quick one-off scripts. Those do not need a five-role council, a Tenth Man, or a constitutional library. Spending a council run on them wastes tokens and trains the wrong habit.

Use the council when a wrong resolution would be expensive to unwind: a settlement-path rewrite, an unreviewed payment rail, a compliance boundary, a cross-team architecture commitment. The seeded sample issues are written at that altitude.

## Methodological lineage

Two traditions sit under the implementation.

**The Twelve Spies and the Tenth Man.** When nine agree on a conclusion, the tenth is obligated to investigate from the opposite side. Institutionalized dissent is a duty, not a personality trait. Consensus is treated as a hypothesis that still has to survive attack.

**Qian Xuesen's systems engineering.** *Engineering Cybernetics* (`《工程控制论》`), *On Systems Engineering* (`《论系统工程》`), the **Overall Design Department** (`总体设计部`), and **Metasynthesis** (`从定性到定量综合集成法`) argue that a complex engineering system needs an independent overall-design and deliberation body. Qualitative judgment and quantitative modeling cross-validate each other. Only then does an executable resolution go to downstream execution teams. The council is that body: proposal as overall design, research as evidence, Tenth Man as reverse verification, prototype as qualitative-to-quantitative accounting, inquiry as negative feedback before closure.

## Five design invariants

Every mechanism below exists to enforce one of these invariants. If a feature cannot be traced to one of them, it does not belong in the council.

### 1. Human-defined, steerable workflow

Humans define the five-stage topology:

`proposal` → `research` → `tenth_man` → `prototype` → `inquiry`

The state machine in `packages/core/src/state-machine.ts` owns the legal transitions. After the Tenth Man report, the issue waits in `awaiting_council` until a human council answers every challenge. After a passing resolution, it waits in `awaiting_delivery` until evidence paths are submitted. Manual reject loops back along an explicit path and resets later nodes to `idle`.

The React Flow canvas and SSE stream (`/api/issues/:id/events`) make the loop inspectable while it runs. A human can open any node, read the ACL and artifacts, advance, reject and rerun, answer the Tenth Man, or submit delivery evidence. The workflow stays steerable at every node.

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

A failed gate keeps the issue on the current node with status `blocked`. The canvas currently draws the research and Tenth Man reject edges; the state machine also supports reject from `proposal`, `prototype`, and `inquiry`.

### 2. Authority split across models and agents

No single agent owns the full picture. Each role has one responsibility, its own Context ACL, and its own provider and model. Quality and cost can be tuned per role, on official APIs or through OpenRouter / LiteLLM / OpenAI-compatible gateways.

Default Context ACLs in `packages/core/src/acl.ts`:

| Role | Responsibility | Readable artifacts | Tools | Library |
| --- | --- | --- | --- | --- |
| `proposal` Proposal Officer | Overall design: converge the raw demand into an issue card with goal, scope boundary, out-of-scope list, enterprise alignment, and 3–7 falsifiable hypotheses, each with `falsifyIf`. | `raw_demand` | none | `none` |
| `research` Research Officer | Gather graded evidence, cross-check key facts, record unverified boundaries, and write the majority report. Also writes an internal `research_draft`. | `raw_demand`, `issue_card` | `web_search`, `native_search` | `write`, all six categories |
| `tenth_man` Tenth Man | Reverse-verify the majority: challenge consensus, recheck vetoes for missed compromises, and state overall dissent. | `issue_card`, `majority_report` | `web_search`, `native_search` | `read`, all six categories |
| `prototype` Prototype Officer | Push qualitative judgment into quantitative notes and an executable resolution: conclusion, do / do-not lists, unverified boundaries, acceptance criteria, assignees. | `issue_card`, `majority_report`, `tenth_man_report`, `council_responses` | `calculator` | `read`, all six categories |
| `inquiry` Inquiry Officer | Recheck the resolution, acceptance criteria, delivery evidence, and every Tenth Man risk. Recommend closure only when every check passes. | `issue_card`, `resolution`, `tenth_man_report`, `delivery_evidence` | `read_evidence` | `read`, all six categories |

Context is assembled from the role whitelist. A role never receives artifacts outside that list. The same agent therefore cannot both author the evidence and issue the verdict.

**Research and the library.** Before research runs, the orchestrator classifies the issue into a Nobel category, searches the library, and injects hits as priority context. After research, verified findings that are not `L4`-only are written back. The majority report records `libraryHits` and `librarySaved` (`created`, `updated`, or `proposed`).

### 3. Mandatory explicit rationale and verifiable grounds

Every stage output and the final resolution must emit structured `grounds`. Each ground needs a concrete note and one of:

- a library `workId` that exists in the catalog, plus `revisionId` when the citation names a specific revision
- an external `L1–L4` authoritative URL (`http`/`https`)
- a concrete verification artifact path

Zod schemas require a non-empty `grounds` array on `issue_card`, `majority_report`, `tenth_man_report`, `resolution`, and `inquiry_report`. The Grounds gate then checks that the citations are real. Missing grounds, placeholder notes or URLs (`tbd`, `todo`, `n/a`, `none`, `placeholder`, `unknown`, `待补充`, `无`), non-existent library works, and non-existent revision IDs all fail.

Six zero-model-cost deterministic code gates enforce the loop. A stage advances only when its stage gate **and** the Grounds gate both pass. The system never relies on prompt politeness alone.

**Initiation gate (`initiation`)** — after `proposal`. Requires a structured issue card with a goal, a scope boundary, and 3–7 falsifiable hypotheses. Each hypothesis needs a statement and a `falsifyIf` condition.

**Evidence gate (`evidence`)** — after `research`. Requires key facts, key conclusions, and an unverified-boundary list. Key facts need at least two independent publishers and cannot rest on `L4` alone. A key conclusion that cites only `L4`, or that has no valid source, fails the gate. Other cross-check gaps return `pending`, which the orchestrator treats as a block.

**Grounds gate (`grounds`)** — after every stage output listed above, including the final resolution.

**Tenth Man gate (`tenth_man`)** — the report must raise at least one challenge and include overall dissent. The council must answer every challenge with `adopt` or `reject` and a reason. The same gate is rechecked before a resolution can pass.

**Resolution gate (`resolution`)** — after `prototype`. Requires a conclusion, a do-not list, unverified boundaries, at least one testable acceptance criterion (`metric` + `threshold`), and assignees. Citations of Red-flagged library works (`flag: negative`, or status other than `active`) and unresolved Yellow-flagged works (`flag: disputed`) are blocked. A resolution that proposes a silent breach without Article III procedure is also blocked under the `T0` Charter.

**Inquiry gate (`inquiry`)** — requires a real evidence path, item-by-item acceptance checks, a response to every Tenth Man risk, and a `pass` verdict.

Source credibility is graded `L1–L4`:

| Tier | Sources | Use |
| --- | --- | --- |
| `L1` | Government rules, official standards, filings, primary official documents | Highest credibility |
| `L2` | Authoritative press, papers, top institutions | Strong secondary evidence |
| `L3` | Specialist media, first-hand tests | Supporting evidence |
| `L4` | Social media and rumor | Lead only; never a conclusion |

### 4. Institutionalized dissent inside the loop

The Tenth Man exists to break consensus before anyone signs off. The role is structurally isolated from raw research drafts. Assembly gives it only the issue card and the majority report. `research_draft` is excluded. The assembler asserts that research internal notes, raw search logs, discarded leads, and the `research_draft` field do not appear in the serialized context. After the model returns, the orchestrator also rejects a Tenth Man artifact that contains the research internal notes.

The Tenth Man attacks in both directions: fatal blind spots in what the majority accepted, and missed engineering or commercial compromises inside what the majority vetoed. The council must then adopt or reject each challenge, with a reason. Inquiry later rechecks every Tenth Man risk against delivery evidence.

### 5. Constitutional institutional memory

Decisions should not start from amnesia, and agents should not silently rewrite institutional truth. The knowledge library is the council's memory: searchable before research, writable only under governance, and citable only when the work is still in good standing.

#### Foundational `T0` Library Charter

On first start the library seeds **`lib-t0-charter`** (revision `lib-t0-charter-r0001`). It is the substantive root of authority tier `T0`, above all six Nobel domains. Scope is `global`, speciality is `general`, source level is `L1`, and the work is stored in the `peace` category with tags covering every Nobel domain. Restarts do not duplicate it.

The charter is derived from the logical preconditions of any rational cooperation. It applies equally to humans, organizations, and AI agents.

**Article I — Minima Moralia (Foundational Moral Floor for Rational Cooperation).** The cooperational floor. Agreements must be kept (*pacta sunt servanda*). Ratified resolutions and baseline facts may not be silently altered. Sources must remain traceable.

**Article II — Negative Duties from Vulnerability & Interdependence.** Do no unjustified harm. Do not arbitrarily strip the conditions of cooperation. Article II is the Red Flag trigger and the veto criterion for the Tenth Man and the Resolution gate.

**Article III — Procedural Justice.** Equal standing in deliberation. No one-sided listening (*audi alteram partem*). A duty to give reasons. Full accountability through immutable audit trails of human edits and agent runs.

**Article IV — Inter-Principle Conflict Rule.** When keeping an agreement collides with preventing serious harm, performance may be suspended under Article II **only** through Article III's public, reasoned, audited re-vote or ratification. Silent breach is forbidden.

The Library view pins the charter at the top of the entry list.

#### Orthogonal dual-axis governance and indexing

The library is partitioned by the six Nobel Prize domains:

`physics`, `chemistry`, `physiology_medicine`, `literature`, `peace`, `economics`

That domain axis is crossed with **Authority Tiers (`T0–T4`)**, analogous to legal hierarchy (Constitution → Statutes → Regulations → Standards → Working Notes):

| Tier | Role in the library |
| --- | --- |
| `T0` | Foundational charter |
| `T1` | Highest ordinary authority below the charter |
| `T2` | Default for `L1` and `L2` sources |
| `T3` | Default for `L3` sources |
| `T4` | Default for `L4` sources; working notes |

Each work also carries `scope`, a general-vs-special marker (`speciality`: `general` / `special`), an issuer, and an `L1–L4` source level. Conflict detection applies `lex_superior`, `lex_posterior`, and `lex_specialis`. A new general rule that conflicts with an older special rule from the same issuer stays open for human adjudication.

Each library item is a permanent `Work` plus immutable `Revision` records. Content hashes and a hash-chained change ledger record create, revise, propose, accept/reject proposal, supersede, retract, flag, resolve conflict, tier change, and `markdown_sync`. Delete in the UI is a retraction: status becomes `retracted`, the flag becomes Red, and history is preserved. Every council task can record a Change Manifest (`libraryHits`, `librarySaved`, and per-issue `taskChanges` with revision diffs).

Agent write-backs cannot overwrite human edits. A human edit locks the work (`humanLocked`). A later agent write opens a pending proposal, raises a `human_vs_agent` conflict, and logs the attempt. The Tenth Man may record a suggestion (`POST /api/library/conflicts/:id/suggest`). A human confirms the final ruling (`POST /api/library/conflicts/:id/resolve`).

| Flag | Code value | Meaning |
| --- | --- | --- |
| Red | `negative` | Retracted, superseded, or overridden by a higher tier |
| Yellow | `disputed` | Unresolved open conflict |
| Orange | `risk` | A depended-on work is invalid |
| Blue | `proposed` | Pending agent proposal |

The Resolution gate blocks citations of Red-flagged works and unresolved Yellow-flagged works.

Library files export under `data/library/<category>/<workId>/`:

- `current.md` — editable current revision
- `current.json` — work + current revision
- `history.md` — revision list with diffs
- `revisions/rNNNN.md` — immutable revision snapshots

Users can edit `current.md` and sync it back as a human revision (`markdown_sync`) through **Sync Markdown**, `POST /api/library/sync-markdown`, or the file watcher on `data/library/**/current.md`.

**Auto-trigger Council workflow on Markdown edit** is **OFF by default**, so a human edit does not burn tokens until someone explicitly opts in. When off, sync only creates a new human revision. When on, a Markdown edit that changes title, summary, or body creates the revision and starts a full five-node Council run titled `Markdown edit review: <work title>`.

The library also seeds one sample work per Nobel domain (`lib-physics-clock`, `lib-chem-battery`, `lib-med-evidence`, `lib-lit-terms`, `lib-peace-compliance`, `lib-econ-dual-run`, `lib-econ-audit`).

## Repository layout and runtime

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

## Model configuration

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

## Quick start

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

## Tests

```bash
bun test
```

Current status on this tree: **39 pass, 0 fail** across 11 files.

Coverage includes state-machine flow and reject loops; Tenth Man ACL isolation; pass and fail cases for the initiation, evidence, Tenth Man, resolution, and inquiry gates; Grounds gate failures for empty, placeholder, and missing-work citations; one-time `T0` charter seeding; Demo Provider end-to-end runs; cost ledger totals; Nobel library CRUD, library-first research, and ACL category isolation; library governance including Markdown sync and the auto-trigger switch; and English as the default locale, with `zh-CN` still available.

## Data on disk

- Database: `data/council.sqlite`
- Issue artifacts: `data/issues/<issueId>/` Markdown and JSON, plus `evidence/`
- Library: `data/library/<category>/<workId>/current.md` (and `current.json`, `history.md`, `revisions/`)
- Library index: `data/library/INDEX.md`, `data/library/index/conflicts.md`, `data/library/index/changelog.md`

`data/*.sqlite`, `data/issues`, and `data/library` are gitignored. The tracked placeholder is `data/.gitkeep`.

## Workbench

- Header: **Issue flow**, **Library**, **Models & roles**, language switch **EN** / **中文**, token and estimated-cost totals
- The canvas shows the five role nodes, live status, and the research / Tenth Man reject edges
- Click a node to open the drawer: ACL, model, artifacts, structured grounds, `L1–L4` sources, gate logs (including the Evidence / Grounds gate), cost, manual advance, reject-and-rerun, council answers, delivery evidence, and the Markdown resolution
- Research drawer shows priority library hits and entries saved in that run
- SSE streams node start, gate results, and status changes
- Library view: Nobel category navigation, search, create/edit, retract, version history, conflicts, Tenth Man suggestion, human resolve, change ledger, Sync Markdown, and the auto-trigger switch

## License

This repository uses a dual-scope license split.

- **Source code** is licensed under the [PolyForm Noncommercial License 1.0.0](./LICENSE) (`PolyForm-Noncommercial-1.0.0`). Noncommercial use, modification, and sharing are welcome. Commercial use and commercial resale are prohibited.
- **Documentation, methodology, and the `T0` Charter** — including `README.md`, `README.zh-CN.md`, and charter/governance docs — are licensed under [CC BY-NC-SA 4.0](./docs/LICENSE-DOCS.md) (`CC-BY-NC-SA-4.0`). Attribution is required, use is noncommercial only, and adaptations must share alike.
