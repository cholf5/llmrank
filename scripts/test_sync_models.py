# -*- coding: utf-8 -*-
"""Unit tests for model price selection."""

import datetime
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import sync_models as sm


def listing(pid, mid, cost, name=None):
    model = {"cost": cost}
    if name:
        model["name"] = name
    return (pid, mid, model)


class ListingPricedTest(unittest.TestCase):
    def test_positive_input_or_output_is_paid(self):
        self.assertTrue(sm.listing_priced({"cost": {"input": 0.1, "output": 0}}))
        self.assertTrue(sm.listing_priced({"cost": {"input": 0, "output": 0.5}}))

    def test_zero_or_missing_cost_is_not_paid(self):
        self.assertFalse(sm.listing_priced({"cost": {"input": 0, "output": 0}}))
        self.assertFalse(sm.listing_priced({"cost": {}}))
        self.assertFalse(sm.listing_priced({}))

    def test_non_numeric_cost_is_not_paid(self):
        self.assertFalse(sm.listing_priced({"cost": {"input": True, "output": False}}))
        self.assertFalse(
            sm.listing_priced({"cost": {"input": "1.0", "output": "2.0"}})
        )
        self.assertFalse(sm.listing_priced({"cost": {"input": {"x": 1}}}))


class PickPriceListingTest(unittest.TestCase):
    def test_prefers_paid_first_party_listing_over_free_sku(self):
        free = listing("openai", "gpt:free", {"input": 0, "output": 0})
        paid = listing("openai", "gpt", {"input": 1.0, "output": 4.0})
        self.assertIs(sm.pick_price_listing([free, paid], "openai", "openai/gpt"), paid)

    def test_ignores_third_party_when_no_first_party_listing_exists(self):
        reseller = listing("openrouter", "acme/model", {"input": 0.07, "output": 0.5})
        self.assertIsNone(sm.pick_price_listing([reseller], "acme", "acme/model"))

    def test_keeps_first_party_free_listing_over_third_party_price(self):
        own_free = listing("nvidia", "nemotron", {"input": 0, "output": 0})
        reseller = listing("openrouter", "nemotron", {"input": 0.5, "output": 2.15})
        self.assertIs(
            sm.pick_price_listing([own_free, reseller], "nvidia", "nvidia/nemotron"),
            own_free,
        )

    def test_keeps_representative_listing_when_every_first_party_listing_is_free(self):
        free = listing("amd", "minicpm", {"input": 0, "output": 0})
        alt = listing("amd-tokenlab", "minicpm", {"input": 0, "output": 0})
        self.assertIs(sm.pick_price_listing([free, alt], "amd", "amd/minicpm"), free)

    def test_missing_cost_does_not_count_as_paid(self):
        missing = listing("acme", "model", None)
        paid = listing("acme", "model-pro", {"input": 0.1, "output": 0.2})
        self.assertIs(
            sm.pick_price_listing([missing, paid], "acme", "acme/model"), paid
        )

    def test_alias_platform_counts_as_first_party(self):
        volc = listing("volcengine", "seed-2.0-pro", {"input": 0.14, "output": 0.55})
        reseller = listing("openrouter", "seed-2.0-pro", {"input": 0.3, "output": 1.2})
        self.assertIs(
            sm.pick_price_listing(
                [reseller, volc], "bytedance-seed", "bytedance-seed/seed-2.0-pro"
            ),
            volc,
        )

    def test_any_other_lab_is_not_first_party(self):
        volc = listing("volcengine", "model", {"input": 0.14, "output": 0.55})
        self.assertIsNone(sm.pick_price_listing([volc], "acme", "acme/model"))

    def test_bailing_counts_as_first_party_for_inclusionai(self):
        bailing = listing("bailing", "ling-3.0-flash", {"input": 0.075, "output": 0.224})
        reseller = listing("openrouter", "ling-3.0-flash", {"input": 0.3, "output": 1.2})
        self.assertIs(
            sm.pick_price_listing(
                [reseller, bailing], "inclusionai", "inclusionai/ling-3.0-flash"
            ),
            bailing,
        )

    def test_exact_canonical_id_beats_a_cheaper_variant(self):
        contributor = listing(
            "meta", "muse-spark-1.2-contributor", {"input": 0.1, "output": 0.2},
            "Muse Spark 1.2 Contributor",
        )
        standard = listing(
            "meta", "muse-spark-1.2", {"input": 1.25, "output": 4.25},
            "Muse Spark 1.2",
        )
        self.assertIs(
            sm.pick_price_listing(
                [contributor, standard], "meta", "meta/muse-spark-1.2"
            ),
            standard,
        )

    def test_canonical_name_match_beats_a_cheaper_variant(self):
        dated = listing(
            "deepseek", "deepseek-flash", {"input": 0.15, "output": 0.6},
            "DeepSeek V4.1 Flash 1017",
        )
        cheap = listing(
            "deepseek", "deepseek-flash-cheap", {"input": 0.01, "output": 0.05},
            "DeepSeek V4.1 Flash 1017 Contributor",
        )
        self.assertIs(
            sm.pick_price_listing(
                [cheap, dated], "deepseek", "deepseek/deepseek-v4.1-flash-1017"
            ),
            dated,
        )

    def test_falls_back_to_first_paid_listing_without_a_canonical_match(self):
        first = listing("acme", "acme-a", {"input": 0.2, "output": 0.8}, "Acme A")
        second = listing("acme", "acme-b", {"input": 0.1, "output": 0.4}, "Acme B")
        self.assertIs(
            sm.pick_price_listing([first, second], "acme", "acme/acme-x"), first
        )


class ParseDateTests(unittest.TestCase):
    fallback = datetime.date(2024, 1, 1)

    def test_month_precision(self):
        self.assertEqual(
            sm.parse_date("2025-09", self.fallback), datetime.date(2025, 9, 1)
        )

    def test_year_precision(self):
        self.assertEqual(
            sm.parse_date("2025", self.fallback), datetime.date(2025, 1, 1)
        )

    def test_full_date(self):
        self.assertEqual(
            sm.parse_date("2025-09-23", self.fallback),
            datetime.date(2025, 9, 23),
        )

    def test_bad_and_empty_values_fall_back(self):
        for value in ("bad", "", None):
            self.assertEqual(sm.parse_date(value, self.fallback), self.fallback)

    def test_month_precision_restores_recency(self):
        # alibaba/qwen3-next-80b-* ship "2025-09": the old parser scored them as
        # 2024-01-01 (recency 0) instead of their month.
        as_of = datetime.date(2026, 12, 8)
        _, parts = sm.score_model(
            131072,
            32768,
            sm.parse_date("2025-09", self.fallback),
            True,
            True,
            True,
            False,
            None,
            5,
            as_of,
        )
        self.assertAlmostEqual(parts["recency"], 6.4, delta=0.2)
        _, old_parts = sm.score_model(
            131072, 32768, self.fallback, True, True, True, False, None, 5, as_of
        )
        self.assertLess(old_parts["recency"], 0.1)


class ResolveCanonTest(unittest.TestCase):
    def test_keeps_a_plain_canonical_id(self):
        model = {"canonical_model_id": "openai/gpt-5", "name": "GPT-5"}
        self.assertEqual(sm.resolve_canon(model), "openai/gpt-5")

    def test_returns_none_without_a_canonical_id(self):
        self.assertIsNone(sm.resolve_canon({"name": "GPT-5"}))

    def test_collapses_the_dated_deepseek_v4_pro_snapshot(self):
        for name in ("DeepSeek V4 Pro", "deepseek-v4-pro"):
            model = {
                "canonical_model_id": "deepseek/deepseek-v4-pro-0813",
                "name": name,
            }
            self.assertEqual(
                sm.resolve_canon(model), "deepseek/deepseek-v4-pro"
            )

    def test_leaves_an_explicitly_dated_deepseek_listing_alone(self):
        model = {
            "canonical_model_id": "deepseek/deepseek-v4-pro-0813",
            "name": "DeepSeek V4 Pro 0813",
        }
        self.assertEqual(
            sm.resolve_canon(model), "deepseek/deepseek-v4-pro-0813"
        )


if __name__ == "__main__":
    unittest.main()
