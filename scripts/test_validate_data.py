# -*- coding: utf-8 -*-
"""Unit tests for the data snapshot validator."""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import validate_data


def fixture():
    models = {
        "asOf": "2026-12-08",
        "counts": {"models": 1},
        "labs": {"lab": {"name": "Lab"}},
        "models": [
            {
                "id": "lab/model",
                "lab": "lab",
                "ctx": 1000,
                "out": 100,
                "providers": 1,
                "score": 50.0,
                "blend": None,
                "costIn": None,
                "costOut": None,
                "repProvider": None,
            }
        ],
    }
    benchmarks = {
        "benchmarks": [{"id": "deepswe-1.1"}],
        "scores": {},
        "entries": {},
    }
    return models, benchmarks


class CheckTests(unittest.TestCase):
    def errors(self, mutate):
        models, benchmarks = fixture()
        mutate(models, benchmarks)
        return validate_data.check(models, benchmarks)

    def assert_error(self, mutate, needle):
        errors = self.errors(mutate)
        self.assertTrue(
            any(needle in error for error in errors),
            "expected %r in %r" % (needle, errors),
        )

    def test_valid_fixture_has_no_errors(self):
        self.assertEqual(self.errors(lambda models, benchmarks: None), [])

    def test_nan_context_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__(
                "ctx", float("nan")
            ),
            "invalid ctx",
        )

    def test_infinite_blend_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__(
                "blend", float("inf")
            ),
            "invalid blend",
        )

    def test_bool_score_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__("score", True),
            "invalid score",
        )

    def test_score_outside_range_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__("score", 101),
            "outside 0..100",
        )

    def test_negative_context_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__("ctx", -1),
            "negative ctx",
        )

    def test_negative_price_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__("costIn", -0.1),
            "negative costIn",
        )

    def test_unknown_lab_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__("lab", "nope"),
            "references unknown lab",
        )

    def test_duplicate_benchmark_ids_are_rejected(self):
        self.assert_error(
            lambda models, benchmarks: benchmarks.__setitem__(
                "benchmarks", [{"id": "b"}, {"id": "b"}]
            ),
            "benchmark ids are not unique",
        )

    def test_huge_integer_is_rejected(self):
        self.assert_error(
            lambda models, benchmarks: models["models"][0].__setitem__("ctx", 10**400),
            "invalid ctx",
        )


if __name__ == "__main__":
    unittest.main()
