# -*- coding: utf-8 -*-
"""Unit tests for the benchmark adapters and merge rules."""

import contextlib
import copy
import io
import json
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import sync_benchmarks as sb


MODELS = [
    {"id": "openai/gpt-5.2", "name": "GPT-5.2"},
    {"id": "openai/gpt-6-luna", "name": "GPT-6 Luna"},
    {"id": "anthropic/claude-opus-4-5", "name": "Claude Opus 4.5"},
    {"id": "anthropic/claude-opus-4-6", "name": "Claude Opus 4.6"},
    {"id": "anthropic/claude-opus-5-5", "name": "Claude Opus 5.5"},
    {"id": "cohere/command-r", "name": "Command R"},
    {"id": "cohere/command-r-plus", "name": "Command R+"},
    {"id": "google/gemini-3-flash-preview", "name": "Gemini 3 Flash Preview"},
    {"id": "google/gemini-3-pro-preview", "name": "Gemini 3 Pro Preview"},
    {"id": "google/gemini-4-carbon", "name": "Gemini 4 Carbon"},
]


def model_index(models=None):
    return sb.build_name_index(MODELS if models is None else models)


class NameNormalizationTests(unittest.TestCase):
    def test_split_variant_recognizes_configuration(self):
        self.assertEqual(sb.split_variant("Gemini 4 Carbon (High)"), ("Gemini 4 Carbon", "High"))
        self.assertEqual(
            sb.split_variant("Claude Opus 4.5 (High, 32K, 20251101)"),
            ("Claude Opus 4.5", "High, 32K, 20251101"),
        )

    def test_split_variant_keeps_version_tags(self):
        self.assertEqual(
            sb.split_variant("DeepSeek-V3 (0324)"), ("DeepSeek-V3 (0324)", "")
        )
        self.assertEqual(
            sb.split_variant("Devstral (2512)"), ("Devstral (2512)", "")
        )

    def test_tokens_handle_spacing_and_plus(self):
        self.assertEqual(
            sb.normalize_tokens("Qwen3.8-Max"), sb.normalize_tokens("Qwen 3.8 Max")
        )
        self.assertNotEqual(
            sb.normalize_tokens("Command R+"), sb.normalize_tokens("Command R")
        )

    def test_variant_preference_order(self):
        self.assertLess(sb.variant_rank("Claude Opus 4.6"), sb.variant_rank("Claude Opus 4.6 (High)"))
        self.assertLess(
            sb.variant_rank("Claude Opus 4.6 (High)"), sb.variant_rank("Claude Opus 4.6 (Max)")
        )

    def test_ambiguous_token_sets_are_dropped(self):
        models = [
            {"id": "a/same-model", "name": "Same Model"},
            {"id": "b/same-model", "name": "Same Model"},
        ]
        index = model_index(models)
        self.assertNotIn(sb.normalize_tokens("Same Model"), index)
        self.assertNotIn(sb.normalize_tokens("same-model"), index)

    def test_reviewed_unmapped_names_are_dropped_before_auto_match(self):
        rows = [("GPT-6 Luna (Low)", 1015.8, "2026-12-04")]
        scores, _matches, unresolved, _auto = sb.select_scores(
            rows, {}, model_index(), ignore={"GPT-6 Luna (Low)"}
        )
        self.assertEqual(scores, {})
        self.assertEqual(unresolved, [])
        scores, _matches, _unresolved, _auto = sb.select_scores(
            rows, {}, model_index()
        )
        self.assertEqual(scores["openai/gpt-6-luna"], 1015.8)


class SweBenchAdapterTests(unittest.TestCase):
    def payload(self):
        return {
            "leaderboards": [
                {
                    "name": "Verified",
                    "results": [
                        {
                            "agent": "mini-SWE-agent",
                            "model_display": "Claude 4.5 Opus",
                            "resolved": 74.4,
                            "date": "2025-11-24",
                            "mini-swe-agent_version": "1.16.0",
                        },
                        {
                            "agent": "mini-SWE-agent",
                            "model_display": "Claude 4.5 Opus",
                            "resolved": 76.8,
                            "date": "2026-02-17",
                            "mini-swe-agent_version": "2.0.0",
                        },
                        {
                            "agent": "mini-SWE-agent",
                            "model_display": "GPT 5.2",
                            "resolved": 72.8,
                            "date": "2026-02-17",
                            "mini-swe-agent_version": "2.0.0",
                        },
                        {
                            "agent": "other-agent",
                            "model_display": "GPT 5.2",
                            "resolved": 99.0,
                            "date": "2026-02-17",
                            "mini-swe-agent_version": "2.0.0",
                        },
                        {
                            "agent": "mini-SWE-agent",
                            "model_display": "Gemini 3 Flash",
                            "resolved": 75.8,
                            "date": "2026-02-19",
                            "mini-swe-agent_version": "2.0.1",
                        },
                    ],
                }
            ]
        }

    def test_uses_latest_major_series_and_ignores_other_agents(self):
        aliases = {
            "Claude 4.5 Opus": "anthropic/claude-opus-4-5",
            "Gemini 3 Flash": "google/gemini-3-flash-preview",
        }
        result = sb.SweBenchAdapter().parse(
            self.payload(), "2026-12-07", aliases, model_index()
        )
        self.assertEqual(result.scores["anthropic/claude-opus-4-5"], 76.8)
        self.assertEqual(result.scores["openai/gpt-5.2"], 72.8)
        self.assertEqual(result.scores["google/gemini-3-flash-preview"], 75.8)
        self.assertEqual(result.updated, "2026-02-19")
        self.assertEqual(result.source_rows, 3)
        self.assertEqual(result.unresolved, [])

    def test_rejects_payload_without_verified_leaderboard(self):
        with self.assertRaises(sb.AdapterError):
            sb.SweBenchAdapter().parse(
                {"leaderboards": [{"name": "Lite", "results": []}]},
                "",
                {},
                model_index(),
            )


class LmArenaAdapterTests(unittest.TestCase):
    def payload(self):
        rows = [
            {"model_name": "Claude Opus 4.6 (High)", "rating": 1502.9, "category": "overall", "leaderboard_publish_date": "2026-11-22"},
            {"model_name": "Claude Opus 4.6", "rating": 1496.5, "category": "overall", "leaderboard_publish_date": "2026-11-22"},
            {"model_name": "Gemini 4 Carbon (High)", "rating": 1526.5, "category": "overall", "leaderboard_publish_date": "2026-11-22"},
            {"model_name": "Command R+ (08-2024)", "rating": 1276.4, "category": "overall", "leaderboard_publish_date": "2026-11-22"},
            {"model_name": "Command R (08-2024)", "rating": 1227.0, "category": "overall", "leaderboard_publish_date": "2026-11-22"},
            {"model_name": "DeepSeek V3 (0324)", "rating": 1395.1, "category": "overall", "leaderboard_publish_date": "2026-11-22"},
        ]
        coding = [
            {"model_name": "Claude Opus 4.6", "rating": 1510.0, "category": "coding", "leaderboard_publish_date": "2026-11-22"},
            {"model_name": "Gemini 4 Carbon", "rating": 1530.0, "category": "coding", "leaderboard_publish_date": "2026-11-22"},
        ]
        return {
            "categories": {
                "overall": {"rows": rows, "num_rows_total": len(rows), "publish_date": "2026-11-22"},
                "coding": {"rows": coding, "num_rows_total": len(coding), "publish_date": "2026-11-22"},
            }
        }

    def test_plain_configuration_wins_and_plus_is_not_lost(self):
        result = sb.LmArenaAdapter().parse(self.payload(), "", {}, model_index())
        self.assertEqual(result.scores["anthropic/claude-opus-4-6"], 1496.5)
        self.assertEqual(result.scores["google/gemini-4-carbon"], 1526.5)
        self.assertEqual(result.scores["cohere/command-r-plus"], 1276.4)
        self.assertEqual(result.scores["cohere/command-r"], 1227.0)
        self.assertIn("DeepSeek V3 (0324)", result.unresolved)
        self.assertEqual(result.updated, "2026-11-22")

    def test_category_scores_are_broken_out(self):
        result = sb.LmArenaAdapter().parse(self.payload(), "", {}, model_index())
        self.assertEqual(result.breakdowns["coding"]["anthropic/claude-opus-4-6"], 1510.0)
        self.assertEqual(result.breakdowns["coding"]["google/gemini-4-carbon"], 1530.0)
        self.assertNotIn("overall", result.breakdowns)

    def test_legacy_flat_payload_is_treated_as_overall(self):
        legacy = {
            "rows": [
                {"model_name": "Claude Opus 4.6", "rating": 1496.5, "category": "overall", "leaderboard_publish_date": "2026-11-22"}
            ],
            "num_rows_total": 1,
            "publish_date": "2026-11-22",
        }
        result = sb.LmArenaAdapter().parse(legacy, "", {}, model_index())
        self.assertEqual(result.scores["anthropic/claude-opus-4-6"], 1496.5)
        self.assertEqual(result.breakdowns, {})

    def test_reasoning_efforts_stay_separate(self):
        payload = {
            "categories": {
                "overall": {
                    "rows": [
                        {"model_name": "Claude Opus 5.5 (Max)", "rating": 1347.8, "rank": 2, "category": "overall", "leaderboard_publish_date": "2026-12-04"},
                        {"model_name": "Claude Opus 5.5 (High)", "rating": 1276.1, "rank": 7, "category": "overall", "leaderboard_publish_date": "2026-12-04"},
                    ]
                }
            }
        }
        result = sb.LmArenaAdapter().parse(payload, "", {}, model_index())
        self.assertEqual(result.entry_scores["anthropic/claude-opus-5-5::max"], 1347.8)
        self.assertEqual(result.entry_scores["anthropic/claude-opus-5-5::high"], 1276.1)
        self.assertEqual(result.entries["anthropic/claude-opus-5-5::max"]["variant"], "Max")
        self.assertEqual(result.entries["anthropic/claude-opus-5-5::max"]["rank"], 2)
        # The model-level score still picks one preferred configuration.
        self.assertEqual(result.scores["anthropic/claude-opus-5-5"], 1276.1)


class LmArenaAgentAdapterTests(unittest.TestCase):
    def payload(self):
        overall = [
            {
                "model_name": "Claude Opus 5.5 (Max)",
                "index_score": 1347.8,
                "rank": 2,
                "session_count": 10003,
                "category": "overall",
                "leaderboard_publish_date": "2026-12-04",
            },
            {
                "model_name": "Claude Opus 5.5 (High)",
                "index_score": 1276.1,
                "rank": 7,
                "session_count": 8000,
                "category": "overall",
                "leaderboard_publish_date": "2026-12-04",
            },
        ]
        chat = [
            {
                "model_name": "Claude Opus 5.5 (Max)",
                "index_score": 1374.2,
                "rank": 1,
                "session_count": 9000,
                "category": "chat",
                "leaderboard_publish_date": "2026-12-04",
            }
        ]
        costs = [
            {
                "model_name": "Claude Opus 5.5 (Max)",
                "cost_per_task_p50": 8.0248,
                "category": "overall",
                "leaderboard_publish_date": "2026-12-04",
            }
        ]
        return {
            "categories": {
                "overall": {"rows": overall},
                "chat": {"rows": chat},
            },
            "cost": {"rows": costs},
        }

    def test_index_cost_and_variants(self):
        result = sb.LmArenaAgentAdapter().parse(self.payload(), "", {}, model_index())
        self.assertEqual(result.entry_scores["anthropic/claude-opus-5-5::max"], 1347.8)
        self.assertEqual(result.entry_scores["anthropic/claude-opus-5-5::high"], 1276.1)
        self.assertEqual(result.entries["anthropic/claude-opus-5-5::max"]["cost"], 8.0248)
        self.assertEqual(result.entries["anthropic/claude-opus-5-5::max"]["variant"], "Max")
        self.assertEqual(result.breakdowns["chat"]["anthropic/claude-opus-5-5::max"], 1374.2)
        self.assertEqual(result.updated, "2026-12-04")


class EffortVariantTests(unittest.TestCase):
    def test_effort_label(self):
        self.assertEqual(sb.effort_label("Claude Fable 5.2 (Max)"), "Max")
        self.assertEqual(sb.effort_label("Gemini 4 Neon (xHigh)"), "xHigh")
        self.assertEqual(sb.effort_label("GPT-6 Luna (Low)"), "Low")
        self.assertEqual(sb.effort_label("Claude Opus 4.1 (Thinking 16K, 20250805)"), "Thinking")
        self.assertEqual(sb.effort_label("GPT-4.1 (2025-04-14)"), "")
        self.assertEqual(sb.effort_label("Command R"), "")

    def test_entry_id_is_stable(self):
        self.assertEqual(sb.entry_id("openai/gpt-6-luna", "Low"), "openai/gpt-6-luna::low")
        self.assertEqual(sb.entry_id("openai/gpt-6-luna", ""), "openai/gpt-6-luna::default")
        self.assertEqual(sb.entry_id("openai/gpt-6-luna", "xHigh"), "openai/gpt-6-luna::xhigh")


class LiveBenchAdapterTests(unittest.TestCase):
    def payload(self):
        table = (
            "model,long_agentic,reasoning,coding,browser,data_analysis,research,design\n"
            "Claude Opus 5.5,80,90,70,60,50,40,30\n"
            "Gemini 4 Carbon,70,80,90,,,\n"
        )
        categories = {
            "Long Agentic": ["long_agentic"],
            "Reasoning": ["reasoning"],
            "Coding": ["coding"],
            "Browser": ["browser"],
            "Data Analysis": ["data_analysis"],
            "Research": ["research"],
            "Design": ["design"],
            "_overall_weights": {"Long Agentic": 2.0, "Coding": 1.5, "Design": 1.5},
        }
        return {"release": "20261106", "table": table, "categories": categories}

    def test_weighted_overall_and_suite_breakdowns(self):
        result = sb.LiveBenchAdapter().parse(self.payload(), "", {}, model_index())
        self.assertEqual(result.scores["anthropic/claude-opus-5-5"], 61.1)
        self.assertEqual(result.scores["google/gemini-4-carbon"], 78.9)
        self.assertEqual(result.breakdowns["coding"]["anthropic/claude-opus-5-5"], 70.0)
        self.assertEqual(result.updated, "2026-11-06")


class BfclAdapterTests(unittest.TestCase):
    def payload(self):
        table = (
            "Rank,Overall Acc,Model,Non-Live AST Acc,Live Acc,Multi Turn Acc,Web Search Acc,Memory Acc\n"
            "1,77.47%,Claude-Opus-4-5-20251101 (FC),88.58%,79.79%,68.38%,84.50%,73.76%\n"
            "2,33.47%,Claude-Opus-4-5-20251101 (Prompt),88.00%,70.00%,60.00%,80.00%,70.00%\n"
            "3,72.51%,Gemini-3-Pro-Preview (Prompt),90.00%,80.00%,60.00%,80.00%,60.00%\n"
            "4,68.14%,Gemini-3-Pro-Preview (FC),89.00%,78.00%,61.00%,81.00%,62.00%\n"
            "5,61.38%,Grok-4-0709 (FC),80.00%,70.00%,60.00%,50.00%,40.00%\n"
            "6,55.87%,GPT-5.2-2025-12-11 (FC),70.00%,60.00%,50.00%,40.00%,30.00%\n"
        )
        return {"date": "2025-12-16", "table": table}

    def test_uses_fc_rows_only_and_parses_breakdowns(self):
        result = sb.BfclAdapter().parse(self.payload(), "", {}, model_index())
        self.assertEqual(result.scores["anthropic/claude-opus-4-5"], 77.5)
        self.assertEqual(result.scores["google/gemini-3-pro-preview"], 68.1)
        self.assertEqual(result.scores["openai/gpt-5.2"], 55.9)
        self.assertEqual(result.breakdowns["live"]["anthropic/claude-opus-4-5"], 79.8)
        self.assertEqual(result.updated, "2025-12-16")
        self.assertIn("Grok-4-0709", result.unresolved)


class MergeTests(unittest.TestCase):
    def benchmarks(self):
        return {
            "asOf": "2026-01-01",
            "notes": "old",
            "benchmarks": [
                {"id": "deepswe-1.1", "name": "DeepSWE", "unit": "%", "coverage": "partial", "updated": "2026-01-01"},
                {"id": "swe-bench-verified", "name": "SWE", "unit": "%", "coverage": "pending", "updated": ""},
            ],
            "scores": {
                "openai/gpt-5.2": {"deepswe-1.1": 70.0, "swe-bench-verified": 60.0},
                "other/model": {"swe-bench-verified": 50.0},
            },
        }

    def test_replaces_only_the_refreshed_benchmark(self):
        result = sb.AdapterResult(
            benchmark_id="swe-bench-verified",
            scores={"openai/gpt-5.2": 72.8},
            updated="2026-02-17",
            source_rows=3,
            unresolved=["Unknown Model"],
        )
        merged = sb.apply_results(self.benchmarks(), [result], "2026-12-07")
        self.assertEqual(merged["scores"]["openai/gpt-5.2"]["deepswe-1.1"], 70.0)
        self.assertEqual(merged["scores"]["openai/gpt-5.2"]["swe-bench-verified"], 72.8)
        self.assertNotIn("other/model", merged["scores"])
        self.assertEqual(merged["benchmarks"][1]["coverage"], "partial")
        self.assertEqual(merged["benchmarks"][1]["updated"], "2026-02-17")
        self.assertEqual(merged["asOf"], "2026-12-07")

    def test_coverage_is_complete_only_when_every_model_has_a_score(self):
        result = sb.AdapterResult(
            benchmark_id="swe-bench-verified",
            scores={"openai/gpt-5.2": 72.8},
        )
        merged = sb.apply_results(self.benchmarks(), [result], "2026-12-07", model_count=1)
        self.assertEqual(merged["benchmarks"][1]["coverage"], "complete")

    def test_empty_result_keeps_existing_scores(self):
        original = self.benchmarks()
        result = sb.AdapterResult(benchmark_id="swe-bench-verified", skipped=True)
        merged = sb.apply_results(original, [result], "2026-12-07")
        self.assertEqual(
            merged["scores"]["openai/gpt-5.2"]["swe-bench-verified"], 60.0
        )

    def test_breakdowns_are_merged_with_the_benchmark(self):
        result = sb.AdapterResult(
            benchmark_id="swe-bench-verified",
            scores={"openai/gpt-5.2": 72.8},
            breakdowns={"coding": {"openai/gpt-5.2": 88.0}},
        )
        merged = sb.apply_results(self.benchmarks(), [result], "2026-12-07")
        self.assertEqual(
            merged["breakdowns"]["swe-bench-verified"]["openai/gpt-5.2"]["coding"], 88.0
        )

    def test_kept_breakdowns_keep_the_previous_updated_date(self):
        benchmarks = self.benchmarks()
        benchmarks["breakdowns"] = {
            "swe-bench-verified": {"openai/gpt-5.2": {"coding": 88.0}}
        }
        result = sb.AdapterResult(
            benchmark_id="swe-bench-verified",
            scores={"openai/gpt-5.2": 72.8},
            updated="2026-02-17",
        )
        buffer = io.StringIO()
        with contextlib.redirect_stdout(buffer):
            merged = sb.apply_results(benchmarks, [result], "2026-12-07")
        self.assertEqual(merged["benchmarks"][1]["updated"], "")
        self.assertEqual(
            merged["breakdowns"]["swe-bench-verified"]["openai/gpt-5.2"]["coding"], 88.0
        )
        self.assertIn("kept 1 old breakdown row", buffer.getvalue())

    def test_new_breakdowns_advance_the_updated_date(self):
        result = sb.AdapterResult(
            benchmark_id="swe-bench-verified",
            scores={"openai/gpt-5.2": 72.8},
            breakdowns={"coding": {"openai/gpt-5.2": 90.0}},
            updated="2026-02-17",
        )
        merged = sb.apply_results(self.benchmarks(), [result], "2026-12-07")
        self.assertEqual(merged["benchmarks"][1]["updated"], "2026-02-17")

    def test_merging_does_not_mutate_input(self):
        original = self.benchmarks()
        snapshot = copy.deepcopy(original)
        sb.apply_results(
            original,
            [sb.AdapterResult(benchmark_id="swe-bench-verified", scores={"openai/gpt-5.2": 1.0})],
            "2026-12-07",
        )
        self.assertEqual(original, snapshot)


class ValidationTests(unittest.TestCase):
    def valid(self):
        return {
            "models": {"models": MODELS},
            "benchmarks": {
                "asOf": "2026-12-07",
                "notes": "note",
                "benchmarks": [
                    {
                        "id": "deepswe-1.1",
                        "name": "DeepSWE",
                        "category": "reasoning",
                        "unit": "%",
                        "higherIsBetter": True,
                        "source": "Fireworks",
                        "sourceUrl": "https://example.com",
                        "updated": "2026-12-07",
                        "description": "desc",
                        "coverage": "partial",
                    }
                ],
                "scores": {
                    "openai/gpt-5.2": {"deepswe-1.1": 91.0},
                    "openai/gpt-5.2::high": {"deepswe-1.1": 90.0},
                },
                "entries": {
                    "deepswe-1.1": {
                        "openai/gpt-5.2::high": {
                            "modelId": "openai/gpt-5.2",
                            "name": "GPT-5.2 (High)",
                            "variant": "High",
                            "rank": 1,
                        }
                    }
                },
            },
            "aliases": {"deepswe-1.1": {"GPT 5.2": "openai/gpt-5.2"}},
        }

    def test_valid_snapshot(self):
        data = self.valid()
        self.assertEqual(sb.validate(data["models"], data["benchmarks"], data["aliases"]), [])

    def test_unknown_entry_model(self):
        data = self.valid()
        data["benchmarks"]["entries"]["deepswe-1.1"]["openai/gpt-5.2::high"][
            "modelId"
        ] = "missing/model"
        errors = sb.validate(data["models"], data["benchmarks"], data["aliases"])
        self.assertTrue(any("entry references unknown model" in error for error in errors))

    def test_unknown_alias_target(self):
        data = self.valid()
        data["aliases"]["deepswe-1.1"]["GPT 5.2"] = "missing/model"
        errors = sb.validate(data["models"], data["benchmarks"], data["aliases"])
        self.assertTrue(any("unknown model id" in error for error in errors))

    def test_out_of_range_percent(self):
        data = self.valid()
        data["benchmarks"]["scores"]["openai/gpt-5.2"]["deepswe-1.1"] = 101
        errors = sb.validate(data["models"], data["benchmarks"], data["aliases"])
        self.assertTrue(any("outside 0..100" in error for error in errors))

    def test_breakdown_out_of_range_percent(self):
        data = self.valid()
        data["benchmarks"]["breakdowns"] = {
            "deepswe-1.1": {"openai/gpt-5.2": {"coding": 101}}
        }
        errors = sb.validate(data["models"], data["benchmarks"], data["aliases"])
        self.assertTrue(any("outside 0..100" in error for error in errors))


class PruneMissingModelsTests(unittest.TestCase):
    def test_removes_scores_entries_breakdowns_and_aliases(self):
        models = {"models": MODELS}
        benchmarks = {
            "scores": {
                "openai/gpt-5.2": {"deepswe-1.1": 91.0},
                "missing/model": {"deepswe-1.1": 50.0},
                "missing/model::default": {"deepswe-1.1": 50.0},
            },
            "entries": {
                "deepswe-1.1": {
                    "missing/model::default": {
                        "modelId": "missing/model",
                        "name": "Missing (Max)",
                    }
                }
            },
            "breakdowns": {
                "deepswe-1.1": {
                    "openai/gpt-5.2": {"coding": 90.0},
                    "missing/model": {"coding": 50.0},
                }
            },
        }
        aliases = {
            "deepswe-1.1": {
                "GPT 5.2": "openai/gpt-5.2",
                "Missing": "missing/model",
            }
        }
        removed = sb.prune_missing_models(models, benchmarks, aliases)
        self.assertEqual(list(benchmarks["scores"]), ["openai/gpt-5.2"])
        self.assertNotIn("entries", benchmarks)
        self.assertEqual(list(benchmarks["breakdowns"]["deepswe-1.1"]), ["openai/gpt-5.2"])
        self.assertEqual(list(aliases["deepswe-1.1"]), ["GPT 5.2"])
        self.assertEqual(
            removed, {"scores": 2, "entries": 1, "breakdowns": 1, "aliases": 1}
        )


def benchmark_definition(benchmark_id):
    return {
        "id": benchmark_id,
        "name": benchmark_id,
        "category": "reasoning",
        "unit": "%",
        "higherIsBetter": True,
        "source": "fixture",
        "sourceUrl": "https://example.com",
        "updated": "2026-12-07",
        "description": "fixture",
        "coverage": "partial",
    }


def model_scores(count, benchmark_id):
    return {"model-%d" % i: {benchmark_id: 1000.0 + i} for i in range(count)}


def model_ids(count):
    return {"model-%d" % i for i in range(count)}


def adapter_result(count, benchmark_id):
    return sb.AdapterResult(
        benchmark_id,
        scores={"model-%d" % i: 1000.0 + i for i in range(count)},
    )


class RefreshGuardTests(unittest.TestCase):
    def guard(self, old, new, benchmark_id="lmarena-agent"):
        benchmarks = {"scores": model_scores(old, benchmark_id)}
        return sb.refresh_guard_errors(
            benchmarks, [adapter_result(new, benchmark_id)], model_ids(old)
        )

    def test_small_drop_passes(self):
        self.assertEqual(self.guard(100, 95), [])

    def test_large_drop_fails(self):
        self.assertTrue(self.guard(100, 89))

    def test_tiny_previous_snapshot_is_not_guarded(self):
        self.assertEqual(self.guard(5, 1), [])

    def test_livebench_floor_allows_a_larger_drop(self):
        self.assertEqual(self.guard(40, 29, "livebench"), [])

    def test_agent_floor_blocks_a_fifteen_percent_drop(self):
        self.assertTrue(self.guard(100, 85, "lmarena-agent"))

    def test_retired_models_do_not_count_as_a_drop(self):
        old_scores = model_scores(95, "lmarena-agent")
        for i in range(20):
            old_scores["retired/%d" % i] = {"lmarena-agent": 900.0}
        benchmarks = {"scores": old_scores}
        result = adapter_result(95, "lmarena-agent")
        self.assertEqual(
            sb.refresh_guard_errors(benchmarks, [result], model_ids(95)), []
        )

    def test_scored_entries_without_metadata_still_count(self):
        scores = {
            "model-0::v%d" % i: {"lmarena-agent": 100.0} for i in range(10)
        }
        result = sb.AdapterResult(
            "lmarena-agent",
            entry_scores={"model-0::v%d" % i: 100.0 for i in range(5)},
        )
        errors = sb.refresh_guard_errors({"scores": scores}, [result], model_ids(1))
        self.assertTrue(errors)

    def test_metadata_without_scores_does_not_count(self):
        scores = {"model-0::s%d" % i: {"lmarena-agent": 100.0} for i in range(5)}
        entries = {
            "lmarena-agent": {
                "model-0::s%d" % i: {"modelId": "model-0"} for i in range(10)
            }
        }
        result = sb.AdapterResult(
            "lmarena-agent",
            entry_scores={"model-0::s%d" % i: 100.0 for i in range(5)},
        )
        self.assertEqual(
            sb.refresh_guard_errors(
                {"scores": scores, "entries": entries}, [result], model_ids(1)
            ),
            [],
        )

    def test_retired_entries_without_metadata_do_not_count(self):
        scores = {"model-0::v%d" % i: {"lmarena-agent": 100.0} for i in range(5)}
        for i in range(20):
            scores["retired/%d::default" % i] = {"lmarena-agent": 900.0}
        result = sb.AdapterResult(
            "lmarena-agent",
            entry_scores={"model-0::v%d" % i: 100.0 for i in range(5)},
        )
        self.assertEqual(
            sb.refresh_guard_errors({"scores": scores}, [result], model_ids(1)),
            [],
        )

    def guard_breakdowns(self, old, new, models=1):
        benchmark_id = "livebench"
        scores = {"model-%d" % i: {benchmark_id: 1.0} for i in range(models)}
        benchmarks = {
            "scores": scores,
            "breakdowns": {benchmark_id: old},
        }
        result = sb.AdapterResult(benchmark_id, scores=scores, breakdowns=new)
        return sb.refresh_guard_errors(benchmarks, [result], model_ids(models))

    def test_partial_breakdown_refresh_is_refused(self):
        old = {"model-0": {"coding": 90.0, "math": 80.0, "chinese": 70.0}}
        new = {"coding": {"model-0": 90.0}}
        self.assertTrue(self.guard_breakdowns(old, new))

    def test_complete_breakdown_refresh_passes(self):
        old = {"model-0": {"coding": 90.0, "math": 80.0, "chinese": 70.0}}
        new = {
            "coding": {"model-0": 90.0},
            "math": {"model-0": 80.0},
            "chinese": {"model-0": 70.0},
        }
        self.assertEqual(self.guard_breakdowns(old, new), [])

    def test_empty_breakdown_refresh_is_refused_when_old_rows_exist(self):
        old = {"model-0": {"coding": 90.0, "math": 80.0}}
        errors = self.guard_breakdowns(old, {})
        self.assertTrue(any("no breakdown rows were parsed" in error for error in errors))

    def test_empty_breakdown_refresh_passes_without_old_rows(self):
        self.assertEqual(self.guard_breakdowns({}, {}), [])

    def run_main(self, force, result=None, breakdowns=None, strict=False, dry_run=True):
        benchmark_id = "lmarena-agent"
        models_file = {
            "models": [{"id": model_id} for model_id in sorted(model_ids(100))]
        }
        benchmarks = {
            "asOf": "2026-12-07",
            "notes": "note",
            "benchmarks": [benchmark_definition(benchmark_id)],
            "scores": model_scores(100, benchmark_id),
        }
        if breakdowns is not None:
            benchmarks["breakdowns"] = {benchmark_id: breakdowns}
        if result is None:
            result = adapter_result(85, benchmark_id)
        argv = ["--refresh", benchmark_id]
        if dry_run:
            argv.append("--dry-run")
        if force:
            argv.append("--force")
        if strict:
            argv.append("--strict")
        strict_errors = (
            ["livebench: release_discovery_failed"] if strict else []
        )

        def fake_load(path):
            return {sb.MODELS: models_file, sb.BENCHMARKS: benchmarks, sb.ALIASES: {}}[path]

        with mock.patch.object(sb, "load", side_effect=fake_load), mock.patch.object(
            sb, "load_unmapped", return_value={}
        ), mock.patch.object(
            sb, "run_refresh", return_value=([result], strict_errors)
        ), mock.patch.object(
            sb, "validate", return_value=[]
        ), mock.patch.object(
            sb, "save"
        ) as save:
            code = sb.main(argv)
        return code, save

    def test_main_refuses_a_guarded_refresh_without_writing(self):
        code, save = self.run_main(force=False)
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 0)

    def test_force_allows_the_guarded_refresh(self):
        code, save = self.run_main(force=True)
        self.assertEqual(code, 0)
        self.assertEqual(save.call_count, 0)  # --dry-run still writes nothing

    def full_result(self, count=100):
        return sb.AdapterResult(
            "lmarena-agent",
            scores={"model-%d" % i: 1000.0 for i in range(count)},
        )

    def test_partial_breakdown_refresh_is_refused_by_main(self):
        old = {"model-0": {"coding": 90.0, "math": 80.0, "chinese": 70.0}}
        result = sb.AdapterResult(
            "lmarena-agent",
            scores={"model-%d" % i: 1000.0 for i in range(100)},
            breakdowns={"coding": {"model-0": 90.0}},
        )
        code, save = self.run_main(force=False, result=result, breakdowns=old)
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 0)

    def test_force_allows_a_partial_breakdown_refresh(self):
        old = {"model-0": {"coding": 90.0, "math": 80.0, "chinese": 70.0}}
        result = sb.AdapterResult(
            "lmarena-agent",
            scores={"model-%d" % i: 1000.0 for i in range(100)},
            breakdowns={"coding": {"model-0": 90.0}},
        )
        code, save = self.run_main(force=True, result=result, breakdowns=old)
        self.assertEqual(code, 0)
        self.assertEqual(save.call_count, 0)

    def test_force_allows_an_empty_breakdown_refresh(self):
        old = {"model-0": {"coding": 90.0}}
        result = sb.AdapterResult(
            "lmarena-agent",
            scores={"model-%d" % i: 1000.0 for i in range(100)},
            breakdowns={},
        )
        code, save = self.run_main(force=True, result=result, breakdowns=old)
        self.assertEqual(code, 0)
        self.assertEqual(save.call_count, 0)

    def test_main_returns_one_when_a_strict_refresh_falls_back(self):
        code, save = self.run_main(
            force=False, result=self.full_result(100), strict=True
        )
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 0)

    def test_strict_fallback_writes_then_fails(self):
        code, save = self.run_main(
            force=False, result=self.full_result(100), strict=True, dry_run=False
        )
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 1)
        self.assertEqual(save.call_args_list[0].args[0], sb.BENCHMARKS)

    def test_force_and_strict_together_override_the_guard_but_still_fail(self):
        code, save = self.run_main(
            force=True,
            result=adapter_result(85, "lmarena-agent"),
            strict=True,
            dry_run=False,
        )
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 1)
        self.assertEqual(save.call_args_list[0].args[0], sb.BENCHMARKS)


class FallbackTests(unittest.TestCase):
    def test_livebench_reports_a_missing_bundle(self):
        adapter = sb.LiveBenchAdapter()
        with mock.patch.object(sb, "http_text", return_value="<html></html>"):
            value, reason = adapter._latest_release()
        self.assertEqual(value, adapter.default_release)
        self.assertEqual(reason, "release_discovery_failed")

    def test_bfcl_reports_a_failed_listing(self):
        adapter = sb.BfclAdapter()
        with mock.patch.object(sb, "http_json", side_effect=sb.AdapterError("boom")):
            value, reason = adapter._latest_date()
        self.assertEqual(value, adapter.fallback_date)
        self.assertEqual(reason, "date_discovery_failed")

    def test_run_refresh_warns_and_fails_strictly(self):
        adapter = mock.Mock()
        adapter.cache_name = "livebench"
        adapter.parse.return_value = sb.AdapterResult(
            "livebench", fallbacks=["release_discovery_failed"]
        )
        buffer = io.StringIO()
        with mock.patch.dict(sb.ADAPTER_BY_ID, {"livebench": adapter}), mock.patch.object(
            sb, "load_payload", return_value=({}, "2026-12-01", None)
        ), mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "false"}), contextlib.redirect_stdout(
            buffer
        ):
            results, errors = sb.run_refresh(["livebench"], {}, {}, strict=True)
        self.assertEqual(len(results), 1)
        self.assertTrue(any("release_discovery_failed" in error for error in errors))
        self.assertIn(
            "WARNING: livebench: release_discovery_failed", buffer.getvalue()
        )

    def test_run_refresh_uses_actions_warning_syntax_in_ci(self):
        adapter = mock.Mock()
        adapter.cache_name = "livebench"
        adapter.parse.return_value = sb.AdapterResult(
            "livebench", fallbacks=["release_discovery_failed"]
        )
        buffer = io.StringIO()
        with mock.patch.dict(sb.ADAPTER_BY_ID, {"livebench": adapter}), mock.patch.object(
            sb, "load_payload", return_value=({}, "2026-12-01", None)
        ), mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}), contextlib.redirect_stdout(
            buffer
        ):
            sb.run_refresh(["livebench"], {}, {}, strict=False)
        self.assertIn(
            "::warning:: livebench: release_discovery_failed", buffer.getvalue()
        )

    def test_run_refresh_does_not_fail_non_strict(self):
        adapter = mock.Mock()
        adapter.cache_name = "livebench"
        adapter.parse.return_value = sb.AdapterResult(
            "livebench", fallbacks=["release_discovery_failed"]
        )
        with mock.patch.dict(sb.ADAPTER_BY_ID, {"livebench": adapter}), mock.patch.object(
            sb, "load_payload", return_value=({}, "2026-12-01", None)
        ):
            _, errors = sb.run_refresh(["livebench"], {}, {}, strict=False)
        self.assertEqual(errors, [])

    def test_offline_without_cache_fails_strict(self):
        adapter = mock.Mock()
        adapter.cache_name = "livebench"
        with mock.patch.dict(sb.ADAPTER_BY_ID, {"livebench": adapter}), mock.patch.object(
            sb, "read_cache", return_value=(None, None)
        ):
            results, errors = sb.run_refresh(
                ["livebench"], {}, {}, offline=True, strict=True
            )
        self.assertTrue(results[0].skipped)
        self.assertTrue(any("no cached payload" in error for error in errors))


class CacheFallbackTests(unittest.TestCase):
    """A failed fetch that reuses the cache must warn, and fail under --strict."""

    def run_refresh(self, strict, cache_at="2026-12-01"):
        adapter = mock.Mock()
        adapter.cache_name = "livebench"
        adapter.fetch.side_effect = sb.AdapterError("network down")
        adapter.parse.return_value = sb.AdapterResult(
            "livebench", scores={"model-0": 1.0}
        )
        buffer = io.StringIO()
        with mock.patch.dict(sb.ADAPTER_BY_ID, {"livebench": adapter}), mock.patch.object(
            sb, "read_cache", return_value=({}, cache_at)
        ), mock.patch.object(sb, "write_cache") as write_cache, mock.patch.dict(
            os.environ, {"GITHUB_ACTIONS": "true"}
        ), contextlib.redirect_stdout(buffer):
            results, errors = sb.run_refresh(["livebench"], {}, {}, strict=strict)
        write_cache.assert_not_called()
        return results, errors, buffer.getvalue()

    def test_strict_reports_a_cache_fallback(self):
        results, errors, output = self.run_refresh(strict=True)
        self.assertEqual(len(results), 1)
        self.assertIn("::warning:: livebench: cache_fallback:2026-12-01", output)
        self.assertIn("livebench: cache_fallback:2026-12-01", errors)
        # One annotated warning only; no separate "  warning:" duplicate.
        self.assertEqual(output.count("cache_fallback"), 1)
        self.assertNotIn("  warning:", output)

    def test_non_strict_only_warns(self):
        _, errors, output = self.run_refresh(strict=False)
        self.assertIn("cache_fallback:2026-12-01", output)
        self.assertEqual(output.count("cache_fallback"), 1)
        self.assertEqual(errors, [])

    def test_missing_cache_date_is_still_reported(self):
        _, errors, _ = self.run_refresh(strict=True, cache_at=None)
        self.assertTrue(any("cache_fallback:unknown-date" in error for error in errors))


class PruneWriteOrderTests(unittest.TestCase):
    def run_prune(self, gone_scores=3, gone_aliases=2, validate_errors=None, argv=None):
        models_file = {"models": [{"id": "keep/model"}]}
        scores = {"keep/model": {"lmarena-agent": 1000.0}}
        entries = {"lmarena-agent": {}}
        aliases_map = {"Keep": "keep/model"}
        for i in range(gone_scores):
            scores["gone/%d" % i] = {"lmarena-agent": 900.0}
            entries["lmarena-agent"]["gone/%d::default" % i] = {
                "modelId": "gone/%d" % i,
                "name": "Gone %d" % i,
            }
        for i in range(gone_aliases):
            aliases_map["Gone %d" % i] = "gone/%d" % i
        benchmarks = {
            "asOf": "2026-12-07",
            "notes": "note",
            "benchmarks": [benchmark_definition("lmarena-agent")],
            "scores": scores,
            "entries": entries,
        }
        aliases = {"lmarena-agent": aliases_map}
        errors = list(validate_errors or [])

        def fake_load(path):
            return {
                sb.MODELS: models_file,
                sb.BENCHMARKS: benchmarks,
                sb.ALIASES: aliases,
            }[path]

        with mock.patch.object(sb, "load", side_effect=fake_load), mock.patch.object(
            sb, "validate", return_value=errors
        ), mock.patch.object(sb, "save") as save:
            code = sb.main(argv if argv is not None else ["--prune"])
        return code, save

    def saved_paths(self, save):
        return [call.args[0] for call in save.call_args_list]

    def test_validation_failure_writes_nothing(self):
        code, save = self.run_prune(validate_errors=["benchmark snapshot is broken"])
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 0)

    def test_valid_prune_saves_benchmarks_then_aliases_once(self):
        code, save = self.run_prune()
        self.assertEqual(code, 0)
        self.assertEqual(self.saved_paths(save), [sb.BENCHMARKS, sb.ALIASES])

    def test_dry_run_writes_nothing(self):
        code, save = self.run_prune(argv=["--prune", "--dry-run"])
        self.assertEqual(code, 0)
        self.assertEqual(save.call_count, 0)

    def test_large_prune_is_refused(self):
        code, save = self.run_prune(gone_scores=15, gone_aliases=6)
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 0)

    def test_force_allows_a_large_prune(self):
        code, save = self.run_prune(
            gone_scores=15, gone_aliases=6, argv=["--prune", "--force"]
        )
        self.assertEqual(code, 0)
        self.assertEqual(self.saved_paths(save), [sb.BENCHMARKS, sb.ALIASES])

    def test_guard_message_reports_the_real_limit(self):
        errors = sb.prune_guard_errors({"scores": 49, "aliases": 6}, 486, 55)
        self.assertTrue(any("more than the 48 allowed" in error for error in errors))
        self.assertTrue(any("more than the 5 allowed" in error for error in errors))

    def test_prune_does_not_mutate_the_loaded_objects(self):
        models_file = {"models": [{"id": "keep/model"}]}
        benchmarks = {
            "asOf": "2026-12-07",
            "notes": "note",
            "benchmarks": [benchmark_definition("lmarena-agent")],
            "scores": {
                "keep/model": {"lmarena-agent": 1000.0},
                "gone/1": {"lmarena-agent": 900.0},
            },
        }
        aliases = {"lmarena-agent": {"Keep": "keep/model", "Gone": "gone/1"}}
        before_benchmarks = copy.deepcopy(benchmarks)
        before_aliases = copy.deepcopy(aliases)

        def fake_load(path):
            return {
                sb.MODELS: models_file,
                sb.BENCHMARKS: benchmarks,
                sb.ALIASES: aliases,
            }[path]

        with mock.patch.object(sb, "load", side_effect=fake_load), mock.patch.object(
            sb, "validate", return_value=[]
        ), mock.patch.object(sb, "save"):
            self.assertEqual(sb.main(["--prune"]), 0)
        self.assertEqual(benchmarks, before_benchmarks)
        self.assertEqual(aliases, before_aliases)

    def run_prune_refresh(self, results, extra=()):
        model_ids = ["keep/model"] + ["model-%d" % i for i in range(100)]
        models_file = {"models": [{"id": model_id} for model_id in model_ids]}
        scores = {model_id: {"lmarena-agent": 1000.0} for model_id in model_ids}
        for i in range(3):
            scores["gone/%d" % i] = {"lmarena-agent": 900.0}
        benchmarks = {
            "asOf": "2026-12-07",
            "notes": "note",
            "benchmarks": [benchmark_definition("lmarena-agent")],
            "scores": scores,
        }
        aliases = {
            "lmarena-agent": {
                "Keep": "keep/model",
                "Gone 0": "gone/0",
                "Gone 1": "gone/1",
            }
        }

        def fake_load(path):
            return {
                sb.MODELS: models_file,
                sb.BENCHMARKS: benchmarks,
                sb.ALIASES: aliases,
            }[path]

        argv = ["--prune", "--refresh", "lmarena-agent", *extra]
        with mock.patch.object(sb, "load", side_effect=fake_load), mock.patch.object(
            sb, "load_unmapped", return_value={}
        ), mock.patch.object(
            sb, "run_refresh", return_value=(results, [])
        ), mock.patch.object(
            sb, "validate", return_value=[]
        ), mock.patch.object(
            sb, "save"
        ) as save:
            code = sb.main(argv)
        return code, save

    def test_prune_refresh_guard_failure_writes_nothing(self):
        code, save = self.run_prune_refresh([adapter_result(85, "lmarena-agent")])
        self.assertEqual(code, 1)
        self.assertEqual(save.call_count, 0)

    def test_prune_is_saved_when_refresh_produces_no_scores(self):
        skipped = sb.AdapterResult("lmarena-agent", skipped=True, reason="offline")
        code, save = self.run_prune_refresh([skipped])
        self.assertEqual(code, 0)
        self.assertEqual(self.saved_paths(save), [sb.BENCHMARKS, sb.ALIASES])

    def test_prune_is_not_saved_in_dry_run_with_no_scores(self):
        skipped = sb.AdapterResult("lmarena-agent", skipped=True, reason="offline")
        code, save = self.run_prune_refresh([skipped], extra=["--dry-run"])
        self.assertEqual(code, 0)
        self.assertEqual(save.call_count, 0)

    def test_refresh_prunes_retired_rows_and_aliases_without_prune_flag(self):
        model_ids_list = ["keep/model"] + ["model-%d" % i for i in range(100)]
        models_file = {"models": [{"id": model_id} for model_id in model_ids_list]}
        scores = {
            model_id: {"lmarena-agent": 1000.0} for model_id in model_ids_list
        }
        scores["gone/model"] = {"lmarena-agent": 900.0}
        benchmarks = {
            "asOf": "2026-12-07",
            "notes": "note",
            "benchmarks": [benchmark_definition("lmarena-agent")],
            "scores": scores,
        }
        aliases = {
            "lmarena-agent": {
                "Keep": "keep/model",
                "Gone": "gone/model",
            }
        }
        seen_aliases = {}
        result = sb.AdapterResult(
            "lmarena-agent",
            scores={"model-%d" % i: 1000.0 + i for i in range(100)},
        )

        def fake_load(path):
            return {
                sb.MODELS: models_file,
                sb.BENCHMARKS: benchmarks,
                sb.ALIASES: aliases,
            }[path]

        def fake_run_refresh(ids, passed_aliases, index, **kwargs):
            seen_aliases.update(copy.deepcopy(passed_aliases))
            return [result], []

        with mock.patch.object(sb, "load", side_effect=fake_load), mock.patch.object(
            sb, "load_unmapped", return_value={}
        ), mock.patch.object(
            sb, "run_refresh", side_effect=fake_run_refresh
        ), mock.patch.object(
            sb, "validate", return_value=[]
        ), mock.patch.object(
            sb, "save"
        ) as save:
            code = sb.main(["--refresh", "lmarena-agent"])

        self.assertEqual(code, 0)
        self.assertEqual(seen_aliases["lmarena-agent"], {"Keep": "keep/model"})
        self.assertEqual(self.saved_paths(save), [sb.BENCHMARKS, sb.ALIASES])
        saved_aliases = save.call_args_list[1].args[1]
        self.assertEqual(saved_aliases["lmarena-agent"], {"Keep": "keep/model"})


class FakeHeaders(dict):
    def __init__(self, mapping=None, charset="utf-8"):
        super().__init__(mapping or {})
        self.charset = charset

    def get_content_charset(self):
        return self.charset


class FakeResponse:
    def __init__(self, body, headers):
        self.body = body
        self.headers = headers
        self.offset = 0

    def read(self, size=-1):
        if size is None or size < 0:
            size = len(self.body) - self.offset
        chunk = self.body[self.offset : self.offset + size]
        self.offset += len(chunk)
        return chunk

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class HttpTextTests(unittest.TestCase):
    def call(self, body, charset="utf-8", length=None):
        headers = FakeHeaders(
            {} if length is None else {"Content-Length": str(length)}, charset
        )
        response = FakeResponse(body, headers)
        with mock.patch.object(sb.urllib.request, "urlopen", return_value=response):
            return sb.http_text("https://example.com")

    def test_decodes_with_the_declared_charset(self):
        self.assertEqual(
            self.call("héllo".encode("latin-1"), charset="latin-1"), "héllo"
        )

    def test_rejects_a_declared_oversize_body(self):
        with self.assertRaises(sb.AdapterError):
            self.call(b"", length=sb.MAX_DOWNLOAD_BYTES + 1)

    def test_rejects_a_streamed_oversize_body(self):
        with self.assertRaises(sb.AdapterError):
            sb.read_limited(FakeResponse(b"0123456789ab", FakeHeaders()), limit=10)

    def test_falls_back_for_an_unknown_charset(self):
        self.assertEqual(self.call(b"\xffok", charset="x-unknown"), "�ok")

    def test_falls_back_for_undecodable_bytes(self):
        self.assertEqual(self.call(b"\xffok", charset="utf-8"), "�ok")

    def test_ignores_an_invalid_content_length(self):
        self.assertEqual(self.call(b"ok", length="abc"), "ok")


class HttpHelperTests(unittest.TestCase):
    def test_version_helpers(self):
        self.assertEqual(sb._version_major("2.0.0"), 2)
        self.assertEqual(sb._version_major(None), 0)
        self.assertEqual(sb._version_tuple("2.0.1"), (2, 0, 1))
        self.assertEqual(sb._version_tuple(""), (0,))


if __name__ == "__main__":
    unittest.main()
