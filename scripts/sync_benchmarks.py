# -*- coding: utf-8 -*-
"""Validate and refresh benchmark data.

Current state:
- DeepSWE v1.1 has a manually reviewed top-10 snapshot in src/data/benchmarks.json.
- SWE-bench / LMArena / AIME / GPQA definitions are present but their score
  adapters are intentionally not automated yet. Add an adapter here when the
  source's terms and data format are confirmed.

This script is safe to run in CI: it validates the committed snapshot and exits
non-zero if a score points at an unknown model or an alias is broken.
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, "src", "data", "models.json")
BENCHMARKS = os.path.join(ROOT, "src", "data", "benchmarks.json")
ALIASES = os.path.join(ROOT, "scripts", "benchmark_aliases.json")


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def main():
    models = load(MODELS)
    benchmarks = load(BENCHMARKS)
    aliases = load(ALIASES)
    model_ids = {m["id"] for m in models["models"]}
    benchmark_ids = {b["id"] for b in benchmarks["benchmarks"]}

    errors = []

    if len(benchmark_ids) != len(benchmarks["benchmarks"]):
        errors.append("duplicate benchmark ids")

    for model_id, scores in benchmarks["scores"].items():
        if model_id not in model_ids:
            errors.append(f"unknown model id in scores: {model_id}")
        for benchmark_id, value in scores.items():
            if benchmark_id not in benchmark_ids:
                errors.append(f"{model_id}: unknown benchmark {benchmark_id}")
            if value is not None and not isinstance(value, (int, float)):
                errors.append(f"{model_id}/{benchmark_id}: non-numeric score {value!r}")

    for benchmark_id, mapping in aliases.items():
        if benchmark_id not in benchmark_ids:
            errors.append(f"unknown benchmark in aliases: {benchmark_id}")
        for source_name, model_id in mapping.items():
            if model_id not in model_ids:
                errors.append(f"alias {benchmark_id}/{source_name}: unknown model id {model_id}")

    if errors:
        print("Benchmark validation failed:")
        for error in errors:
            print("  -", error)
        return 1

    for benchmark in benchmarks["benchmarks"]:
        count = sum(
            1
            for scores in benchmarks["scores"].values()
            if benchmark["id"] in scores
        )
        print(f"{benchmark['name']:<24} {count:>3} scores  [{benchmark['coverage']}]")

    print("Benchmark snapshot OK.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
