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
    def test_prefers_paid_listing_over_free_sku(self):
        free = listing("openrouter", "particle-ai/particle-1:free", {"input": 0, "output": 0})
        paid = listing("openrouter", "particle-ai/particle-1", {"input": 0.07, "output": 0.5})
        self.assertIs(sm.pick_price_listing([free, paid]), paid)

    def test_prefers_paid_listing_over_first_party_free_endpoint(self):
        own_free = listing("nvidia", "nvidia/nemotron", {"input": 0, "output": 0})
        paid = listing("openrouter", "nvidia/nemotron", {"input": 0.5, "output": 2.15})
        self.assertIs(sm.pick_price_listing([own_free, paid]), paid)

    def test_keeps_representative_listing_when_every_listing_is_free(self):
        free = listing("amd", "openbmb/minicpm", {"input": 0, "output": 0})
        alt = listing("amd-tokenlab", "openbmb/minicpm", {"input": 0, "output": 0})
        self.assertIs(sm.pick_price_listing([free, alt]), free)

    def test_missing_cost_does_not_count_as_paid(self):
        missing = listing("x", "lab/model", None)
        paid = listing("y", "lab/model", {"input": 0.1, "output": 0.2})
        self.assertIs(sm.pick_price_listing([missing, paid]), paid)


if __name__ == "__main__":
    unittest.main()
