# -*- coding: utf-8 -*-
"""Sanity checks for the generated model snapshot and benchmark layer."""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, "src", "data", "models.json")
BENCHMARKS = os.path.join(ROOT, "src", "data", "benchmarks.json")


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def main():
    models = load(MODELS)
    benchmarks = load(BENCHMARKS)
    errors = []

    items = models.get("models", [])
    ids = [m.get("id") for m in items]
    if len(ids) != len(set(ids)):
        errors.append("model ids are not unique")
    if models.get("counts", {}).get("models") != len(items):
        errors.append("counts.models does not match models.length")
    if not models.get("asOf"):
        errors.append("models.asOf is missing")

    labs = models.get("labs", {})
    for model in items:
        if model.get("lab") not in labs:
            errors.append(f"model {model.get('id')} references unknown lab {model.get('lab')}")
        for key in ("ctx", "out", "score", "providers"):
            if not isinstance(model.get(key), (int, float)):
                errors.append(f"model {model.get('id')} has invalid {key}")
        # Free (or unpriced) models are deliberately unranked; every paid model
        # must carry a percentile.
        blend = model.get("blend")
        value = model.get("value")
        ranked = isinstance(blend, (int, float)) and blend > 0
        if ranked and not isinstance(value, (int, float)):
            errors.append(f"model {model.get('id')} is paid but has no value rank")
        if not ranked and value is not None:
            errors.append(f"model {model.get('id')} is free/unpriced but has a value rank")

    benchmark_ids = [b.get("id") for b in benchmarks.get("benchmarks", [])]
    if len(benchmark_ids) != len(set(benchmark_ids)):
        errors.append("benchmark ids are not unique")
    model_id_set = set(ids)
    entry_ids = set()
    for benchmark_id, by_entry in benchmarks.get("entries", {}).items():
        if benchmark_id not in benchmark_ids:
            errors.append(f"benchmark entries reference unknown benchmark {benchmark_id}")
        if not isinstance(by_entry, dict):
            errors.append(f"benchmark entries for {benchmark_id} must be an object")
            continue
        for entry_id, meta in by_entry.items():
            entry_ids.add(entry_id)
            if not isinstance(meta, dict) or meta.get("modelId") not in model_id_set:
                errors.append(f"benchmark entry {entry_id} references unknown model")
    for model_id, scores in benchmarks.get("scores", {}).items():
        if model_id not in model_id_set and model_id not in entry_ids:
            errors.append(f"benchmark scores reference unknown model {model_id}")
        for benchmark_id in scores:
            if benchmark_id not in benchmark_ids:
                errors.append(f"model {model_id} references unknown benchmark {benchmark_id}")

    for benchmark_id, by_model in benchmarks.get("breakdowns", {}).items():
        for model_id in by_model:
            if model_id not in model_id_set and model_id not in entry_ids:
                errors.append(f"benchmark breakdowns reference unknown model {model_id}")
                break

    if errors:
        print("Data validation failed:")
        for error in errors[:50]:
            print("  -", error)
        return 1

    print(f"Data OK: {len(items)} models, {len(labs)} labs, {len(benchmark_ids)} benchmarks.")
    print(f"Benchmark scores: {sum(len(v) for v in benchmarks.get('scores', {}).values())} entries.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
