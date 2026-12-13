# Technical Decisions

Status: active  
Last updated: 2026-12-08  
Owner: LLM Rank maintainers

This is a lightweight decision log for choices that are easy to re-litigate. It records
the decision, the reason, the alternatives considered, and the conditions that should
trigger a new review. Add a new dated entry instead of silently changing a decision.

This file records decisions, not live implementation status. For current benchmark
coverage, see `README.md`, `src/data/benchmarks.json` and the adapter code.

## Index

| # | Decision | Status | Date |
| --- | --- | --- | --- |
| D1 | Brand and repository naming | Accepted | 2026-12-07 |
| D2 | React + Vite + TypeScript frontend | Accepted | 2026-12-07 |
| D3 | GitHub Pages hosting, no runtime backend | Accepted | 2026-12-07 |
| D4 | Build-time data refresh via GitHub Actions | Accepted | 2026-12-07 |
| D5 | Generated data is not committed | Accepted | 2026-12-07 |
| D6 | Spec index and measured benchmarks are separate | Accepted | 2026-12-07 |
| D7 | Benchmark sources and coverage policy | Accepted | 2026-12-07 |
| D8 | Scoring and value methodology | Accepted | 2026-12-07 |
| D9 | Open-source and attribution policy | Accepted | 2026-12-07 |
| D10 | Python data pipeline | Accepted | 2026-12-07 |
| D11 | Bilingual UI, Chinese and English | Accepted | 2026-12-07 |
| D12 | Price is excluded from the capability index | Accepted | 2026-12-07 |
| D13 | LMArena is the home capability ladder; spec index is reference | Superseded by D15 | 2026-12-07 |
| D14 | The model universe is models.dev only; old models never re-enter | Accepted | 2026-12-07 |
| D15 | Agent Arena is the home ladder; text arena and effort variants are separate | Accepted | 2026-12-07 |
| D16 | Price ladders rank the highest price first | Accepted | 2026-12-08 |
| D17 | Free-tier listings never set a model's price | Superseded by D18 | 2026-12-08 |
| D18 | Price is the vendor's own list price; value uses the Agent Arena index | Accepted | 2026-12-08 |
| D19 | Breakdown provenance: keep old rows without advancing the date | Accepted | 2026-12-08 |
| D20 | LiveBench overall is a renormalized mean of available suites | Accepted | 2026-12-08 |
| D21 | Duplicate source rows for one effort resolve to the highest score | Accepted | 2026-12-08 |

## D1 — Brand and repository naming

**Decision:** English brand **LLM Rank**, Chinese brand **LLM 天梯榜**, GitHub repo
`llm-rank`.

**Why:** “Ladder” is not idiomatic for an English leaderboard and Chinese readers may
not recognize the English word. “Rank” is short, understandable in both languages, and
matches the product. The ladder metaphor remains a visual design device, not the
English product name.

**Domain:** Not selected yet. `llmrank.com`, `.dev`, `.app` and `.ai` were already
registered at the time of the RDAP check; `llmrank.io` and `llm-rank.dev` were not
found and should be verified at a registrar. The repository name does not block the
domain choice.

**Revisit when:** a domain is purchased or the brand is renamed. Update this file,
`README.md`, `CNAME.example` and the site title together.

## D2 — React + Vite + TypeScript frontend

**Decision:** React 19, Vite, TypeScript. Keep the existing CSS-variable design system
and custom SVG charts. Do not add Tailwind, a component library or Next.js for now.

**Why:** This is a static SPA with filters, sorting, a multi-select comparison, a detail
drawer and URL state. Component boundaries and typed data make those interactions easier
to maintain and review. GitHub Pages needs only static files; SSR and server components
add no value. React has the broadest contributor pool for an open-source project.

**Alternatives:**

- **Vanilla JS** — smallest bundle, but the comparison and benchmark layers would keep
  growing into hand-written DOM state.
- **Vue** — also suitable; not chosen because React was the maintainer preference and
  has the larger contributor pool.
- **Next.js (static export)** — useful only if SSR/SEO for dynamic routes becomes a
  requirement; it adds framework weight for a single-page static data app.

**Revisit when:** the site needs authenticated pages, server-rendered model pages with
SEO, or a component ecosystem that materially reduces maintenance.

## D3 — GitHub Pages hosting, no runtime backend

**Decision:** Deploy the static build to GitHub Pages. No application server, database
or runtime data API in the current architecture.

**Why:** Model metadata changes at batch cadence (daily at most), there is no user data,
and all ranking/filtering happens client-side. A static build is easier to audit, cheap
to host, works offline after load and has no CORS, cold-start or database failure modes.

**Alternatives considered:**

- **Vercel Hobby** — Hobby includes serverless functions (up to 300 s at the time of
  review), daily cron jobs, and Blob storage (1 GB). It is a viable experiment if we
  later need runtime data. It would add a data store, a refresh function, cache headers
  and a front-end loading/error path. It is not adopted now because it does not remove
  work; it moves the pipeline into a serverless runtime.
- **Cloudflare Pages + Workers + R2/KV** — excellent static hosting and storage free
  tiers. The free Workers plan has a 10 ms CPU budget per invocation, which is a poor
  fit for parsing and scoring the ~6.7 MB models.dev payload. It would require a
  TypeScript port and likely the $5/month Workers plan. Not adopted now.

**Revisit when:** updates need to be sub-daily/real-time, the site needs saved/shared
user state, a public API is required, or GitHub Actions becomes unreliable or costly.

## D4 — Build-time data refresh via GitHub Actions

**Decision:** Generate the model snapshot during CI and deploy the resulting static
artifact. Scheduling and code deploys both run the same pipeline.

- `.github/workflows/update-data.yml`: daily `schedule` at 03:17 UTC plus
  `workflow_dispatch`.
- `.github/workflows/deploy.yml`: every push to `main` generates data, builds and deploys.
- `.github/workflows/ci.yml`: pull requests run generation, validation, lint, tests and
  build.

**Why:** The pipeline is a batch job with an external input and a deterministic output.
Running it in CI keeps the result reproducible and avoids shipping a backend just to run
a daily transform. If generation or validation fails, the workflow stops and the last
successful Pages deployment stays live.

**Trade-off:** A code-only push depends on models.dev being reachable at build time.
That is acceptable for now. If it becomes a problem, the deploy workflow can restore the
latest data artifact/release first and fall back to a live sync.

## D5 — Generated data is not committed

**Decision:** `src/data/models.json` is generated and **gitignored**. It is never
committed and there is no data branch. `src/data/benchmarks.json` is different: it is a
small, manually curated source file with provenance, so it stays in the repository. A
weekly scheduled or manual `Refresh data` run commits the refreshed benchmark snapshot
back to `main` after validation; the model snapshot remains a build artifact.

**Why generated data is out of git:**

- The file is ~567 KB and changes on every refresh.
- Data commits create noisy history, merge conflicts and unnecessary review friction.
- The pipeline is deterministic; the snapshot can be rebuilt from public inputs.
- CI can generate it in seconds; the deployed artifact contains it.

**Local behavior:** Run `python3 scripts/sync_models.py` (or `npm run sync:data`) before
`npm run dev` / `npm run build`. `scripts/ensure-data.mjs` fails with a clear message if
the snapshot is missing.

**Rollback/audit:** `update-data.yml` uploads a 30-day `data-snapshot` workflow artifact.
If a longer audit trail is needed, publish snapshots as GitHub Release assets; do not
reintroduce the generated model snapshot into git. The generated model file was removed
from git history before the first push.

**If zero data in the repository is required:** move `benchmarks.json` to a release or
artifact as well, and download it during the build. This is not the current choice
because the benchmark source needs review.

## D6 — Spec index and measured benchmarks are separate

**Decision:** Keep two layers:

1. **Spec index** — derived from models.dev metadata: context, output, recency,
   capability flags, knowledge cutoff, provider coverage.
2. **Measured benchmark** — independent scores with source, date and methodology.

Do not merge benchmark scores into the spec index until coverage and methodology are
good enough. Missing benchmark values render as `—` or `待同步`; they are never treated
as zero.

**Why:** Coverage is sparse and uneven. A single composite score would silently punish
models that have not been tested on a particular leaderboard. Separating the layers makes
the uncertainty visible and keeps the ranking honest.

**Revisit when:** a common benchmark set covers a large share of the ranked models with a
consistent harness. At that point, a composite capability index can be introduced as an
additional view, not a replacement.

## D7 — Benchmark sources and coverage policy

**Decision:** Start with these sources:

| Benchmark | Source | Initial scope (2026-12-07) |
| --- | --- | --- |
| DeepSWE v1.1 | Fireworks Specialized Intelligence Index | top-10 snapshot |
| SWE-bench Verified | SWE-bench | definition + aliases; adapter tracked in code |
| LMArena Elo | LMArena | definition + aliases; adapter tracked in code |
| LiveBench 2.0 | LiveBench | weighted suite mean + suite breakdowns; adapter tracked in code |
| BFCL V4 | Berkeley Function Calling Leaderboard | native FC scaffold only + category breakdowns; adapter tracked in code |

Rules:

- Every score carries `source`, `sourceUrl`, `updated`, `description` and `coverage`.
- Leaderboard display names map to canonical model ids in
  `scripts/benchmark_aliases.json`.
- Do not mix different scaffolds, sampling settings or dataset versions into one number.
- Do not scrape a source at browser runtime. Check terms before adding an automated
  adapter; manual snapshots are acceptable when terms are unclear.
- Attribute sources in `NOTICE` and the UI.

## D8 — Scoring and value methodology

Status: the free-model treatment is superseded by D17 (2026-12-08); the value formula
(spec index ÷ blended price) and the price source are superseded by D18 (2026-12-08).
The spec index itself remains as its own ladder.

**Decision:** The spec index uses fixed weights. Price is excluded (see D12):

| Component | Weight |
| --- | ---: |
| Context window | 30.8% |
| Max output | 15.4% |
| Recency | 12.8% |
| Capabilities | 30.8% (reasoning 12.8, tools 7.7, structured 5.1, vision 5.1) |
| Knowledge cutoff | 5.1% |
| Provider ecosystem | 5.1% |

Value = capability score ÷ blended price, where blended price =
(input × 3 + output) ÷ 4. Value is a percentile rank inside the dataset. Free models use
a $0.05 price floor to avoid division by zero.

**Why:** models.dev does not publish benchmarks or Elo. A transparent, reproducible
spec index is useful for selection and clearly labelled as such. The formula lives in
`scripts/sync_models.py`; the UI explains it in the “榜单说明” modal.

**Revisit when:** the weights stop matching user priorities, or a validated benchmark
index replaces part of the score.

## D9 — Open-source and attribution policy

**Decision:** MIT license. Bilingual README. Keep `NOTICE`, `CONTRIBUTING.md`, CI and
benchmark provenance in the repository. State clearly that the project is not affiliated
with models.dev or any benchmark provider.

**Why:** The project is intended for public contribution and reuse. The data has multiple
owners; attribution and clear terms are part of the product, not an afterthought.

## D10 — Python data pipeline

**Decision:** Keep the data pipeline in Python using only the standard library:
`sync_models.py`, `sync_benchmarks.py`, `validate_data.py`.

**Why:** The transform is a batch job, Python is already used, and the standard library
avoids dependency and supply-chain overhead. It runs in the GitHub Actions runner, not in
the browser or a Worker. If the pipeline moves to a runtime backend, port it to
TypeScript only when that platform makes Python impractical.

## D11 — Bilingual UI, Chinese and English

**Decision:** Ship English and Chinese UI copy. The initial language follows the
browser's ordered preference list (`navigator.languages`), taking the first match among
`zh` and `en`, with English when the browser prefers neither. The header switch applies
immediately and writes the chosen language into the URL hash (`#lang=en` / `#lang=zh`), so
the current view and shared links keep their language; nothing is stored in
`localStorage`. A small inline script in `index.html` sets `<html lang>`, the title and
the description from the same rules before the app renders. All interface text lives in a
typed dictionary in `src/lib/i18n.ts`; benchmark descriptions are localized per benchmark
id. Model names, families and descriptions stay as models.dev provides them.

**Why:** The README, code and benchmark sources are already bilingual in practice, and
many contributors and readers do not read Chinese. A flat, typed dictionary with no
runtime dependency is smaller and simpler than an i18n framework for two locales, and a
unit test enforces key and placeholder parity between languages.

**Alternatives considered:**

- **react-i18next or similar** — adds a dependency, provider setup and test plumbing for
  two locales; no message pluralisation needs justify it yet.
- **Separate builds per locale** — duplicates the static bundle and splits SEO without a
  routing need.
- **Machine-translated model descriptions** — would mix unverified marketing copy into a
  data page that otherwise only presents sourced fields.

**Revisit when:** a third locale or right-to-left language is added, copy volume outgrows
a single dictionary, or pages need locale-specific routes for SEO.

## D12 — Price is excluded from the capability index

Status: the price-ladder ordering is superseded by D16 (2026-12-08).

**Decision:** Price does not enter the spec index. The index keeps context, output,
recency, capability flags, knowledge cutoff and provider ecosystem, with the old weights
rescaled to 100. Price has its own ladder, ranked by blended price with the cheapest
first. Value (capability score ÷ blended price) stays as a separate view: at equal
capability the cheaper model ranks higher.

**Why:** Vendors set prices, so a price term rewards positioning rather than capability —
an expensive flagship could top the table on price alone. Keeping price in its own ladder
makes the cost dimension explicit without contaminating the capability order.

**Revisit when:** price becomes a reliable, comparable signal of capability (it is not),
or the ladder needs a combined cost-efficiency view beyond the existing value percentile.

## D13 — LMArena is the home capability ladder; spec index is reference

Status: superseded by D15 (2026-12-07).

**Decision:** The home view ranks by LMArena Elo only — the text arena of blind human
preference. Only models with an LMArena score are listed. DeepSWE v1.1, SWE-bench
Verified, LiveBench 2.0 and BFCL V4 stay in the model detail as supporting evidence;
they are too sparse to share the main ranking. The spec index is a reference tab, not
the default, and is labelled non-measured. No cross-benchmark composite is built.

**Why:** We evaluated the broader aggregators. Artificial Analysis tracks around 715
models but publishes no public API or dataset for its index. llm-stats/ZeroEval exposes
636 models and 800+ benchmarks under a permissive attribution licence, but almost all
of those scores are self-reported — 266 of 269 GPQA entries and 125 of 125 SWE-bench
Verified entries — not independently measured. benchmark-radar is a metadata aggregator
under CC BY-NC-SA, which is not compatible with MIT redistribution. LMArena is the
broadest public source whose scores are independently measured. The other open
benchmarks cover 10–42 models each, so mixing them into the main ladder would either
drop most models or invent missing scores. Correctness over completeness: no data,
no rank.

**Revisit when:** an independently measured, openly licensed benchmark covers a large
share of the ranked models; then it can join or replace LMArena as the home ladder.

## D14 — The model universe is models.dev only; old models never re-enter

**Decision:** The ladder only ever contains models listed in the current models.dev
snapshot. Benchmark adapters may attach scores to those models, but they may not add
models. A model that models.dev no longer lists is never reintroduced from LMArena or
any other leaderboard, even when a score for it still exists. No manual or backfilled
model rows. LMArena reasoning-effort rows are configurations of a canonical model, not
new models: every entry must resolve to a models.dev id (D15).

**Why:** LMArena's current snapshot has 427 text rows (392 base models), but only 211
are in models.dev. The rest are older or untracked SKUs. Adding them would raise
nominal coverage while showing `—` for price, context and capabilities, and would mix
an open-ended historical arena into a current-model ladder. Keeping the universe to
models.dev keeps identity, pricing and specs consistent across every view. The rule is
enforced: benchmark scores for ids outside the snapshot fail `validate_data.py`, and a
unit test asserts it.

**Revisit when:** models.dev stops being the spec source, or the project intentionally
ships a separate historical/archive ladder with its own catalogue.

## D15 — Agent Arena is the home ladder; text arena and effort variants are separate

**Decision:** The home view ranks by LMArena's Agent Arena capability index
(`agent_capability`, overall). The text arena keeps its own ladder on a separate tab.
The Agent board also has Overall / Coding / Work / Chat domain views driven by the
same `agent_capability` categories, exposed as a secondary switch rather than more
top-level tabs. Both LMArena ladders keep one row per reasoning-effort configuration
(`Max`, `xHigh`, `High`, `Medium`, `Low`, `Thinking`, …), and the Agent Arena row also
shows median cost per task from the `agent` config. LMArena category scores
(chat/code/work for Agent Arena; coding/math/etc. for text) are shown in the detail
drawer.

**Why:** Agent Arena measures whether a model can complete real agentic work; the text
arena measures blind human preference on open chat. Those are different capabilities,
so folding them into one number would mislead. The official Agent Arena leaderboard
already publishes one row per reasoning effort, and those configurations can differ by
tens of index points; collapsing them to one row hides a real choice. LMArena's public
dataset provides the index, the effort rows and cost per task, so the ladder can match
the official view without scraping. Variant rows are configurations of a canonical
models.dev model, not new models: each entry still resolves to a models.dev id, and
D14's universe rule is unchanged.

**Alternatives considered:** Keeping one preferred configuration per model (the old
`variant_rank` behaviour) — simpler, but it hides the effort/cost trade-off the official
board exposes. Mixing Agent Arena and text Elo into a composite — rejected for the same
reason as D13: different measurements are not interchangeable.

**Revisit when:** LMArena changes the Agent Arena index methodology or stops publishing
the data in the Hugging Face dataset; or a different independently measured agentic
benchmark covers a large share of the model universe.

## D16 — Price ladders rank the highest price first (2026-12-08)

**Decision:** The blended price ladder and the input/output price tabs sort by price
descending: rank 1 is the most expensive model, and the ladder bar grows with price, so a
longer bar means more expensive. This replaces the cheapest-first order from D12. Price
still sits on its own ladder and never enters the capability ranking.

**Why:** Rank and bar should point the same way. Cheapest-first put the longest bar on
the cheapest model while listing it first, so the ladder read as descending when every
other tab reads as ascending strength. Ranking highest-first keeps position and bar
length aligned across tabs, and a price board is normally read from the top.

**Alternatives considered:** Keeping cheapest-first with an inverted bar (current
behaviour) — visually contradictory. Making the price ladder a cost-efficiency board
instead — that is what Value already covers.

**Revisit when:** users want a cheapest-first default, or the toolbar order toggle makes
the default order less important.

## D17 — Free-tier listings never set a model's price; free models leave the value rank (2026-12-08)

Status: superseded by D18 (2026-12-08). The fallback for a model with no paid listing
still holds, but "paid listing" now means a first-party listing.

**Decision:** A model's price comes from one paid provider listing. Free-tier SKUs
(`:free` ids, "(free)" names) and first-party trial endpoints are ignored while any paid
listing exists for the same canonical model; specs still come from the representative
listing. A model with no paid listing keeps $0 and shows as free on the price ladder.
The value percentile is computed over paid models only: free and unpriced models carry
`value: null` and do not appear on the value ladder.

**Why:** models.dev lists free tiers next to paid channels. The representative picker
counted a 0/0 listing as complete and let provider priority or a newer timestamp decide,
so paid models such as Beam, Particle-1 and Gemma 4 31B were labelled $0. The $0.05 floor
then made every free row a ~20× outlier, and 25 of the top 30 value rows were free tiers.
A per-dollar rank is not comparable to a rate-limited free tier, and those rows crowded
paid models out of the ladder.

**Alternatives considered:** Keeping the floor and only fixing the price picker — leaves
genuine free tiers saturating the top. Giving free models a value of 100 — still takes
the top and hides that they are not on the same scale.

**Revisit when:** models.dev publishes enough pricing detail to separate free trials from
free list prices, or the value view gains a separate free-tier section.

## D18 — Price is the vendor's own list price; value uses the Agent Arena index (2026-12-08)

**Decision:** A model's price comes only from the vendor's own current listing in
models.dev: the provider whose id matches the lab, or a mapped first-party platform in
`FIRST_PARTY_ALIASES` (volcengine/byteplus for ByteDance, tencent-tokenhub for Tencent,
azure for Microsoft, amazon-bedrock for Amazon, watsonx for IBM, huawei-maas for Huawei,
google-vertex for Google, longcat for Meituan, subq for Subquadratic, bailing for
InclusionAI, zai for Zhipu, and a few small labs). Third-party resellers never set the
price.

- A vendor listing marked `deprecated` is not a current price. The model keeps its specs
  and benchmark rows but carries `blend: null` and stays off the price and value ladders.
- A vendor listing that charges 0/0 is an official free endpoint, so the model shows as
  Free at $0 and stays out of the value rank, which needs a positive price.
- When a vendor lists several SKUs under one canonical model, the listing whose id or
  display name matches the canonical model wins, so a "Contributor" or regional variant
  cannot set the price. Specs still come from the lab's own representative listing;
  first-party aliases never change specs, names or the spec score.

Value = LMArena Agent Arena overall index ÷ that first-party blended price. The spec
reference index no longer enters the value formula; it stays as its own ladder and as
detail-page evidence. The value percentile is computed in `src/data/index.ts` from
`models.json` + `benchmarks.json`, so it is not stored in the generated snapshot. Arena
effort variants get their own value from their own score, measured against the canonical
model pool.

**Why:** The previous price picker took the first paid listing by provider priority, which
compared different marketplaces model to model. A dated DeepSeek model was priced from
OpenRouter at $0.06/$0.18 while its newer replacement was priced from DeepSeek's own
listing at $0.15/$0.60, so the newer, stronger model ranked 88th and the older one 7th —
a 4× difference in denominator, not in value. First-party prices are the vendor's stated
list price, are comparable across models, and do not depend on which reseller happens to
be listed first. Arena Agent also replaces the spec index as the numerator because the
spec index barely rewards a newer model: context and output saturate, and four months of
recency is worth about one point out of 100.

**Alternatives considered:** Cheapest paid listing across all providers — sensitive to
promotional reseller pricing and to whichever marketplace is listed first. Median across
providers — more representative but still mixes channels. Keeping the spec index as the
numerator — the ranking then measures spec-per-dollar, which is what caused the original
misread.

**Revisit when:** models.dev adds direct API entries for the labs currently behind an
alias, a lab starts publishing list prices that differ by region, or Arena Agent coverage
grows enough to rank most of the model universe.

## D19 — Breakdown provenance: keep old rows without advancing the date (2026-12-08)

Status: Accepted

**Context:** An adapter can parse model-level scores while failing to parse the
per-category breakdown (a changed table, a missing suite, a partial response). The
snapshot merge keeps the previous breakdown rows in that case, and `--force` lets the
refresh write the rest of the result anyway. Previously the benchmark's `updated` date
advanced with the new scores, so old category rows appeared freshly refreshed.

**Decision:** A refresh that parses no breakdown rows while old rows exist is refused by
the refresh guard. With `--force`, the old breakdown rows are kept and the benchmark's
`updated` date is **not** advanced; model scores and coverage still update normally. A
warning names the kept row count. Per-table provenance fields (for example a separate
`breakdownUpdated`) are a documented follow-up option, not part of the snapshot today.

**Why:** The date is the only provenance signal the UI shows for a benchmark. Advancing
it over retained rows claims a freshness the data does not have; leaving it unchanged
makes the stale categories visible and keeps the review honest.

**Alternatives considered:** Advance `updated` and warn — rejected because the warning is
not visible on the site. Drop the old breakdown rows — loses evidence the source may
still stand behind. Add `breakdownUpdated` now — deferred to avoid a schema change until
a source actually needs independent dates.

**Revisit when:** a source regularly updates scores and categories on different
schedules, or the UI gains room to show per-table provenance.

## D20 — LiveBench overall is a renormalized mean of available suites (2026-12-08)

Status: Accepted

**Context:** LiveBench publishes per-suite scores and release-specific weights, and some
models are missing one or more suites at a given release.

**Decision:** The overall score is the weighted mean of the suites that both the model
and the release provide, using the release's own weights and renormalizing over the
available weight. Missing suites are not imputed, zero-filled or borrowed from an older
release.

**Why:** Renormalizing uses only measured facts and lets a partially covered model keep a
comparable score on the suites it was tested on. Zero-filling would punish missing data
as if it were a failed score; requiring every suite would drop most models.

**Alternatives considered:** Treat missing suites as zero — misleading rank penalty.
Require a complete suite set — loses coverage. Freeze a historical suite list — the
release weights and suite set change upstream.

**Revisit when:** LiveBench changes its suite set or weights, or missing suites become
common enough that the renormalized score stops being comparable across models.

## D21 — Duplicate source rows for one effort resolve to the highest score (2026-12-08)

Status: Accepted

**Context:** A leaderboard can list the same model and reasoning effort more than once,
for example after a retest or under a slightly different display name.

**Decision:** Rows are grouped by canonical model and effort label, and one row wins:
alias-resolved rows first, then preferred variant, then the highest score, then the
newest date. The highest score therefore wins before the date tie-break.

**Why:** A lower duplicate is usually a stale or mislabeled retest, and taking the maximum
keeps the ranking independent of row order in the source file.

**Alternatives considered:** Newest row only — chases one-off noisy retests. Average the
duplicates — invents a score the source never published. First row — order-dependent.

**Revisit when:** duplicate rows at the source become systematic enough to bias a model,
or the source starts publishing an explicit dedupe key.

## Revisit triggers

Open a new decision entry when any of these become true:

- Data must update more than once per day, or users expect real-time freshness.
- Benchmark coverage is broad and methodologically consistent enough for a composite
  capability score.
- The site needs accounts, saved comparisons, comments or a public API.
- GitHub Actions minutes, reliability or Pages limits become a real constraint.
- The models.dev payload or benchmark snapshots outgrow the build artifact limits.
- A custom domain is purchased (update D1, README, CNAME and metadata).
- A source’s terms change, or a benchmark provider objects to redistribution.
- Dependabot, an audit or repository policy requires pinned GitHub Action SHAs; the
  workflows currently track major version tags.

## Alternatives not chosen (summary)

| Alternative | Why not now |
| --- | --- |
| Next.js / SSR | No server-rendered routes or auth; static SPA is enough |
| Vanilla JS | Comparison, filters and benchmark state would be hard to maintain |
| Vercel Hobby runtime data | Adds Blob, cron function, cache and loading/error paths; not less work |
| Cloudflare Workers free runtime | 10 ms CPU is too tight for the 6.7 MB pipeline; TS port and likely $5/mo |
| Commit generated data | Noisy history and merge conflicts; CI can rebuild deterministically |
| Data branch | Still repository data; artifact/release is cleaner |
| Scrape benchmarks at runtime | Terms, CORS and stability risks; static snapshots are auditable |
| One composite capability score | Sparse and incomparable coverage; misleading until harmonised |
