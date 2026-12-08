# Contributing

## Development

```bash
npm ci
npm run dev
npm run lint
npm test
npm run build
```

## Data changes

- `src/data/models.json` is generated and gitignored. Do not hand-edit or commit it;
  run `python scripts/sync_models.py` (or `npm run sync:data`).
- `src/data/benchmarks.json` is the curated benchmark source. It is small and reviewable,
  so it stays in git. Keep the shape: `scores[modelId][benchmarkId] = number`.
- `scripts/benchmark_aliases.json` maps leaderboard display names to canonical model ids.
- Every benchmark score needs:
  - source name and URL in the benchmark definition;
  - a date (`updated`) or an explicit note that it is a vendor-reported number;
  - a coverage status (`complete`, `partial`, `pending`);
  - a scaffold/methodology note when the leaderboard provides one.
- Run the validators and the Python adapter tests before opening a PR:

```bash
python scripts/sync_benchmarks.py
python scripts/validate_data.py
python -m unittest discover -s scripts -p "test_*.py"
```

Browser interaction tests use Playwright: run `npm run test:e2e`, which builds first
(install Chromium once with `npx playwright install chromium`). Stop any preview already
listening on port 4174 before running. CI runs the same command after the build.

To refresh a benchmark from its source, run `python scripts/sync_benchmarks.py --refresh`
(or `npm run refresh:benchmarks`), inspect the diff, and commit the reviewed
`src/data/benchmarks.json` and `scripts/benchmark_aliases.json` changes. Raw source
payloads are cached in `.cache/benchmarks/`; `--offline` replays them, and `--dry-run`
prints the merged snapshot without writing. A guard refusal caused by a legitimate
category removal or a sparser suite can be confirmed with `--force` after reviewing the
diff. The same applies to `--prune` when a large but deliberate cleanup trips its
blast-radius guard.

## Adding a benchmark

1. Add a definition to `src/data/benchmarks.json` with `id`, `name`, `category`, `unit`,
   `higherIsBetter`, `source`, `sourceUrl`, `updated`, `description`, `coverage`.
2. Add scores keyed by canonical model id.
3. Add alias mappings for the source's display names.
4. If a display name has no canonical model in the current snapshot, record it in
   `scripts/benchmark_unmapped.json` instead of inventing a mapping.
5. Update `NOTICE` and the benchmark table in `README.md`.
6. If the source has an API or a stable public file, add an adapter to
   `scripts/sync_benchmarks.py`: fetch the payload, normalize it, resolve names through
   `scripts/benchmark_aliases.json`, and return an `AdapterResult`. Add fixture-based tests
   to `scripts/test_sync_benchmarks.py`. Otherwise document the manual curation step.

## Pull requests

- Keep the spec index and measured benchmark layers separate.
- Missing data must render as `—` or `待同步`, never as zero.
- Add or update a test when changing formatting, sorting or scoring logic.
- Do not commit `src/data/models.json`, `.cache/`, `dist/`, `node_modules/` or `public/CNAME`.
