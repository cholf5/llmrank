# LLM Rank

Open-source LLM leaderboard and comparison, built on [models.dev](https://models.dev) specs plus independent benchmark data. The Chinese name is **LLM 天梯榜**.

> Specs and prices are useful, but they are not capability. LLM Rank keeps the **spec index** and **measured benchmark** layers separate, and shows `—` instead of inventing a score.

Architecture decisions are recorded in [docs/DECISIONS.md](docs/DECISIONS.md).

## Features

- **Ladder views** — spec index (T0–T5) and value (S–D), plus context, output, input price, output price, release date and provider coverage.
- **Measured capability** — DeepSWE v1.1 has its own ladder; SWE-bench Verified, LMArena Elo, LiveBench 2.0 and BFCL V4 also appear in the detail drawer. LMArena is broken out by coding, math, hard prompts, instruction following, creative writing and Chinese; LiveBench and BFCL expose their suite breakdowns too. Scores are refreshed by source adapters where the source allows it.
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
python scripts/sync_benchmarks.py --refresh            # fetch and merge adapters
python scripts/sync_benchmarks.py --refresh --offline  # replay .cache/benchmarks/
python scripts/validate_data.py
```

Model rows are deduplicated by canonical id and lab + display name. Non-conversational
models (image, video, audio, embeddings, rerankers, OCR, detection, moderation) are excluded.
The current snapshot contains **471 general-purpose models, 62 labs and 327 providers**.

### Benchmark coverage

| Benchmark | Source | Status |
| --- | --- | --- |
| DeepSWE v1.1 | Fireworks SII | top-10 snapshot |
| SWE-bench Verified | SWE-bench (mini-SWE-agent) | adapter synced — v2.x, bash-only |
| LMArena Elo | LMArena text arena | adapter synced — style control, overall + 6 categories |
| LiveBench 2.0 | LiveBench | adapter synced — weighted suite mean + 7 suites |
| BFCL V4 | Berkeley Function Calling Leaderboard | adapter synced — native FC scaffold only |

`src/data/benchmarks.json` stores definitions and scores keyed by canonical model id.
LMArena category scores live in `breakdowns` under the same benchmark id.
`scripts/benchmark_aliases.json` maps leaderboard names to canonical ids.
`scripts/benchmark_unmapped.json` lists reviewed source names that have no canonical model in
the current snapshot; they are excluded from the unmapped warning but remain visible in the
adapter note. A score must carry its source and date; do not merge different scaffolds into
one number.

The benchmark layer is refreshed by adapters in `scripts/sync_benchmarks.py`:

- **swe-bench-verified** — the official SWE-bench leaderboard JSON. Only
  `mini-SWE-agent` rows from the latest major series are used; other scaffolds and
  older major versions are never merged.
- **lmarena-elo** — the `lmarena-ai/leaderboard-dataset` text arena through the
  Hugging Face datasets API (`text_style_control`, split `latest`, category `overall`).
- **livebench** — the latest LiveBench 2.0 release from `livebench.ai`. The adapter
  discovers the release, reads `table.csv` and `categories.json`, and computes the
  weighted mean of available suites using the release's own weights.
- **bfcl** — `data_overall.csv` from the `HuanzhiMao/BFCL-Result` repository. Only
  native function-calling (`FC`) rows are used; prompt-mode rows are not merged.

`--refresh` downloads the source, normalizes rows, resolves display names through the
alias file (with an exact-token fallback), and replaces scores for that benchmark only.
A failed fetch or an empty mapping leaves the previous scores untouched. Raw payloads are
cached in `.cache/benchmarks/` (gitignored) so `--offline` can replay a reviewed refresh.

DeepSWE scores are still a manually reviewed snapshot. To refresh them, update
`src/data/benchmarks.json` directly; the scheduled workflow deliberately does not scrape
the Fireworks page.

### Why no single “capability score” yet

Benchmark coverage is sparse: only a few models appear on every leaderboard. Mixing a
missing score into a composite index would silently punish models that have not been
tested. Until coverage is broad enough, the ladder keeps the spec index separate and
shows benchmark data as its own column, row and tab.

## Scoring

The spec index is a **selection aid derived from public metadata**, not a benchmark.
Each component is normalised to 0–100 and weighted:

| Component | Weight |
| --- | ---: |
| Context window | 24% |
| Max output | 12% |
| Price positioning | 22% |
| Recency | 10% |
| Capabilities (reasoning 10, tools 6, structured 4, vision 4) | 24% |
| Knowledge cutoff | 4% |
| Provider ecosystem | 4% |

Price positioning uses a log scale and is only a proxy for model class; more expensive
does not automatically mean better. Value = capability score ÷ blended price, where
blended price = (input × 3 + output) ÷ 4. Value is a percentile rank inside the dataset.

## Data updates on GitHub Pages

GitHub Pages is static, so data updates are build-time updates:

1. `.github/workflows/update-data.yml` runs daily at 03:17 UTC, or on demand.
2. It runs `sync_models.py`, validates the benchmark layer, runs the Python data tests,
   runs the web tests, builds and deploys. A manual dispatch with the `refresh_benchmarks`
   input also runs the benchmark adapters before validation; scheduled runs validate the
   reviewed snapshot instead of replacing it.
3. Generated JSON stays in the runner: it is bundled into `dist/` and **never committed**.
   A 30-day workflow artifact (`data-snapshot`) is uploaded for debugging and rollback.
4. If validation fails, the workflow stops and the last successful deployment stays live.
5. `deploy.yml` and `ci.yml` also generate the snapshot before building, so a code push
   never depends on a committed data file.

`.github/workflows/deploy.yml` handles normal pushes to `main`. `.github/workflows/ci.yml`
runs lint, tests and build on pull requests.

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

**LLM Rank / LLM 天梯榜** 是一个开源的大模型排行榜与对比工具。规格数据来自
models.dev，实测能力单独接入 DeepSWE 等 benchmark，缺失数据不会伪造。

- `npm ci && python3 scripts/sync_models.py && npm run dev` 本地开发
- `npm test` / `npm run lint` / `npm run test:py` 质量检查
- `npm run sync:data` 更新模型快照并校验 benchmark
- `npm run refresh:benchmarks` 从 SWE-bench、LMArena、LiveBench 与 BFCL 适配器刷新实测分数
- 生成的 `src/data/models.json` 不提交到 git；GitHub Actions 构建时生成
- GitHub Actions 每天自动更新数据并部署到 Pages
- 详见页面的「榜单说明」和 `src/data/benchmarks.json` 的 provenance 字段
