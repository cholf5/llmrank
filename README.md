# LLM Rank

Open-source LLM leaderboard and comparison, built on [models.dev](https://models.dev) specs plus independent benchmark data. The Chinese name is **LLM 天梯榜**.

> Measured benchmarks are the capability ladder; specs are not capability. LLM Rank ranks by real leaderboard scores, keeps the spec index as a reference, and hides models without measured data instead of inventing a score.

Architecture decisions are recorded in [docs/DECISIONS.md](docs/DECISIONS.md).

## Data principles

- **models.dev is the only model universe.** The ladder contains exactly the models in
  the current models.dev snapshot. Leaderboards may attach scores to those models, but
  they never add models.
- **Old models never come back.** If models.dev no longer lists a model, it stays off the
  ladder even when an arena or benchmark still has a score for it. No manual, backfilled
  or leaderboard-only rows.
- **No invented scores.** A missing benchmark is shown as `—` or omitted; it is never
  filled with an estimate or a cross-scaffold average.
- **Correctness over completeness.** The home capability ladder uses one independently
  measured source (LMArena Agent Arena) and hides models without a score rather than
  ranking them on a proxy. The text arena has its own ladder instead of being mixed in.

## Features

- **Agent Arena ladder (home)** — LMArena's Agent Arena capability index, with Overall / Coding / Work / Chat domain views, one row per reasoning effort (`Max`, `xHigh`, `High`, …) and median cost per task. Only configurations with an index score are listed.
- **Text arena ladder** — LMArena's text arena Elo (blind human preference on open chat) on its own tab, also one row per reasoning effort.
- **Reference views** — spec index (T0–T5), value (S–D) and a separate price ladder, plus context, output, input price, output price, release date and provider coverage.
- **Measured data** — DeepSWE v1.1, SWE-bench Verified, LiveBench 2.0 and BFCL V4 appear in the detail drawer as supporting evidence; each keeps its own scale and coverage. Agent Arena has Overall / Coding / Work / Chat views; the text arena is broken out by coding, math, hard prompts, instruction following, creative writing and Chinese; LiveBench and BFCL expose their suite breakdowns too. Scores are refreshed by source adapters where the source allows it.
- **Filters** — lab, blended price band, reasoning / tools / vision / open weights, measured-data-only, and keyword search.
- **Compare up to 4 models** — radar profile, benchmark row, best-value highlighting and deltas against a reference model.
- **Detail drawer** — score composition, specs, benchmark provenance, coverage count, modalities and capabilities.
- **Shareable state** — metric, lab, query, price band, capability filters, measured-only and selected models live in the URL hash.
- **Bilingual UI** — defaults to the browser language (Chinese or English), with a header switch. `#lang=en` / `#lang=zh` overrides it for a link.
- **Static by design** — no backend, no database, deployable to GitHub Pages or any static host.

## Quick start

```bash
npm ci
python3 scripts/sync_models.py   # generated file, gitignored
npm run dev                     # http://localhost:5173
npm run build                   # dist/
npm test
npm run lint
```

`python3 scripts/sync_models.py` is needed for a fresh clone because the generated
model snapshot is intentionally not committed. `npm run sync:data` runs the full
model + benchmark pipeline and validators. `npm run dev` / `npm run build` fail with
a clear message if the snapshot is missing.

Python 3.10+ is required only for data scripts. They use the standard library.

## Data

```
src/data/models.json       generated from models.dev/api.json (gitignored)
src/data/benchmarks.json   benchmark definitions + curated scores (source, committed)
scripts/sync_models.py     fetch, dedupe, score and write models.json
scripts/sync_benchmarks.py validate, refresh and merge benchmark scores
scripts/benchmark_aliases.json  leaderboard names mapped to canonical model ids
scripts/benchmark_unmapped.json reviewed source names with no canonical model
scripts/validate_data.py   schema and cross-reference checks
scripts/ensure-data.mjs    friendly local predev/prebuild check
```

The generated model snapshot is a build artifact. It is created inside the GitHub
Actions runner, bundled into `dist/`, and never committed. The benchmark file is
different: it is a small, manually curated source of truth with provenance, so it
stays in the repository for review.

```bash
python scripts/sync_models.py          # downloads models.dev/api.json into .cache/
python scripts/sync_benchmarks.py      # validate only; no network access
python scripts/sync_benchmarks.py --prune               # drop rows for models no longer in models.dev
python scripts/sync_benchmarks.py --refresh            # fetch and merge adapters
python scripts/sync_benchmarks.py --refresh --offline  # replay .cache/benchmarks/
python scripts/validate_data.py
```

Model rows are deduplicated by canonical id and lab + display name. Non-conversational
models (image, video, audio, embeddings, rerankers, OCR, detection, moderation) are excluded.
The generated snapshot is refreshed daily; at the time of writing it contains
**472 general-purpose models, 62 labs and 327 providers**.

### Benchmark coverage

| Benchmark | Source | Coverage |
| --- | --- | --- |
| LMArena Agent Arena Index | LMArena Agent Arena | 76 configurations across 69 models — adapter synced, overall + chat/code/work, cost per task |
| LMArena Elo | LMArena text arena | 235 configurations across 209 models — adapter synced, style control, overall + 6 categories |
| DeepSWE v1.1 | Fireworks SII | 10 models — top-10 snapshot |
| SWE-bench Verified | SWE-bench (mini-SWE-agent) | 13 models — adapter synced, v2.x, bash-only |
| LiveBench 2.0 | LiveBench | 42 models — adapter synced, weighted suite mean + 7 suites |
| BFCL V4 | Berkeley Function Calling Leaderboard | 39 models — adapter synced, native FC scaffold only |

Together they cover **229 of the current 472 models**, and no model has scores on all six
benchmarks. Agent Arena covers 69 models and the text arena 209; the other benchmarks
are too sparse to share the main ranking and remain supporting evidence in the detail
drawer. LMArena rows are kept per reasoning effort, so one canonical model can produce
several ladder rows.

`src/data/benchmarks.json` stores definitions and model-level scores keyed by canonical
model id, plus an `entries` map for LMArena configurations (one row per model + effort).
Entry scores are keyed by the entry id (`modelId::variant`), and category scores live in
`breakdowns` under the same benchmark id. Model-level LMArena scores are still stored for
the canonical detail view. `scripts/benchmark_aliases.json` maps leaderboard names to
canonical ids. `scripts/benchmark_unmapped.json` lists reviewed source names that have no
canonical model in the current snapshot; they are excluded from the unmapped warning but
remain visible in the adapter note. A score must carry its source and date; do not merge
different scaffolds into one number.

The benchmark layer is refreshed by adapters in `scripts/sync_benchmarks.py`:

- **lmarena-agent** — the `agent_capability` config of the `lmarena-ai/leaderboard-dataset`
  (split `latest`, categories `overall`, `chat`, `code`, `work`) for the index, joined
  with `cost_per_task_p50` from the `agent` config. Every reasoning effort is kept.
- **swe-bench-verified** — the official SWE-bench leaderboard JSON. Only
  `mini-SWE-agent` rows from the latest major series are used; other scaffolds and
  older major versions are never merged.
- **lmarena-elo** — the same dataset's text arena (`text_style_control`, split `latest`,
  category `overall`), with every reasoning effort kept.
- **livebench** — the latest LiveBench 2.0 release from `livebench.ai`. The adapter
  discovers the release, reads `table.csv` and `categories.json`, and computes the
  weighted mean of available suites using the release's own weights.
- **bfcl** — `data_overall.csv` from the `HuanzhiMao/BFCL-Result` repository. Only
  native function-calling (`FC`) rows are used; prompt-mode rows are not merged.

`--refresh` downloads the source, normalizes rows, resolves display names through the
alias file (with an exact-token fallback), and replaces scores for that benchmark only.
A failed fetch or an empty mapping leaves the previous scores untouched. Raw payloads are
cached in `.cache/benchmarks/` (gitignored) so `--offline` can replay a reviewed refresh.
A refresh that drops most of a benchmark's rows is refused; when the source legitimately
removed a category or became sparser, review the diff and re-run with `--force`. Forcing
past the breakdown guard keeps the old category rows under their previous `updated`
date, so the snapshot never claims a fresh date for stale rows.

models.dev removes models over time. `--prune` drops benchmark scores, entries,
breakdowns and alias rows that point at a model no longer in `models.json`; the CI and
deploy workflows run it before validation so a daily snapshot change cannot block a
deploy. Committed data should still be pruned and reviewed when models are dropped. A
prune that would delete an implausibly large share of rows is refused; confirm a
deliberate cleanup with `--force`.

Before syncing, CI looks for the newest usable `data-snapshot` artifact:
`update-data.yml` uses its own previous successful run, while `deploy.yml` uses the
latest successful **update-data** run. Only `models.json` is copied into
`src/data/models.json`, and only as the baseline for the relative shrink guard; the
artifact never becomes deployment data and `benchmarks.json` is never restored. When no
artifact is available the run continues with the absolute floor only.

DeepSWE scores are still a manually reviewed snapshot. To refresh them, update
`src/data/benchmarks.json` directly; the scheduled workflow deliberately does not scrape
the Fireworks page.

### Why the Agent Arena is the home ladder

We checked the broader aggregators. Artificial Analysis tracks around 715 models
but publishes no public API or dataset for its index. llm-stats/ZeroEval exposes
636 models and 800+ benchmarks under a permissive attribution licence, but almost
all of those scores are self-reported — for example 266 of 269 GPQA entries and
125 of 125 SWE-bench Verified entries — not independently measured.
benchmark-radar is a metadata aggregator under CC BY-NC-SA, which is not compatible
with this project's MIT redistribution.

LMArena's Agent Arena is the broadest public, independently measured signal for
whether a model can actually complete agentic work, and its dataset publishes the
index, the reasoning-effort rows and median cost per task. The text arena is a
different measurement — blind human preference on open chat — so it keeps its own
ladder instead of being folded into the agent index. **Correctness over
completeness: no data, no rank.**

## Scoring

The spec index is a **reference view derived from public metadata**, not the home
ladder and not a benchmark.
Price is deliberately excluded: vendors set it, so it says nothing about capability.
The remaining components are normalised to 0–100 and weighted:

| Component | Weight |
| --- | ---: |
| Context window | 30.8% |
| Max output | 15.4% |
| Recency | 12.8% |
| Capabilities (reasoning 12.8, tools 7.7, structured 5.1, vision 5.1) | 30.8% |
| Knowledge cutoff | 5.1% |
| Provider ecosystem | 5.1% |

Price has its own ladder, ranked by blended price with the highest price first. Each
model's price is the vendor's own current list price; third-party resellers are ignored.
A vendor endpoint that is free is shown as $0, while a vendor listing marked deprecated
is treated as no current price. When a vendor lists several SKUs under one model, the
listing that matches the canonical model sets the price. Value = LMArena Agent Arena
overall index ÷ blended price, where blended price = (input × 3 + output) ÷ 4. Value is
a percentile rank among the models that have both an arena score and an official price;
free, unpriced and unranked models are left out.

## Data updates on GitHub Pages

GitHub Pages is static, so data updates are build-time updates:

1. `.github/workflows/update-data.yml` runs daily at 03:17 UTC, on Mondays at 04:17 UTC
   for a benchmark refresh, or on demand.
2. It runs `sync_models.py`, validates the benchmark layer, runs the Python data tests,
   runs the web tests, builds and deploys. The Monday run and a manual dispatch with the
   `refresh_benchmarks` input run the benchmark adapters before validation; other
   scheduled runs validate the reviewed snapshot instead of replacing it.
3. The generated model snapshot stays in the runner: it is bundled into `dist/` and
   **never committed**. A weekly or manual benchmark refresh commits the reviewed
   `src/data/benchmarks.json` back to `main`, so later push and scheduled deploys keep
   the refreshed scores. A 30-day workflow artifact (`data-snapshot`) is uploaded for
   debugging and rollback.
4. If validation fails, the workflow stops and the last successful deployment stays live.
5. `deploy.yml` and `ci.yml` also generate the model snapshot before building, so a code
   push never depends on a committed model snapshot.

See [`docs/DATA_PIPELINE.md`](docs/DATA_PIPELINE.md) for the full workflow matrix and
the invariants that keep model data and benchmark scores from overwriting each other.

`.github/workflows/deploy.yml` handles normal pushes to `main`. `.github/workflows/ci.yml`
runs lint, tests and build on pull requests. Browser interaction tests run with
`npm run test:e2e` (Playwright, Chromium; the script builds first). Stop any existing
preview on port 4174 before running, because the suite refuses to reuse an old server.
CI installs the browser, typechecks the specs and runs the same command after the build.

To avoid runtime CORS, rate limits and 6+ MB payloads, the browser never fetches the raw
models.dev API. The generated JSON is bundled at build time.

### Why generated data is not committed

Committing every data refresh adds hundreds of kilobytes of churn, creates merge
conflicts and makes the repository history noisy. The pipeline is deterministic and
the inputs are external, so the snapshot can be rebuilt at any time. If you need a
longer audit trail than the 30-day Actions artifact, publish snapshots as GitHub
Release assets instead of commits.

## Deployment

The Vite `base` is `./`, so the same build works at `username.github.io/llm-rank/` and
on a custom domain. To use a custom domain:

```bash
cp public/CNAME.example public/CNAME
# edit public/CNAME, e.g. llmrank.io
```

Then configure the domain in GitHub Pages. DNS and HTTPS are handled by GitHub.

## Project structure

```
src/
  components/     React components (ladder, compare, detail, about)
  data/           models.json (generated, gitignored) + benchmarks.json (source)
  lib/            types, formatting, metrics, tiers
  App.tsx         state, filtering, URL hash, modals
scripts/          Python data pipeline
docs/             technical decision log
.github/          CI, Pages deploy and scheduled data refresh
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Benchmark additions need a source URL, a date,
a coverage note and an alias mapping; please do not add a score without provenance.

## License and attribution

Code is MIT licensed. Model metadata comes from models.dev; benchmark scores are cited
from their respective sources. See [NOTICE](NOTICE). This project is not affiliated with
models.dev, Fireworks, SWE-bench, LMArena or any model provider.

## 中文简介

**LLM Rank / LLM 天梯榜** 是一个开源的大模型排行榜与对比工具。首页按 LMArena
Agent Arena 的能力指数排序，一个推理档位（Max / xHigh / High / …）一行，并附
每任务成本；文本竞技场（text arena，开放对话的人类盲测偏好）单独保留为一个榜。
其他实测榜作为详情页的补充证据，规格指数仅作参考，缺失数据不会伪造。模型库只
包含 models.dev 当前收录的模型；旧模型即使仍有榜上分数，也不会被补入天梯。

- `npm ci && python3 scripts/sync_models.py && npm run dev` 本地开发
- `npm test` / `npm run lint` / `npm run test:py` 质量检查
- `npm run sync:data` 更新模型快照并校验 benchmark
- `npm run refresh:benchmarks` 从 Agent Arena、文本竞技场、SWE-bench、LiveBench 与 BFCL 适配器刷新实测分数
- 生成的 `src/data/models.json` 不提交到 git；GitHub Actions 构建时生成
- GitHub Actions 每天自动更新数据并部署到 Pages
- 详见页面的「榜单说明」和 `src/data/benchmarks.json` 的 provenance 字段
