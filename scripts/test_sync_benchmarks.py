# -*- coding: utf-8 -*-
"""Unit tests for the benchmark adapters and merge rules."""

import copy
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
            {"model_name": "Claude Opus 4.6", "rating": 999.0, "category": "coding", "leaderboard_publish_date": "2026-11-22"},
        ]
        return {"rows": rows, "num_rows_total": len(rows), "publish_date": "2026-11-22"}

    def test_plain_configuration_wins_and_plus_is_not_lost(self):
        result = sb.LmArenaAdapter().parse(self.payload(), "", {}, model_index())
        self.assertEqual(result.scores["anthropic/claude-opus-4-6"], 1496.5)
        self.assertEqual(result.scores["google/gemini-4-carbon"], 1526.5)
        self.assertEqual(result.scores["cohere/command-r-plus"], 1276.4)
        self.assertEqual(result.scores["cohere/command-r"], 1227.0)
        self.assertIn("DeepSeek V3 (0324)", result.unresolved)
        self.assertEqual(result.updated, "2026-11-22")

    def test_only_overall_category_is_used(self):
        result = sb.LmArenaAdapter().parse(self.payload(), "", {}, model_index())
        self.assertNotEqual(result.scores["anthropic/claude-opus-4-6"], 999.0)


class ArtificialAnalysisAdapterTests(unittest.TestCase):
    payload = {
        "fetched_at": "2026-12-07",
        "data": [
            {
                "name": "Claude Opus 5.5 (xhigh with fallback)",
                "evaluations": {"gpqa_diamond": 0.87, "aime_2026": 0.95},
            },
            {
                "name": "GPT-6 Luna (Max)",
                "evaluations": {"gpqa_diamond": 0.81, "aime": 0.9},
            },
            {
                "name": "GPT-6 Luna (High)",
                "evaluations": {"gpqa_diamond": 0.79, "aime_2026": 0.88},
            },
            {
                "name": "Old Model",
                "evaluations": {"aime_2025": 0.99},
            },
            {"name": "No Evaluations", "evaluations": {}},
        ],
    }

    def adapter(self, benchmark_id, keys):
        return sb.ArtificialAnalysisAdapter(benchmark_id, keys)

    def test_gpqa_uses_best_published_configuration(self):
        result = self.adapter("gpqa-diamond", ("gpqa_diamond", "gpqa")).parse(
            self.payload, "", {}, model_index()
        )
        self.assertEqual(result.scores["anthropic/claude-opus-5-5"], 87.0)
        self.assertEqual(result.scores["openai/gpt-6-luna"], 81.0)
        self.assertEqual(result.updated, "2026-12-07")

    def test_aime_accepts_2026_key_and_rejects_other_years(self):
        result = self.adapter("aime-2026", ("aime_2026", "aime2026")).parse(
            self.payload, "", {}, model_index()
        )
        self.assertEqual(result.scores["anthropic/claude-opus-5-5"], 95.0)
        self.assertEqual(result.scores["openai/gpt-6-luna"], 88.0)
        self.assertNotIn("Old Model", result.matches)
        self.assertNotIn("GPT-6 Luna (Max)", result.matches)

    def test_aime_reports_when_only_the_2025_field_exists(self):
        payload = {
            "data": [
                {"name": "GPT-6 Luna", "evaluations": {"aime": 0.9}},
            ]
        }
        result = self.adapter("aime-2026", ("aime_2026", "aime2026")).parse(
            payload, "", {}, model_index()
        )
        self.assertEqual(result.scores, {})
        self.assertIn("AIME 2025", result.note)

    def test_percent_normalization(self):
        self.assertEqual(sb._percent(0.917), 91.7)
        self.assertEqual(sb._percent(91.7), 91.7)
        self.assertEqual(sb._percent(1), 100.0)
        self.assertEqual(sb._percent("0.5"), 50.0)
        with self.assertRaises(ValueError):
            sb._percent(150)
        with self.assertRaises(ValueError):
            sb._percent(True)

    def test_missing_api_key_is_unavailable(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(sb.AdapterUnavailable):
                self.adapter("gpqa-diamond", ("gpqa_diamond",)).fetch()

    def test_fetch_paginates_and_reads_the_key(self):
        pages = [
            {"data": [{"name": "A"}], "pagination": {"page": 1, "total_pages": 2}},
            {"data": [{"name": "B"}], "pagination": {"page": 2, "total_pages": 2}},
        ]
        with mock.patch.dict(
            os.environ, {"ARTIFICIAL_ANALYSIS_API_KEY": "test-key"}, clear=True
        ):
            with mock.patch.object(sb, "http_json", side_effect=pages) as fetch:
                payload = self.adapter("gpqa-diamond", ("gpqa_diamond",)).fetch()
        self.assertEqual([item["name"] for item in payload["data"]], ["A", "B"])
        self.assertIn("page=2", fetch.call_args_list[1][0][0])
        self.assertEqual(fetch.call_args_list[0][1]["headers"]["x-api-key"], "test-key")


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
                        "id": "gpqa-diamond",
                        "name": "GPQA",
                        "category": "reasoning",
                        "unit": "%",
                        "higherIsBetter": True,
                        "source": "Artificial Analysis",
                        "sourceUrl": "https://example.com",
                        "updated": "2026-12-07",
                        "description": "desc",
                        "coverage": "partial",
                    }
                ],
                "scores": {"openai/gpt-5.2": {"gpqa-diamond": 91.0}},
            },
            "aliases": {"gpqa-diamond": {"GPT 5.2": "openai/gpt-5.2"}},
        }

    def test_valid_snapshot(self):
        data = self.valid()
        self.assertEqual(sb.validate(data["models"], data["benchmarks"], data["aliases"]), [])

    def test_unknown_alias_target(self):
        data = self.valid()
        data["aliases"]["gpqa-diamond"]["GPT 5.2"] = "missing/model"
        errors = sb.validate(data["models"], data["benchmarks"], data["aliases"])
        self.assertTrue(any("unknown model id" in error for error in errors))

    def test_out_of_range_percent(self):
        data = self.valid()
        data["benchmarks"]["scores"]["openai/gpt-5.2"]["gpqa-diamond"] = 101
        errors = sb.validate(data["models"], data["benchmarks"], data["aliases"])
        self.assertTrue(any("outside 0..100" in error for error in errors))


class HttpHelperTests(unittest.TestCase):
    def test_add_query_preserves_existing_parameters(self):
        self.assertEqual(
            sb._add_query("https://example.com/api?key=1", page=2),
            "https://example.com/api?key=1&page=2",
        )

    def test_version_helpers(self):
        self.assertEqual(sb._version_major("2.0.0"), 2)
        self.assertEqual(sb._version_major(None), 0)
        self.assertEqual(sb._version_tuple("2.0.1"), (2, 0, 1))
        self.assertEqual(sb._version_tuple(""), (0,))


if __name__ == "__main__":
    unittest.main()
