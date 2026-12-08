# -*- coding: utf-8 -*-
"""Unit tests for model price selection."""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import sync_models as sm


def listing(pid, mid, cost):
    return (pid, mid, {"cost": cost})


class ListingPricedTest(unittest.TestCase):
    def test_positive_input_or_output_is_paid(self):
        self.assertTrue(sm.listing_priced({"cost": {"input": 0.1, "output": 0}}))
        self.assertTrue(sm.listing_priced({"cost": {"input": 0, "output": 0.5}}))

    def test_zero_or_missing_cost_is_not_paid(self):
        self.assertFalse(sm.listing_priced({"cost": {"input": 0, "output": 0}}))
        self.assertFalse(sm.listing_priced({"cost": {}}))
        self.assertFalse(sm.listing_priced({}))


class PickPriceListingTest(unittest.TestCase):
    def test_prefers_paid_first_party_listing_over_free_sku(self):
        free = listing("openai", "openai/gpt:free", {"input": 0, "output": 0})
        paid = listing("openai", "openai/gpt", {"input": 1.0, "output": 4.0})
        self.assertIs(sm.pick_price_listing([free, paid], "openai"), paid)

    def test_ignores_third_party_when_no_first_party_listing_exists(self):
        reseller = listing("openrouter", "acme/model", {"input": 0.07, "output": 0.5})
        self.assertIsNone(sm.pick_price_listing([reseller], "acme"))

    def test_keeps_first_party_free_listing_over_third_party_price(self):
        own_free = listing("nvidia", "nvidia/nemotron", {"input": 0, "output": 0})
        reseller = listing("openrouter", "nvidia/nemotron", {"input": 0.5, "output": 2.15})
        self.assertIs(sm.pick_price_listing([own_free, reseller], "nvidia"), own_free)

    def test_keeps_representative_listing_when_every_first_party_listing_is_free(self):
        free = listing("amd", "amd/minicpm", {"input": 0, "output": 0})
        alt = listing("amd-tokenlab", "amd/minicpm", {"input": 0, "output": 0})
        self.assertIs(sm.pick_price_listing([free, alt], "amd"), free)

    def test_missing_cost_does_not_count_as_paid(self):
        missing = listing("acme", "acme/model", None)
        paid = listing("acme", "acme/model-pro", {"input": 0.1, "output": 0.2})
        self.assertIs(sm.pick_price_listing([missing, paid], "acme"), paid)

    def test_alias_platform_counts_as_first_party(self):
        volc = listing("volcengine", "doubao/pro", {"input": 0.14, "output": 0.55})
        reseller = listing("openrouter", "doubao/pro", {"input": 0.3, "output": 1.2})
        self.assertIs(
            sm.pick_price_listing([reseller, volc], "bytedance-seed"), volc
        )

    def test_any_other_lab_is_not_first_party(self):
        volc = listing("volcengine", "acme/model", {"input": 0.14, "output": 0.55})
        self.assertIsNone(sm.pick_price_listing([volc], "acme"))


if __name__ == "__main__":
    unittest.main()
