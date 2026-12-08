# -*- coding: utf-8 -*-
"""Numeric and atomic-write guards for the model snapshot pipeline."""

import contextlib
import io
import json
import math
import os
import sys
import tempfile
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import sync_models as sm


class FiniteNumberTests(unittest.TestCase):
    def test_rejects_nan_and_infinity(self):
        for value in (float("nan"), float("inf"), float("-inf")):
            with self.assertRaises(ValueError):
                sm.finite_number(value, "costIn")

    def test_rejects_bools_strings_and_negative_values(self):
        with self.assertRaises(ValueError):
            sm.finite_number(True, "costIn")
        with self.assertRaises(ValueError):
            sm.finite_number("1", "costIn")
        with self.assertRaises(ValueError):
            sm.finite_number(-1, "costIn", minimum=0)

    def test_rejects_values_above_the_maximum(self):
        with self.assertRaises(ValueError):
            sm.finite_number(11, "temperature", maximum=10)

    def test_huge_integers_do_not_overflow(self):
        with self.assertRaises(ValueError):
            sm.finite_number(10**400, "ctx")

    def test_none_is_allowed_only_when_requested(self):
        self.assertIsNone(sm.finite_number(None, "costIn"))
        with self.assertRaises(ValueError):
            sm.finite_number(None, "costIn", allow_none=False)

    def test_returns_a_valid_number(self):
        self.assertEqual(sm.finite_number(1.5, "costIn", 0, 1e6), 1.5)


class RecordNumberTests(unittest.TestCase):
    def record(self, **overrides):
        base = {
            "id": "lab/model",
            "costIn": 1.0,
            "costOut": 2.0,
            "costCache": None,
            "ctx": 1000,
            "out": 100,
            "temperature": True,
        }
        base.update(overrides)
        return base

    def test_valid_record_passes(self):
        sm.validate_record_numbers([self.record()])

    def test_temperature_is_a_boolean(self):
        sm.validate_record_numbers([self.record(temperature=True)])
        sm.validate_record_numbers([self.record(temperature=False)])
        sm.validate_record_numbers([self.record(temperature=None)])
        with self.assertRaises(ValueError):
            sm.validate_record_numbers([self.record(temperature=0.7)])

    def test_nan_and_out_of_range_fields_fail(self):
        with self.assertRaises(ValueError):
            sm.validate_record_numbers([self.record(costIn=float("nan"))])
        with self.assertRaises(ValueError):
            sm.validate_record_numbers([self.record(ctx=float("inf"))])


class LoadSourceTests(unittest.TestCase):
    def load_text(self, text):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(text)
            return sm.load_source([path])

    def test_nan_token_is_rejected(self):
        with self.assertRaises(ValueError):
            self.load_text('{"a": NaN}')

    def test_infinity_token_is_rejected(self):
        with self.assertRaises(ValueError):
            self.load_text('{"a": Infinity}')

    def test_negative_infinity_token_is_rejected(self):
        with self.assertRaises(ValueError):
            self.load_text('{"a": -Infinity}')

    def test_valid_json_is_loaded(self):
        self.assertEqual(self.load_text('{"a": 1}'), {"a": 1})

    def test_cached_catalogue_is_used_without_refresh(self):
        with mock.patch.object(sm, "download") as download:
            self.assertEqual(self.load_text('{"a": 1}'), {"a": 1})
            download.assert_not_called()

    def test_old_cache_prints_a_warning(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write('{"a": 1}')
            old = time.time() - 90 * 3600
            os.utime(path, (old, old))
            buffer = io.StringIO()
            with contextlib.redirect_stdout(buffer):
                self.assertEqual(sm.load_source([path]), {"a": 1})
            self.assertIn("WARNING: using cached catalogue", buffer.getvalue())
            self.assertIn("--refresh", buffer.getvalue())

    def test_fresh_cache_does_not_warn(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write('{"a": 1}')
            buffer = io.StringIO()
            with contextlib.redirect_stdout(buffer):
                sm.load_source([path])
            self.assertNotIn("WARNING", buffer.getvalue())

    def test_bad_download_does_not_poison_the_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write('{"a": 1}')
            with mock.patch.object(sm, "download", return_value=b'{"a": NaN}'):
                with self.assertRaises(RuntimeError) as ctx:
                    sm.load_source(["--refresh", path])
            self.assertIn("--refresh", str(ctx.exception))
            with open(path, encoding="utf-8") as fh:
                self.assertEqual(fh.read(), '{"a": 1}')
            self.assertEqual(os.listdir(tmp), ["api.json"])

    def test_refresh_download_replaces_the_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write('{"a": 1}')
            with mock.patch.object(sm, "download", return_value=b'{"a": 2}') as download:
                self.assertEqual(sm.load_source(["--refresh", path]), {"a": 2})
            download.assert_called_once()
            with open(path, encoding="utf-8") as fh:
                self.assertEqual(json.load(fh), {"a": 2})
            self.assertEqual(os.listdir(tmp), ["api.json"])


class FakeResponse:
    def __init__(self, body, headers=None):
        self.body = body
        self.headers = headers or {}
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


class DownloadTests(unittest.TestCase):
    def test_reads_the_body(self):
        response = FakeResponse(b"abc", {"Content-Length": "3"})
        with mock.patch.object(sm.urllib.request, "urlopen", return_value=response):
            self.assertEqual(sm.download("https://example.com"), b"abc")

    def test_rejects_a_declared_oversize_body(self):
        response = FakeResponse(
            b"", {"Content-Length": str(sm.MAX_DOWNLOAD_BYTES + 1)}
        )
        with mock.patch.object(sm.urllib.request, "urlopen", return_value=response):
            with self.assertRaises(RuntimeError):
                sm.download("https://example.com")

    def test_rejects_a_streamed_oversize_body(self):
        response = FakeResponse(b"0123456789ab")
        with self.assertRaises(RuntimeError):
            sm.read_limited(response, limit=10)


class AtomicWriteTests(unittest.TestCase):
    def test_writes_strict_json_without_a_temp_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "models.json")
            sm.write_json_atomic(path, {"models": [{"id": "lab/model"}]})
            with open(path, encoding="utf-8") as fh:
                data = json.loads(fh.read(), parse_constant=sm.reject_json_constant)
            self.assertEqual(data["models"][0]["id"], "lab/model")
            self.assertEqual(os.listdir(tmp), ["models.json"])

    def test_non_finite_payload_leaves_the_old_file_untouched(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "models.json")
            sm.write_json_atomic(path, {"ok": True})
            with self.assertRaises(ValueError):
                sm.write_json_atomic(path, {"bad": math.nan})
            with open(path, encoding="utf-8") as fh:
                self.assertEqual(json.load(fh), {"ok": True})
            self.assertEqual(os.listdir(tmp), ["models.json"])


if __name__ == "__main__":
    unittest.main()
