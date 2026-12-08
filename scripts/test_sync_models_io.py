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
    VALID_CACHE = {"p": {"models": {"m": {"name": "M"}}}}
    VALID_RAW = b'{"p": {"models": {"m": {"name": "M"}}}}'

    def load_text(self, text):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(text)
            return sm.load_source([path])

    def test_nan_token_is_rejected(self):
        with self.assertRaises(RuntimeError) as ctx:
            self.load_text('{"a": NaN}')
        self.assertIn("--refresh", str(ctx.exception))

    def test_infinity_token_is_rejected(self):
        with self.assertRaises(RuntimeError) as ctx:
            self.load_text('{"a": Infinity}')
        self.assertIn("--refresh", str(ctx.exception))

    def test_negative_infinity_token_is_rejected(self):
        with self.assertRaises(RuntimeError) as ctx:
            self.load_text('{"a": -Infinity}')
        self.assertIn("--refresh", str(ctx.exception))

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


class CacheReadErrorTests(unittest.TestCase):
    """A damaged cache must produce an actionable error, never a traceback."""

    def test_unreadable_cache_suggests_refresh(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write("{not json")
            with self.assertRaises(RuntimeError) as ctx:
                sm.load_source([path])
            self.assertIn("could not be read", str(ctx.exception))
            self.assertIn("--refresh", str(ctx.exception))

    def test_mtime_read_failure_suggests_refresh(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write('{"a": 1}')
            with mock.patch.object(sm.os.path, "getmtime", side_effect=OSError("gone")):
                with self.assertRaises(RuntimeError) as ctx:
                    sm.load_source([path])
            self.assertIn("--refresh", str(ctx.exception))

    def test_main_reports_a_bad_cache_instead_of_raising(self):
        with tempfile.TemporaryDirectory() as tmp:
            cache = os.path.join(tmp, "api.json")
            with open(cache, "w", encoding="utf-8") as fh:
                fh.write("{not json")
            out = os.path.join(tmp, "models.json")
            buffer = io.StringIO()
            with mock.patch.object(sm, "CACHE", cache), mock.patch.object(
                sm, "OUT", out
            ), contextlib.redirect_stdout(buffer):
                code = sm.main([])
            self.assertEqual(code, 1)
            self.assertIn("Catalogue load failed", buffer.getvalue())
            self.assertIn("--refresh", buffer.getvalue())
            self.assertFalse(os.path.exists(out))

    def test_non_finite_cache_suggests_refresh(self):
        for text in ('{"a": NaN}', '{"a": Infinity}', '{"a": -Infinity}'):
            with self.subTest(text=text):
                with tempfile.TemporaryDirectory() as tmp:
                    path = os.path.join(tmp, "api.json")
                    with open(path, "w", encoding="utf-8") as fh:
                        fh.write(text)
                    with self.assertRaises(RuntimeError) as ctx:
                        sm.load_source([path])
                    self.assertIn("--refresh", str(ctx.exception))

    def test_undecodable_cache_suggests_refresh(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            with open(path, "wb") as fh:
                fh.write(b"\xff\xfe{\x00}")
            with self.assertRaises(RuntimeError) as ctx:
                sm.load_source([path])
            self.assertIn("--refresh", str(ctx.exception))

    def test_main_reports_a_non_finite_cache_without_a_traceback(self):
        with tempfile.TemporaryDirectory() as tmp:
            cache = os.path.join(tmp, "api.json")
            with open(cache, "w", encoding="utf-8") as fh:
                fh.write('{"a": Infinity}')
            out = os.path.join(tmp, "models.json")
            buffer = io.StringIO()
            with mock.patch.object(sm, "CACHE", cache), mock.patch.object(
                sm, "OUT", out
            ), contextlib.redirect_stdout(buffer):
                code = sm.main([])
            self.assertEqual(code, 1)
            self.assertIn("Catalogue load failed", buffer.getvalue())
            self.assertIn("--refresh", buffer.getvalue())
            self.assertFalse(os.path.exists(out))


class CacheValidationTests(unittest.TestCase):
    def patch_floors(self):
        return [
            mock.patch.object(sm, "MIN_PROVIDERS", 1),
            mock.patch.object(sm, "MIN_RAW_MODELS", 1),
        ]

    def test_bad_download_does_not_poison_the_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            cache = os.path.join(tmp, "cache", "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write('{"a": 1}')
            with mock.patch.object(sm, "CACHE", cache), mock.patch.object(
                sm, "download", return_value=b'{"a": NaN}'
            ):
                with self.assertRaises(RuntimeError) as ctx:
                    sm.load_source(["--refresh", path])
            self.assertIn("--refresh", str(ctx.exception))
            with open(path, encoding="utf-8") as fh:
                self.assertEqual(fh.read(), '{"a": 1}')
            self.assertFalse(os.path.exists(cache))
            self.assertEqual(os.listdir(tmp), ["api.json"])

    def test_invalid_downloaded_catalogue_keeps_the_old_cache(self):
        payloads = [b"[]", b"{}", b'{"p": 1}', b'{"p": {"models": {}}}']
        for raw in payloads:
            with self.subTest(raw=raw):
                with tempfile.TemporaryDirectory() as tmp:
                    path = os.path.join(tmp, "api.json")
                    cache = os.path.join(tmp, "cache", "api.json")
                    os.makedirs(os.path.dirname(cache))
                    with open(cache, "wb") as fh:
                        fh.write(self.OLD_RAW)
                    with contextlib.ExitStack() as stack:
                        stack.enter_context(mock.patch.object(sm, "CACHE", cache))
                        stack.enter_context(
                            mock.patch.object(sm, "download", return_value=raw)
                        )
                        for patcher in self.patch_floors():
                            stack.enter_context(patcher)
                        with self.assertRaises(RuntimeError) as ctx:
                            sm.load_source(["--refresh", path])
                    self.assertIn("--refresh", str(ctx.exception))
                    with open(cache, "rb") as fh:
                        self.assertEqual(fh.read(), self.OLD_RAW)
                    self.assertFalse(os.path.exists(cache + ".tmp"))
                    self.assertFalse(os.path.exists(path))

    OLD_RAW = b'{"old": {"models": {"m": {"name": "Old"}}}}'

    def test_valid_refresh_writes_the_shared_cache_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "api.json")
            cache = os.path.join(tmp, "cache", "api.json")
            with open(path, "w", encoding="utf-8") as fh:
                fh.write('{"old": {"models": {"m": {"name": "Old"}}}}')
            with contextlib.ExitStack() as stack:
                stack.enter_context(mock.patch.object(sm, "CACHE", cache))
                stack.enter_context(
                    mock.patch.object(
                        sm, "download", return_value=self.VALID_RAW
                    )
                )
                for patcher in self.patch_floors():
                    stack.enter_context(patcher)
                buffer = io.StringIO()
                stack.enter_context(contextlib.redirect_stdout(buffer))
                payload = sm.load_source(["--refresh", path])
                # The download is held until the run succeeds.
                self.assertFalse(os.path.exists(cache))
                self.assertTrue(sm.commit_source_cache())
            self.assertEqual(payload, self.VALID_CACHE)
            # An explicit --refresh path is never overwritten; the download
            # lands in the shared .cache file instead.
            with open(path, encoding="utf-8") as fh:
                self.assertIn('"Old"', fh.read())
            with open(cache, "rb") as fh:
                self.assertEqual(fh.read(), self.VALID_RAW)
            self.assertIn("shared cache", buffer.getvalue())
            self.assertEqual(
                sorted(os.listdir(tmp)), ["api.json", "cache"]
            )
            self.assertEqual(os.listdir(os.path.join(tmp, "cache")), ["api.json"])

    VALID_CACHE = LoadSourceTests.VALID_CACHE
    VALID_RAW = LoadSourceTests.VALID_RAW


class CacheCommitTests(unittest.TestCase):
    """A bad numeric field must fail the run without replacing the cache."""

    def run_main(self, model_overrides=None):
        model = {
            "name": "M",
            "canonical_model_id": "acme/model",
            "modalities": {"input": ["text"], "output": ["text"]},
            "limit": {"context": 1000, "output": 100},
            "cost": {"input": 0.1, "output": 0.4},
        }
        model.update(model_overrides or {})
        catalog = {"acme": {"models": {"model": model}}}
        raw = json.dumps(catalog).encode("utf-8")
        with tempfile.TemporaryDirectory() as tmp:
            cache = os.path.join(tmp, ".cache", "api.json")
            os.makedirs(os.path.dirname(cache))
            old = b'{"old": true}'
            with open(cache, "wb") as fh:
                fh.write(old)
            out = os.path.join(tmp, "models.json")
            with contextlib.ExitStack() as stack:
                stack.enter_context(mock.patch.object(sm, "CACHE", cache))
                stack.enter_context(mock.patch.object(sm, "OUT", out))
                stack.enter_context(
                    mock.patch.object(sm, "download", return_value=raw)
                )
                for name, value in (
                    ("MIN_PROVIDERS", 1),
                    ("MIN_RAW_MODELS", 1),
                    ("MIN_MODELS_HARD", 1),
                    ("MIN_MODELS_EXPECTED", 1),
                ):
                    stack.enter_context(mock.patch.object(sm, name, value))
                stack.enter_context(
                    mock.patch.object(sm, "previous_model_count", return_value=None)
                )
                code = sm.main(["--refresh"])
            sm._PENDING_CACHE = None
            with open(cache, "rb") as fh:
                cache_bytes = fh.read()
            return (
                code,
                cache_bytes,
                old,
                os.path.exists(out),
                os.path.exists(cache + ".tmp"),
            )

    def test_bad_numeric_field_keeps_the_old_cache(self):
        for overrides in (
            {"cost": {"input": "x", "output": 1}},
            {"limit": {"context": 10**400, "output": 100}},
        ):
            with self.subTest(overrides=overrides):
                code, cache_bytes, old, out_exists, tmp_exists = self.run_main(
                    overrides
                )
                self.assertEqual(code, 1)
                self.assertEqual(cache_bytes, old)
                self.assertFalse(out_exists)
                self.assertFalse(tmp_exists)

    def test_successful_sync_commits_the_download(self):
        code, cache_bytes, old, out_exists, _ = self.run_main()
        self.assertEqual(code, 0)
        self.assertTrue(out_exists)
        self.assertNotEqual(cache_bytes, old)
        self.assertEqual(
            json.loads(cache_bytes)["acme"]["models"]["model"]["name"], "M"
        )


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
