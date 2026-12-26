# Data pipeline

LLM Rank keeps two kinds of data with different lifecycles. The split is intentional:
model specs are cheap to regenerate, benchmark scores are curated facts with provenance.

| File                             | Source                                                       | Committed       | Refreshed by                              |
| -------------------------------- | ------------------------------------------------------------ | --------------- | ----------------------------------------- |
| `src/data/models.json`           | models.dev API                                               | No (gitignored) | Every CI, deploy and data run             |
| `src/data/benchmarks.json`       | Agent Arena, text arena, SWE-bench, LiveBench, BFCL adapters | Yes             | The Monday schedule or a manual refresh   |
| `scripts/benchmark_aliases.json` | Source display name to canonical model id                    | Yes             | The same weekly or manual refresh / prune |

## Workflow matrix

| Workflow                 | Trigger                                 | `models.json` | `benchmarks.json`                         | Commits   | Deploys |
| ------------------------ | --------------------------------------- | ------------- | ----------------------------------------- | --------- | ------- |
| `CI`                     | Pull request, push to `main`            | Regenerate    | Validate and prune the committed snapshot | No        | No      |
| `Deploy to GitHub Pages` | Push to `main`                          | Regenerate    | Validate and prune the committed snapshot | No        | Yes     |
| `Refresh data` (daily)   | Daily 03:17 UTC                         | Regenerate    | Validate and prune; no adapter refresh    | No        | Yes     |
| `Refresh data` (weekly)  | Mondays 04:17 UTC                       | Regenerate    | Fetch all adapters, validate, commit      | Yes (bot) | Yes     |
| `Refresh data` (manual)  | Dispatch with `refresh_benchmarks=true` | Regenerate    | Fetch all adapters, validate, commit      | Yes (bot) | Yes     |

A manual dispatch with `refresh_benchmarks=false` behaves like the daily run. The Monday
run uses strict adapter checks; a manual dispatch can opt out with `strict_adapters=false`.

## Invariants

1. `models.json` is a build artifact. Every workflow regenerates it from models.dev;
   it is never committed.
2. `benchmarks.json` is the committed source of truth for measured scores. Daily runs
   and manual runs without `refresh_benchmarks` only prune rows for models that left the
   models.dev catalogue; they never fetch new scores.
3. A weekly or manual refresh that fetches adapters must persist its result. It first
   prunes rows and aliases for models retired from models.dev, so a refresh cannot
   resurrect stale ids or fail validation on them. After validation, tests and the
   production build pass, `update-data.yml` commits `benchmarks.json` and
   `benchmark_aliases.json` back to `main`. If that commit cannot be pushed, the job
   fails and the new data is not deployed.
4. Deploy and CI never fetch benchmark sources. They build from the committed snapshot
   plus a freshly generated model catalogue.
5. The `data-snapshot` workflow artifact is for debugging, rollback and the model
   shrink guard. It is not a source of truth.

Frontend tests treat the snapshots as generated inputs: they use dynamic fixtures
instead of pinning model ids, ranks or row coverage that a data refresh can change.
Snapshot structure and model-universe checks belong to `validate_data.py` and the
sync scripts.

The relative model shrink guard reads the previous `models.json`.
`scripts/restore_models_snapshot.sh` is shared by `deploy.yml` and `update-data.yml`;
when no artifact is available the guard is skipped and the build continues.

## Why the old flow lost data

A manual refresh wrote `benchmarks.json` only inside the runner. The next push or
scheduled deploy checked out the previous committed file, so the live site reverted to
the old scores. The commit step in `update-data.yml` closes that gap.
