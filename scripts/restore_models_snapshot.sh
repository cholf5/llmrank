#!/usr/bin/env bash
# Restore src/data/models.json from the newest successful data-snapshot artifact.
# Shared by deploy.yml and update-data.yml so the model shrink guard sees the
# previous snapshot on a fresh checkout.
#
# Never fails the caller: models.json can always be regenerated from models.dev,
# so a missing artifact only skips the relative shrink guard.
set -u

REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || {
  echo "::warning::Not inside a git repository; skipping the data snapshot restore."
  exit 0
}
cd "$REPO_ROOT" || exit 0

WORKFLOW="${WORKFLOW:-update-data.yml}"
ARTIFACT="${ARTIFACT:-data-snapshot}"

if [ -z "${RUNNER_TEMP:-}" ]; then
  RUNNER_TEMP=$(mktemp -d 2>/dev/null || true)
fi
if [ -z "${RUNNER_TEMP:-}" ]; then
  echo "::warning::Could not create a temporary directory; skipping the data snapshot restore."
  exit 0
fi

if ! gh run list --workflow "$WORKFLOW" --status success --limit 5 \
    --json databaseId --jq '.[].databaseId' > "$RUNNER_TEMP/previous-runs.txt"; then
  echo "::warning::Could not list previous $WORKFLOW runs; the relative shrink guard is skipped."
  exit 0
fi

mkdir -p "$RUNNER_TEMP/previous-data"
while IFS= read -r run_id; do
  [ -z "$run_id" ] && continue
  echo "Trying the data snapshot from $WORKFLOW run $run_id."
  # Start each attempt clean so files from an earlier run cannot leak
  # into the next one.
  rm -rf "$RUNNER_TEMP/previous-data"
  mkdir -p "$RUNNER_TEMP/previous-data"
  if ! gh run download "$run_id" --name "$ARTIFACT" --dir "$RUNNER_TEMP/previous-data"; then
    echo "Run $run_id has no downloadable $ARTIFACT; trying the next one."
    continue
  fi
  if [ ! -f "$RUNNER_TEMP/previous-data/models.json" ]; then
    echo "Run $run_id has no models.json; trying the next one."
    continue
  fi
  if cp "$RUNNER_TEMP/previous-data/models.json" src/data/models.json; then
    python -c "import json; d=json.load(open('src/data/models.json', encoding='utf-8')); print('restored models:', d.get('counts', {}).get('models'))" \
      || echo "::warning::Could not read the restored models.json; continuing."
  else
    echo "::warning::Could not copy the previous models.json; continuing."
  fi
  exit 0
done < "$RUNNER_TEMP/previous-runs.txt"

echo "::warning::No usable $ARTIFACT; the relative shrink guard is skipped."
