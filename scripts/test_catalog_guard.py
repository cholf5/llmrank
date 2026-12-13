# -*- coding: utf-8 -*-
"""Guardrails for the generated model snapshot (catalogue + output size)."""

import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import sync_models as sm

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
NODE = shutil.which("node")


def provider(models):
    return {"models": models}


class CatalogueStructureTests(unittest.TestCase):
    def assert_error(self, data, needle):
        errors = sm.validate_catalog(data)
        self.assertTrue(errors, "expected at least one error")
        self.assertTrue(
            any(needle in error for error in errors),
            "expected %r in %r" % (needle, errors),
        )

    def test_top_level_must_be_an_object(self):
        self.assert_error([], "JSON object")

    def test_top_level_metadata_is_ignored(self):
        data = {
            "generated_at": "2026-01-01",
            "p": provider({"m": {"name": "M"}}),
        }
        with mock.patch.object(sm, "MIN_PROVIDERS", 1), mock.patch.object(
            sm, "MIN_RAW_MODELS", 1
        ):
            self.assertEqual(sm.validate_catalog(data), [])

    def test_metadata_only_catalogue_is_too_small(self):
        errors = sm.validate_catalog({"generated_at": "2026-01-01"})
        self.assertTrue(any("providers" in error for error in errors))
        self.assertTrue(any("raw models" in error for error in errors))

    def test_limit_extra_keys_are_ignored(self):
        data = {
            "p": provider(
                {
                    "m": {
                        "name": "M",
                        "limit": {"context": 1000, "output": 100, "notes": "vendor"},
                    }
                }
            )
        }
        with mock.patch.object(sm, "MIN_PROVIDERS", 1), mock.patch.object(
            sm, "MIN_RAW_MODELS", 1
        ):
            self.assertEqual(sm.validate_catalog(data), [])

    def test_dict_metadata_is_ignored(self):
        data = {
            "metadata": {"generated_at": "2026-01-01"},
            "p": provider({"m": {"name": "M"}}),
        }
        with mock.patch.object(sm, "MIN_PROVIDERS", 1), mock.patch.object(
            sm, "MIN_RAW_MODELS", 1
        ):
            self.assertEqual(sm.validate_catalog(data), [])

    def test_a_dict_without_models_is_not_a_provider(self):
        with mock.patch.object(sm, "MIN_PROVIDERS", 1), mock.patch.object(
            sm, "MIN_RAW_MODELS", 1
        ):
            errors = sm.validate_catalog({"p": {"models": []}})
        self.assertTrue(any("providers" in error for error in errors))

    def test_model_must_be_an_object(self):
        self.assert_error({"p": provider({"m": "x"})}, "model p/m is not an object")

    def test_model_needs_a_name(self):
        self.assert_error({"p": provider({"m": {"name": "  "}})}, "has no name")

    def test_reasoning_options_must_be_a_list(self):
        self.assert_error(
            {"p": provider({"m": {"name": "M", "reasoning_options": {}}})},
            "non-list reasoning_options",
        )

    def test_nested_objects_must_be_objects(self):
        self.assert_error(
            {"p": provider({"m": {"name": "M", "cost": []}})},
            "non-object cost",
        )

    def test_empty_catalogue_is_too_small(self):
        self.assert_error({}, "raw models")

    def test_canonical_model_id_must_be_a_string(self):
        for bad in (123, {}):
            self.assert_error(
                {"p": provider({"m": {"name": "M", "canonical_model_id": bad}})},
                "non-string canonical_model_id",
            )

    def test_reasoning_options_entries_must_be_typed(self):
        self.assert_error(
            {"p": provider({"m": {"name": "M", "reasoning_options": [1]}})},
            "invalid reasoning_options entry",
        )

    def test_modalities_must_be_string_lists(self):
        self.assert_error(
            {"p": provider({"m": {"name": "M", "modalities": {"input": 5}}})},
            "non-string-list modalities.input",
        )

    def test_limit_values_must_be_numbers(self):
        self.assert_error(
            {"p": provider({"m": {"name": "M", "limit": {"context": {}}}})},
            "non-number limit.context",
        )

    def test_null_optional_fields_are_accepted(self):
        data = {
            "p": provider(
                {
                    "m": {
                        "name": "M",
                        "modalities": None,
                        "limit": None,
                        "cost": None,
                        "reasoning_options": None,
                    }
                }
            )
        }
        with mock.patch.object(sm, "MIN_PROVIDERS", 1), mock.patch.object(
            sm, "MIN_RAW_MODELS", 1
        ):
            self.assertEqual(sm.validate_catalog(data), [])

    def test_minimal_valid_catalogue_passes(self):
        data = {
            "p": provider(
                {
                    "m": {
                        "name": "M",
                        "modalities": {"input": ["text"], "output": ["text"]},
                        "limit": {"context": 1000, "output": 100},
                    }
                }
            )
        }
        with mock.patch.object(sm, "MIN_PROVIDERS", 1), mock.patch.object(
            sm, "MIN_RAW_MODELS", 1
        ):
            self.assertEqual(sm.validate_catalog(data), [])

    def test_real_catalogue_passes(self):
        cache = os.path.join(
            os.path.dirname(SCRIPT_DIR), ".cache", "api.json"
        )
        if not os.path.exists(cache):
            self.skipTest("no .cache/api.json to check")
        with open(cache, encoding="utf-8") as fh:
            self.assertEqual(sm.validate_catalog(json.load(fh)), [])


class ResellerNumberTests(unittest.TestCase):
    """A malformed reseller row must not fail the whole sync."""

    def catalogue(self, reseller_cost, rep_cost=None):
        def listing(cost):
            return {
                "name": "Model",
                "canonical_model_id": "acme/model",
                "modalities": {"input": ["text"], "output": ["text"]},
                "limit": {"context": 1000, "output": 100},
                "cost": cost,
            }

        return {
            "acme": {"models": {"model": listing(rep_cost or {"input": 0.1, "output": 0.4})}},
            "openrouter": {"models": {"acme/model": listing(reseller_cost)}},
        }

    def run_catalogue(self, catalogue):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            buffer = io.StringIO()
            with contextlib.ExitStack() as stack:
                stack.enter_context(
                    mock.patch.object(sm, "load_source", return_value=catalogue)
                )
                stack.enter_context(mock.patch.object(sm, "OUT", out))
                stack.enter_context(
                    mock.patch.object(sm, "previous_model_count", return_value=None)
                )
                for name, value in (
                    ("MIN_RAW_MODELS", 1),
                    ("MIN_PROVIDERS", 1),
                    ("MIN_MODELS_HARD", 1),
                    ("MIN_MODELS_EXPECTED", 1),
                ):
                    stack.enter_context(mock.patch.object(sm, name, value))
                stack.enter_context(contextlib.redirect_stdout(buffer))
                code = sm.main([])
            written = None
            if os.path.exists(out):
                with open(out, encoding="utf-8") as fh:
                    written = json.load(fh)
            return code, buffer.getvalue(), written

    def run_main(self, reseller_cost, rep_cost=None):
        return self.run_catalogue(self.catalogue(reseller_cost, rep_cost))

    def test_bad_reseller_numbers_warn_instead_of_aborting(self):
        code, output, written = self.run_main({"input": "cheap", "output": 1})
        self.assertEqual(code, 0, output)
        self.assertIn(
            "WARNING: ignoring bad numbers for openrouter/acme/model", output
        )
        self.assertEqual(len(written["models"]), 1)
        self.assertEqual(written["models"][0]["costIn"], 0.1)

    def test_bad_representative_numbers_still_abort(self):
        code, output, written = self.run_main(
            {"input": 1, "output": 2},
            rep_cost={"input": float("nan"), "output": 1},
        )
        self.assertEqual(code, 1)
        self.assertIn("Numeric validation failed", output)
        self.assertIsNone(written)

    def test_a_bad_selected_price_listing_aborts(self):
        def listing(cost):
            return {
                "name": "Model",
                "canonical_model_id": "google/gemini-x",
                "modalities": {"input": ["text"], "output": ["text"]},
                "limit": {"context": 1000, "output": 100},
                "cost": cost,
            }

        catalogue = {
            "google": {"models": {"gemini-x": listing(None)}},
            "google-vertex": {
                "models": {"gemini-x": listing({"input": float("inf"), "output": 1})}
            },
        }
        code, output, written = self.run_catalogue(catalogue)
        self.assertEqual(code, 1)
        self.assertIn("Numeric validation failed", output)
        self.assertIsNone(written)


class SnapshotGuardTests(unittest.TestCase):
    def test_relative_shrink_blocks_ten_percent_or_more(self):
        with mock.patch.object(sm, "MIN_MODELS_EXPECTED", 1):
            self.assertTrue(sm.expected_and_shrink_errors(89, 100))
            self.assertEqual(sm.expected_and_shrink_errors(90, 100), [])

    def test_expected_floor_blocks_small_snapshots(self):
        errors = sm.snapshot_guard_errors(299, None)
        self.assertTrue(any("expected floor" in error for error in errors))

    def test_allow_shrink_skips_soft_floors(self):
        with mock.patch.object(sm, "MIN_MODELS_HARD", 1):
            self.assertEqual(
                sm.snapshot_guard_errors(89, 100, allow_shrink=True), []
            )

    def test_allow_shrink_keeps_the_hard_floor(self):
        errors = sm.snapshot_guard_errors(99, 100, allow_shrink=True)
        self.assertTrue(any("hard floor" in error for error in errors))

    def test_force_skips_every_size_check(self):
        self.assertEqual(sm.snapshot_guard_errors(50, 100, force=True), [])

    def test_previous_count_reads_models_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "models.json")
            with open(path, "w", encoding="utf-8") as fh:
                json.dump({"models": [{"id": "a"}, {"id": "b"}]}, fh)
            self.assertEqual(sm.previous_model_count(path), 2)
            with open(path, "w", encoding="utf-8") as fh:
                fh.write("{not json")
            self.assertIsNone(sm.previous_model_count(path))
            self.assertIsNone(sm.previous_model_count(os.path.join(tmp, "missing.json")))

    def test_previous_count_defaults_to_out(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with open(out, "w", encoding="utf-8") as fh:
                json.dump({"models": [{"id": "a"}, {"id": "b"}, {"id": "c"}]}, fh)
            with mock.patch.object(sm, "OUT", out):
                self.assertEqual(sm.previous_model_count(), 3)


class MainCatalogueTests(unittest.TestCase):
    def test_broken_catalogue_exits_nonzero_without_writing(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with mock.patch.object(sm, "OUT", out), mock.patch.object(
                sm, "load_source", return_value={"p": {"models": []}}
            ):
                self.assertEqual(sm.main([]), 1)
            self.assertFalse(os.path.exists(out))


@unittest.skipUnless(NODE, "node is required for ensure-data tests")
class EnsureDataTests(unittest.TestCase):
    script = os.path.join(SCRIPT_DIR, "ensure-data.mjs")

    def run_script(self, payload):
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = os.path.join(tmp, "src", "data")
            os.makedirs(data_dir)
            if payload is not None:
                with open(os.path.join(data_dir, "models.json"), "w", encoding="utf-8") as fh:
                    fh.write(payload if isinstance(payload, str) else json.dumps(payload))
            result = subprocess.run(
                [NODE, self.script],
                cwd=tmp,
                capture_output=True,
                text=True,
            )
            return result.returncode, result.stderr

    @staticmethod
    def models(count):
        return [{"id": "lab/model-%d" % i} for i in range(count)]

    def test_missing_file_fails(self):
        code, stderr = self.run_script(None)
        self.assertEqual(code, 1)
        self.assertIn("Missing src/data/models.json", stderr)

    def test_invalid_json_fails(self):
        code, stderr = self.run_script("{not json")
        self.assertEqual(code, 1)
        self.assertIn("not valid JSON", stderr)

    def test_empty_models_fails(self):
        code, stderr = self.run_script(
            {"models": [], "counts": {"models": 0}, "labs": {}}
        )
        self.assertEqual(code, 1)
        self.assertIn("only 0 models", stderr)

    def test_non_array_models_fails(self):
        code, stderr = self.run_script(
            {"models": {}, "counts": {"models": 0}, "labs": {}}
        )
        self.assertEqual(code, 1)
        self.assertIn("models must be an array", stderr)

    def test_count_mismatch_fails(self):
        code, stderr = self.run_script(
            {"models": self.models(100), "counts": {"models": 99}, "labs": {}}
        )
        self.assertEqual(code, 1)
        self.assertIn("does not match", stderr)

    def test_valid_snapshot_passes(self):
        code, stderr = self.run_script(
            {"models": self.models(100), "counts": {"models": 100}, "labs": {}}
        )
        self.assertEqual(code, 0, stderr)


class NumericMainTests(unittest.TestCase):
    def run_main(self, overrides):
        model = {
            "name": "M",
            "canonical_model_id": "p/m",
            "modalities": {"input": ["text"], "output": ["text"]},
            "limit": {"context": 1000, "output": 100},
        }
        model.update(overrides)
        catalog = {"p": {"models": {"m": model}}}
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with mock.patch.object(sm, "load_source", return_value=catalog), mock.patch.object(
                sm, "OUT", out
            ), mock.patch.object(sm, "MIN_RAW_MODELS", 1), mock.patch.object(
                sm, "MIN_PROVIDERS", 1
            ), mock.patch.object(sm, "MIN_MODELS_HARD", 1), mock.patch.object(
                sm, "MIN_MODELS_EXPECTED", 1
            ), mock.patch.object(
                sm, "previous_model_count", return_value=None
            ):
                code = sm.main([])
            return code, os.path.exists(out)

    def test_bad_limit_numbers_fail_without_writing(self):
        for limit in (
            {"context": float("nan"), "output": 100},
            {"context": float("inf"), "output": 100},
            {"context": "x", "output": 100},
        ):
            code, exists = self.run_main({"limit": limit})
            self.assertEqual(code, 1, limit)
            self.assertFalse(exists, limit)

    def test_string_cost_fails_without_writing(self):
        code, exists = self.run_main({"cost": {"input": "0.1", "output": 1}})
        self.assertEqual(code, 1)
        self.assertFalse(exists)

    def test_top_level_metadata_is_skipped_by_the_transform(self):
        model = {
            "name": "M",
            "canonical_model_id": "p/m",
            "modalities": {"input": ["text"], "output": ["text"]},
            "limit": {"context": 1000, "output": 100},
        }
        catalog = {
            "metadata": {"generated_at": "2026-01-01"},
            "p": {"models": {"m": model}},
        }
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with contextlib.ExitStack() as stack:
                stack.enter_context(
                    mock.patch.object(sm, "load_source", return_value=catalog)
                )
                stack.enter_context(mock.patch.object(sm, "OUT", out))
                stack.enter_context(
                    mock.patch.object(sm, "previous_model_count", return_value=None)
                )
                for name, value in (
                    ("MIN_RAW_MODELS", 1),
                    ("MIN_PROVIDERS", 1),
                    ("MIN_MODELS_HARD", 1),
                    ("MIN_MODELS_EXPECTED", 1),
                ):
                    stack.enter_context(mock.patch.object(sm, name, value))
                code = sm.main([])
            self.assertEqual(code, 0)
            with open(out, encoding="utf-8") as fh:
                payload = json.load(fh)
        self.assertEqual(payload["counts"]["providers"], 1)
        self.assertEqual(payload["models"][0]["id"], "p/m")


class DeepSeekCanonicalStabilityTests(unittest.TestCase):
    """models.dev alternates the V4 Pro canonical between the dated snapshot
    id and the family id. The generated registry must keep one stable id."""

    def listing(self, name):
        return {
            "name": name,
            "canonical_model_id": "deepseek/deepseek-v4-pro-0813",
            "modalities": {"input": ["text"], "output": ["text"]},
            "limit": {"context": 1048576, "output": 393216},
            "cost": {"input": 0.14, "output": 0.28},
        }

    def test_dated_canonical_is_rewritten_to_the_family_id(self):
        catalogue = {
            "deepseek": {"models": {"deepseek-v4-pro": self.listing("DeepSeek V4 Pro")}},
            "openrouter": {
                "models": {"deepseek/deepseek-v4-pro": self.listing("DeepSeek V4 Pro")}
            },
        }
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with contextlib.ExitStack() as stack:
                stack.enter_context(
                    mock.patch.object(sm, "load_source", return_value=catalogue)
                )
                stack.enter_context(mock.patch.object(sm, "OUT", out))
                stack.enter_context(
                    mock.patch.object(sm, "previous_model_count", return_value=None)
                )
                for name, value in (
                    ("MIN_RAW_MODELS", 1),
                    ("MIN_PROVIDERS", 1),
                    ("MIN_MODELS_HARD", 1),
                    ("MIN_MODELS_EXPECTED", 1),
                ):
                    stack.enter_context(mock.patch.object(sm, name, value))
                self.assertEqual(sm.main([]), 0)
            with open(out, encoding="utf-8") as fh:
                payload = json.load(fh)
        self.assertEqual(
            [model["id"] for model in payload["models"]],
            ["deepseek/deepseek-v4-pro"],
        )
        self.assertEqual(payload["models"][0]["canonical"], "deepseek/deepseek-v4-pro")


class DeepSeekV3CanonicalStabilityTests(unittest.TestCase):
    """models.dev alternates the V3 0324 canonical between the dated snapshot
    id and the chat id. The generated registry must keep the committed id."""

    def listing(self, name):
        return {
            "name": name,
            "canonical_model_id": "deepseek/deepseek-v3-0324",
            "modalities": {"input": ["text"], "output": ["text"]},
            "limit": {"context": 163840, "output": 163840},
            "cost": {"input": 0.27, "output": 1.1},
        }

    def test_dated_canonical_is_rewritten_to_the_chat_id(self):
        catalogue = {
            "deepseek": {"models": {"deepseek-v3-0324": self.listing("DeepSeek V3 0324")}},
            "openrouter": {
                "models": {
                    "deepseek/deepseek-chat-v3-0324": self.listing("DeepSeek V3 0324")
                }
            },
        }
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with contextlib.ExitStack() as stack:
                stack.enter_context(
                    mock.patch.object(sm, "load_source", return_value=catalogue)
                )
                stack.enter_context(mock.patch.object(sm, "OUT", out))
                stack.enter_context(
                    mock.patch.object(sm, "previous_model_count", return_value=None)
                )
                for name, value in (
                    ("MIN_RAW_MODELS", 1),
                    ("MIN_PROVIDERS", 1),
                    ("MIN_MODELS_HARD", 1),
                    ("MIN_MODELS_EXPECTED", 1),
                ):
                    stack.enter_context(mock.patch.object(sm, name, value))
                self.assertEqual(sm.main([]), 0)
            with open(out, encoding="utf-8") as fh:
                payload = json.load(fh)
        self.assertEqual(
            [model["id"] for model in payload["models"]],
            ["deepseek/deepseek-chat-v3-0324"],
        )
        self.assertEqual(
            payload["models"][0]["canonical"], "deepseek/deepseek-chat-v3-0324"
        )


class SnapshotGuardMainTests(unittest.TestCase):
    catalogue = {
        "p": {
            "models": {
                "m": {
                    "name": "Model M",
                    "canonical_model_id": "p/m",
                    "modalities": {"input": ["text"], "output": ["text"]},
                    "limit": {"context": 1000, "output": 100},
                }
            }
        }
    }

    def patch_floors(self):
        return [
            mock.patch.object(sm, "MIN_RAW_MODELS", 1),
            mock.patch.object(sm, "MIN_PROVIDERS", 1),
            mock.patch.object(sm, "MIN_MODELS_HARD", 1),
            mock.patch.object(sm, "MIN_MODELS_EXPECTED", 1),
        ]

    def test_main_really_enforces_the_snapshot_guard(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with mock.patch.object(sm, "load_source", return_value=self.catalogue), mock.patch.object(
                sm, "OUT", out
            ), mock.patch.object(
                sm, "previous_model_count", return_value=1000
            ), mock.patch.object(
                sm, "MIN_RAW_MODELS", 1
            ), mock.patch.object(
                sm, "MIN_PROVIDERS", 1
            ):
                code = sm.main([])
            self.assertEqual(code, 1)
            self.assertFalse(os.path.exists(out))

    def test_unreadable_previous_snapshot_prints_a_warning(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with open(out, "w", encoding="utf-8") as fh:
                fh.write("{not json")
            with contextlib.ExitStack() as stack:
                stack.enter_context(
                    mock.patch.object(sm, "load_source", return_value=self.catalogue)
                )
                stack.enter_context(mock.patch.object(sm, "OUT", out))
                for patcher in self.patch_floors():
                    stack.enter_context(patcher)
                buffer = io.StringIO()
                with contextlib.redirect_stdout(buffer):
                    code = sm.main([])
            self.assertEqual(code, 0)
            self.assertIn("WARNING: previous models.json", buffer.getvalue())

    def test_main_writes_through_the_atomic_helper(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "models.json")
            with contextlib.ExitStack() as stack:
                stack.enter_context(
                    mock.patch.object(sm, "load_source", return_value=self.catalogue)
                )
                stack.enter_context(mock.patch.object(sm, "OUT", out))
                stack.enter_context(mock.patch.object(sm, "previous_model_count", return_value=None))
                for patcher in self.patch_floors():
                    stack.enter_context(patcher)
                writer = stack.enter_context(mock.patch.object(sm, "write_json_atomic"))
                code = sm.main([])
        self.assertEqual(code, 0)
        writer.assert_called_once()


class MainProcessTests(unittest.TestCase):
    """The process exit code must follow main()'s return value."""

    def make_tree(self, payload):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp, True)
        os.makedirs(os.path.join(tmp, "scripts"))
        shutil.copy(
            os.path.join(SCRIPT_DIR, "sync_models.py"),
            os.path.join(tmp, "scripts", "sync_models.py"),
        )
        api = os.path.join(tmp, "api.json")
        with open(api, "w", encoding="utf-8") as fh:
            json.dump(payload, fh)
        return tmp, api

    def test_broken_catalogue_exits_one_without_output(self):
        tmp, api = self.make_tree({"p": {"models": []}})
        result = subprocess.run(
            [sys.executable, os.path.join(tmp, "scripts", "sync_models.py"), api],
            capture_output=True,
            text=True,
        )
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertFalse(os.path.exists(os.path.join(tmp, "src", "data", "models.json")))

    def test_minimal_valid_catalogue_exits_zero(self):
        tmp, api = self.make_tree(
            {
                "p": {
                    "models": {
                        "m": {
                            "name": "Model M",
                            "canonical_model_id": "p/m",
                            "modalities": {"input": ["text"], "output": ["text"]},
                            "limit": {"context": 1000, "output": 100},
                        }
                    }
                }
            }
        )
        runner = os.path.join(tmp, "runner.py")
        with open(runner, "w", encoding="utf-8") as fh:
            fh.write(
                "import sys\n"
                "sys.path.insert(0, %r)\n"
                "import sync_models as sm\n"
                "sm.MIN_RAW_MODELS = 1\n"
                "sm.MIN_PROVIDERS = 1\n"
                "sm.MIN_MODELS_HARD = 1\n"
                "sm.MIN_MODELS_EXPECTED = 1\n"
                "sys.exit(sm.main([%r]))\n" % (os.path.join(tmp, "scripts"), api)
            )
        result = subprocess.run([sys.executable, runner], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue(os.path.exists(os.path.join(tmp, "src", "data", "models.json")))


if __name__ == "__main__":
    unittest.main()
