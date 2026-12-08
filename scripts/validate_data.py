# -*- coding: utf-8 -*-
"""Sanity checks for the generated model snapshot and benchmark layer."""

import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, "src", "data", "models.json")
BENCHMARKS = os.path.join(ROOT, "src", "data", "benchmarks.json")


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def is_number(value):
    """True for a finite int/float; bools and NaN/Infinity are not numbers."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


def check(models, benchmarks):
    """Return every validation error found in the two snapshots."""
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
        model_id = model.get("id")
        if model.get("lab") not in labs:
            errors.append(f"model {model_id} references unknown lab {model.get('lab')}")
        for key in ("ctx", "out", "providers"):
            value = model.get(key)
            if not is_number(value):
                errors.append(f"model {model_id} has invalid {key}")
            elif value < 0:
                errors.append(f"model {model_id} has negative {key}")
        score = model.get("score")
        if not is_number(score):
            errors.append(f"model {model_id} has invalid score")
        elif score < 0 or score > 100:
            errors.append(f"model {model_id} has score outside 0..100")
        # Price is the vendor's own list price. Models without a first-party
        # paid listing carry no blend. Value ranks are derived in the frontend
        # from models.json + benchmarks.json, so they are not stored here.
        blend = model.get("blend")
        if blend is not None:
            if not is_number(blend):
                errors.append(f"model {model_id} has invalid blend")
            elif blend < 0:
                errors.append(f"model {model_id} has negative blend")
        for key in ("costIn", "costOut"):
            value = model.get(key)
            if value is None:
                continue
            if not is_number(value):
                errors.append(f"model {model_id} has invalid {key}")
            elif value < 0:
                errors.append(f"model {model_id} has negative {key}")
        if is_number(blend) and blend > 0:
            if model.get("costIn") is None and model.get("costOut") is None:
                errors.append(f"model {model_id} has a paid blend without a price")
            if model.get("repProvider") is None:
                errors.append(f"model {model_id} has a paid blend without a source")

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

    return errors


def main():
    models = load(MODELS)
    benchmarks = load(BENCHMARKS)
    errors = check(models, benchmarks)

    if errors:
        print("Data validation failed:")
        for error in errors[:50]:
            print("  -", error)
        return 1

    items = models.get("models", [])
    labs = models.get("labs", {})
    benchmark_ids = [b.get("id") for b in benchmarks.get("benchmarks", [])]
    print(f"Data OK: {len(items)} models, {len(labs)} labs, {len(benchmark_ids)} benchmarks.")
    print(f"Benchmark scores: {sum(len(v) for v in benchmarks.get('scores', {}).values())} entries.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
