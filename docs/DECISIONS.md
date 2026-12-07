# Technical Decisions

Status: active  
Last updated: 2026-12-07  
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
small, manually curated source file with provenance, so it stays in the repository.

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
reintroduce generated data into git. The generated model file was removed from git
history before the first push.

**If zero data in the repository is required:** move `benchmarks.json` to a release or
artifact as well, and download it during the build. This is not the current choice
because the benchmark source needs review.

## D6 — Spec index and measured benchmarks are separate

**Decision:** Keep two layers:

1. **Spec index** — derived from models.dev metadata: context, output, price, recency,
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

**Decision:** The spec index uses fixed weights:

| Component | Weight |
| --- | ---: |
| Context window | 24% |
| Max output | 12% |
| Price positioning | 22% |
| Recency | 10% |
| Capabilities | 24% (reasoning 10, tools 6, structured 4, vision 4) |
| Knowledge cutoff | 4% |
| Provider ecosystem | 4% |

Price positioning is a log-scaled proxy for model class, not a claim that expensive
models are better. Value = capability score ÷ blended price, where blended price =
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
