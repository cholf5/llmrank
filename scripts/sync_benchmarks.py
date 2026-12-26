# -*- coding: utf-8 -*-
"""Validate, refresh and merge the benchmark snapshot.

Usage:
    python scripts/sync_benchmarks.py                     # validate committed data
    python scripts/sync_benchmarks.py --list              # show registered adapters
    python scripts/sync_benchmarks.py --refresh           # refresh every adapter
    python scripts/sync_benchmarks.py --refresh swe-bench-verified lmarena-elo
    python scripts/sync_benchmarks.py --refresh --offline # use .cache/ only
    python scripts/sync_benchmarks.py --refresh --dry-run # print without writing

The default run is offline and safe for CI. ``--refresh`` downloads the source,
normalizes it, maps leaderboard names to canonical model ids and rewrites
``src/data/benchmarks.json``. A failed adapter, or one that produces no mapped
scores, leaves the previous scores untouched.

Adapters:
    swe-bench-verified  official SWE-bench leaderboard JSON (mini-SWE-agent only)
    lmarena-elo         LMArena text arena through the Hugging Face datasets API

Only the standard library is used. Raw payloads are cached in .cache/benchmarks/.
"""

import argparse
import copy
import csv
import datetime
import io
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, "src", "data", "models.json")
BENCHMARKS = os.path.join(ROOT, "src", "data", "benchmarks.json")
ALIASES = os.path.join(ROOT, "scripts", "benchmark_aliases.json")
UNMAPPED = os.path.join(ROOT, "scripts", "benchmark_unmapped.json")
CACHE_DIR = os.path.join(ROOT, ".cache", "benchmarks")

USER_AGENT = "llm-rank/0.1 (+https://github.com/cholf5/llmrank)"
HTTP_TIMEOUT = 150
MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

NOTES = (
    "DeepSWE v1.1 is a manually reviewed top-10 snapshot. SWE-bench Verified uses "
    "one mini-SWE-agent major series (bash-only) at a time; LMArena Agent Arena uses "
    "the agent_capability index plus per-task cost from the agent config; LMArena "
    "text uses the text arena (style control, overall). LMArena keeps one entry per "
    "reasoning-effort configuration (Max, xHigh, High, ...). LiveBench 2.0 uses the "
    "published suite weights; BFCL uses native function-calling (FC) rows only. "
    "Scores are facts cited from the listed source and date, not re-run by this project."
)

# A refresh may legitimately drop a few rows, but a large drop usually means the
# source changed its shape or the alias map broke. The floor is the share of the
# previous rows a refresh must keep before it is allowed to overwrite them.
REFRESH_FLOORS = {
    "lmarena-agent": 0.90,
    "lmarena-elo": 0.90,
    "livebench": 0.70,
    "bfcl": 0.70,
    "swe-bench-verified": 0.70,
}
DEFAULT_REFRESH_FLOOR = 0.80
REFRESH_MIN_PREV = 10


class AdapterError(RuntimeError):
    """The source responded, but its data could not be used."""


class AdapterUnavailable(AdapterError):
    """The adapter cannot run here (missing credential or cache)."""


def read_limited(response, limit=MAX_DOWNLOAD_BYTES):
    """Read a response fully, refusing bodies above ``limit`` bytes."""
    declared = response.headers.get("Content-Length")
    if declared is not None:
        try:
            size = int(declared)
        except (TypeError, ValueError):
            size = None
        if size is not None and size > limit:
            raise AdapterError("response is larger than %d bytes" % limit)
    chunks = []
    total = 0
    while True:
        chunk = response.read(64 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > limit:
            raise AdapterError("response exceeded %d bytes" % limit)
        chunks.append(chunk)
    return b"".join(chunks)


def decode_body(raw, charset):
    """Decode with the declared charset, falling back to UTF-8 replacement."""
    try:
        return raw.decode(charset or "utf-8")
    except (LookupError, UnicodeDecodeError):
        return raw.decode("utf-8", errors="replace")


# ---------------------------------------------------------------------------
# I/O helpers
# ---------------------------------------------------------------------------


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def load_unmapped(path=UNMAPPED):
    """Reviewed leaderboard names that have no canonical model in models.json."""
    if not os.path.exists(path):
        return {}
    data = load(path)
    if not isinstance(data, dict):
        raise AdapterError("benchmark_unmapped.json must contain an object")
    result = {}
    for key, value in data.items():
        if key not in ADAPTER_BY_ID:
            raise AdapterError("benchmark_unmapped.json: unknown benchmark %s" % key)
        if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
            raise AdapterError(
                "benchmark_unmapped.json: %s must be a list of names" % key
            )
        result[key] = set(value)
    return result


def save(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2, allow_nan=False)
        fh.write("\n")
    os.replace(tmp, path)


def today():
    return datetime.date.today().isoformat()


def cache_file(name):
    return os.path.join(CACHE_DIR, name + ".json")


def read_cache(name):
    """Return (payload, fetched_at). Missing or unreadable caches return (None, None)."""
    path = cache_file(name)
    if not os.path.exists(path):
        return None, None
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError):
        return None, None
    if isinstance(data, dict) and "payload" in data:
        return data.get("payload"), data.get("fetchedAt")
    return data, None


def write_cache(name, payload, fetched_at):
    os.makedirs(CACHE_DIR, exist_ok=True)
    path = cache_file(name)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(
            {"fetchedAt": fetched_at, "payload": payload},
            fh,
            ensure_ascii=False,
        )
    os.replace(tmp, path)


def http_text(url, headers=None, timeout=HTTP_TIMEOUT):
    request_headers = {
        "User-Agent": USER_AGENT,
        "Accept": "*/*",
        "Accept-Encoding": "identity",
    }
    if headers:
        request_headers.update(headers)
    request = urllib.request.Request(url, headers=request_headers)

    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                charset = response.headers.get_content_charset()
                return decode_body(read_limited(response), charset)
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(2 ** attempt)
                continue
            raise AdapterError("HTTP %s from %s" % (exc.code, url)) from exc
        except (urllib.error.URLError, OSError, ValueError) as exc:
            last_error = exc
            if attempt < 2:
                time.sleep(2 ** attempt)
                continue
            raise AdapterError("could not fetch %s: %s" % (url, exc)) from exc

    raise AdapterError("could not fetch %s: %s" % (url, last_error))


def http_json(url, headers=None, timeout=HTTP_TIMEOUT):
    request_headers = {"Accept": "application/json"}
    if headers:
        request_headers.update(headers)
    try:
        return json.loads(http_text(url, headers=request_headers, timeout=timeout))
    except ValueError as exc:
        raise AdapterError("invalid JSON from %s: %s" % (url, exc)) from exc


# ---------------------------------------------------------------------------
# Leaderboard name normalization
# ---------------------------------------------------------------------------

# Parenthetical text is only treated as a run configuration when it contains a
# real year or a known effort/context marker. Numeric tags such as (0324) are
# model versions, not configurations, and must stay part of the name.
CONFIG_WORDS = (
    "high",
    "max",
    "low",
    "thinking",
    "reasoning",
    "instant",
    "minimal",
    "medium",
    "non-thinking",
    "non-reasoning",
    "effort",
    "budget",
)
YEAR_RE = re.compile(r"(?:19|20)\d{2}")
CONTEXT_RE = re.compile(r"\b\d+(?:\.\d+)?[km]\b", re.IGNORECASE)
TRAILING_PAREN_RE = re.compile(r"\s*\(([^()]*)\)\s*$")


def split_variant(name):
    """Split ``Name (config)`` into ``(base, config)`` when config is a real run setting."""
    match = TRAILING_PAREN_RE.search(name)
    if not match:
        return name.strip(), ""
    detail = match.group(1)
    low = detail.lower()
    is_setting = (
        YEAR_RE.search(low) is not None
        or any(word in low for word in CONFIG_WORDS)
        or CONTEXT_RE.search(low) is not None
    )
    if not is_setting:
        return name.strip(), ""
    return name[: match.start()].strip(), detail


def normalize_tokens(value):
    text = value.lower().replace("+", " plus ")
    text = re.sub(r"(?<=[a-z])(?=[0-9])", " ", text)
    text = re.sub(r"(?<=[0-9])(?=[a-z])", " ", text)
    text = re.sub(r"[^a-z0-9.]+", " ", text)
    tokens = [token.strip(".") for token in text.split()]
    return tuple(sorted(token for token in tokens if token))


def variant_rank(name):
    """Lower is preferred when several rows describe the same canonical model."""
    _base, detail = split_variant(name)
    if not detail:
        return 0
    low = detail.lower()
    if "non-thinking" in low or "non-reasoning" in low:
        return 6
    if "instant" in low:
        return 7
    if "minimal" in low:
        return 8
    if "xhigh" in low:
        return 4
    if "high" in low:
        return 1
    if "thinking" in low or "reasoning" in low:
        return 2
    if "max" in low:
        return 3
    if "medium" in low:
        return 5
    if "low" in low:
        return 9
    # A date-only parenthetical is effectively the plain model.
    return 0.5


EFFORT_LABELS = (
    ("non-thinking", "Non-Thinking"),
    ("non-reasoning", "Non-Reasoning"),
    ("xhigh", "xHigh"),
    ("max", "Max"),
    ("high", "High"),
    ("medium", "Medium"),
    ("low", "Low"),
    ("minimal", "Minimal"),
    ("thinking", "Thinking"),
    ("reasoning", "Reasoning"),
    ("instant", "Instant"),
)


def effort_label(name):
    """Return the reasoning-effort label of a leaderboard row, or ``""``.

    Only real effort/sampling settings count; dates, parameter counts and
    quantisation tags stay part of the row name instead of becoming variants.
    """
    _base, detail = split_variant(name)
    low = detail.lower()
    for token, label in EFFORT_LABELS:
        if token in low:
            return label
    return ""


def entry_id(model_id, label):
    """Stable id for one model configuration, e.g. ``anthropic/x::max``."""
    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-") or "default"
    return "%s::%s" % (model_id, slug)


def build_name_index(models):
    """Map a normalized token set to a unique canonical model id.

    Ambiguous token sets (for example two models whose display names normalize
    to the same tokens) are dropped rather than guessed.
    """
    by_norm: Dict[Tuple[str, ...], Optional[str]] = {}
    for model in models:
        model_id = model.get("id")
        if not model_id:
            continue
        keys = {
            normalize_tokens(model.get("name") or ""),
            normalize_tokens(model_id.split("/")[-1]),
        }
        for key in keys:
            if not key:
                continue
            if key not in by_norm:
                by_norm[key] = model_id
            elif by_norm[key] != model_id:
                by_norm[key] = None
    return {key: value for key, value in by_norm.items() if value}


def resolve_name(display_name, aliases, index):
    if display_name in aliases:
        return aliases[display_name], "alias"
    for candidate in (display_name, split_variant(display_name)[0]):
        model_id = index.get(normalize_tokens(candidate))
        if model_id:
            return model_id, "auto"
    return None, None


@dataclass
class Candidate:
    name: str
    score: float
    date: str
    model_id: str
    how: str


def _candidate_key(candidate):
    date_digits = re.sub(r"\D", "", candidate.date or "")
    date_value = int(date_digits) if date_digits else 0
    tail = (variant_rank(candidate.name), -candidate.score, -date_value)
    return (0 if candidate.how == "alias" else 1,) + tail


def select_scores(rows, aliases, index, no_auto=False, ignore=None):
    """Resolve source rows and pick one configuration per canonical model.

    ``rows`` is an iterable of ``(display_name, score, date)``. The plain/default
    configuration wins over named variants. Names in ``ignore`` are reviewed
    source rows with no canonical model and are dropped before resolution.
    """
    groups: Dict[str, List[Candidate]] = {}
    unresolved: List[str] = []
    ignored = ignore or set()

    for name, score, date in rows:
        if name in ignored:
            continue
        model_id, how = resolve_name(name, aliases, index)
        if how == "auto" and no_auto:
            model_id, how = None, None
        if not model_id:
            unresolved.append(name)
            continue
        groups.setdefault(model_id, []).append(
            Candidate(name=name, score=float(score), date=date or "", model_id=model_id, how=how)
        )

    chosen = {}
    for model_id, candidates in groups.items():
        chosen[model_id] = sorted(candidates, key=_candidate_key)[0]

    auto_matched = sum(1 for candidate in chosen.values() if candidate.how == "auto")

    scores = {model_id: round(candidate.score, 1) for model_id, candidate in chosen.items()}
    matches = {candidate.name: model_id for model_id, candidate in chosen.items()}
    return scores, matches, unresolved, auto_matched


@dataclass
class EntryCandidate(Candidate):
    label: str = ""
    meta: Dict[str, object] = field(default_factory=dict)


def select_entries(rows, aliases, index, no_auto=False, ignore=None):
    """Resolve source rows and keep one row per (model, reasoning effort).

    ``rows`` is an iterable of ``(display_name, score, date, meta)``. Unlike
    :func:`select_scores`, configurations of the same canonical model stay
    separate so a ladder can show Max/High/xHigh as distinct rows. Names in
    ``ignore`` are dropped before resolution.
    """
    groups: Dict[str, List[EntryCandidate]] = {}
    unresolved: List[str] = []
    ignored = ignore or set()

    for name, score, date, meta in rows:
        if name in ignored:
            continue
        model_id, how = resolve_name(name, aliases, index)
        if how == "auto" and no_auto:
            model_id, how = None, None
        if not model_id:
            unresolved.append(name)
            continue
        label = effort_label(name)
        groups.setdefault(entry_id(model_id, label), []).append(
            EntryCandidate(
                name=name,
                score=float(score),
                date=date or "",
                model_id=model_id,
                how=how,
                label=label,
                meta=dict(meta or {}),
            )
        )

    chosen = {
        key: sorted(candidates, key=_candidate_key)[0]
        for key, candidates in groups.items()
    }
    auto_matched = sum(1 for candidate in chosen.values() if candidate.how == "auto")

    scores = {}
    entries = {}
    matches = {}
    for key, candidate in chosen.items():
        scores[key] = round(candidate.score, 1)
        matches[candidate.name] = key
        meta = {
            "modelId": candidate.model_id,
            "name": candidate.name,
            "variant": candidate.label or None,
        }
        for field_name in ("rank", "cost", "sessions"):
            value = candidate.meta.get(field_name)
            if value is not None:
                meta[field_name] = value
        entries[key] = meta

    return scores, entries, matches, unresolved, auto_matched


# ---------------------------------------------------------------------------
# Adapters
# ---------------------------------------------------------------------------


@dataclass
class AdapterResult:
    benchmark_id: str
    scores: Dict[str, float] = field(default_factory=dict)
    entry_scores: Dict[str, float] = field(default_factory=dict)
    entries: Dict[str, Dict[str, object]] = field(default_factory=dict)
    breakdowns: Dict[str, Dict[str, float]] = field(default_factory=dict)
    matches: Dict[str, str] = field(default_factory=dict)
    updated: str = ""
    source_rows: int = 0
    unresolved: List[str] = field(default_factory=list)
    auto_matched: int = 0
    note: str = ""
    skipped: bool = False
    reason: str = ""
    fallbacks: List[str] = field(default_factory=list)


class Adapter:
    benchmark_id = ""
    cache_name = ""
    source_url = ""

    def fetch(self):
        raise NotImplementedError

    def parse(self, payload, fetched_at, aliases, index, no_auto=False):
        raise NotImplementedError


class SweBenchAdapter(Adapter):
    benchmark_id = "swe-bench-verified"
    cache_name = "swe-bench-verified"
    source_url = (
        "https://raw.githubusercontent.com/SWE-bench/swe-bench.github.io/"
        "master/data/leaderboards.json"
    )

    def fetch(self):
        return http_json(self.source_url)

    def parse(self, payload, fetched_at, aliases, index, no_auto=False, ignore=None):
        leaderboards = payload.get("leaderboards") if isinstance(payload, dict) else None
        if not isinstance(leaderboards, list):
            raise AdapterError("SWE-bench payload has no 'leaderboards' list")

        verified = None
        for leaderboard in leaderboards:
            if str(leaderboard.get("name") or "").strip().lower() == "verified":
                verified = leaderboard
                break
        if verified is None:
            raise AdapterError("SWE-bench payload has no Verified leaderboard")

        results = verified.get("results") or []
        mini = [row for row in results if row.get("agent") == "mini-SWE-agent"]
        if not mini:
            raise AdapterError("Verified leaderboard has no mini-SWE-agent rows")

        by_major: Dict[int, List[dict]] = {}
        for row in mini:
            by_major.setdefault(_version_major(row.get("mini-swe-agent_version")), []).append(row)
        major = max(by_major)
        selected = by_major[major]

        best: Dict[str, Tuple[tuple, str, dict]] = {}
        for row in selected:
            name = str(row.get("model_display") or "").strip()
            resolved = row.get("resolved")
            if not name or not isinstance(resolved, (int, float)):
                continue
            version = _version_tuple(row.get("mini-swe-agent_version"))
            date = str(row.get("date") or "")
            previous = best.get(name)
            if previous is None or (version, date) > previous[:2]:
                best[name] = (version, date, row)

        rows = [
            (name, float(record[2]["resolved"]), record[1])
            for name, record in best.items()
        ]
        scores, matches, unresolved, auto_matched = select_scores(
            rows, aliases, index, no_auto=no_auto, ignore=ignore
        )
        updated = max((record[1] for record in best.values()), default="")

        return AdapterResult(
            benchmark_id=self.benchmark_id,
            scores=scores,
            matches=matches,
            updated=updated,
            source_rows=len(selected),
            unresolved=unresolved,
            auto_matched=auto_matched,
            note="mini-SWE-agent v%d.x bash-only; %d Verified rows in the latest major series"
            % (major, len(selected)),
        )


class LmArenaAdapter(Adapter):
    benchmark_id = "lmarena-elo"
    cache_name = "lmarena-elo"
    source_url = "https://arena.ai/leaderboard/text"
    dataset = "lmarena-ai/leaderboard-dataset"
    config = "text_style_control"
    split = "latest"
    categories = (
        "overall",
        "coding",
        "math",
        "hard_prompts",
        "instruction_following",
        "creative_writing",
        "chinese",
    )
    page_size = 100

    def _url(self, offset, category):
        params = {
            "dataset": self.dataset,
            "config": self.config,
            "split": self.split,
            "where": "\"category\"='%s'" % category,
            "offset": offset,
            "length": self.page_size,
        }
        return "https://datasets-server.huggingface.co/filter?" + urllib.parse.urlencode(params)

    def _fetch_category(self, category):
        rows = []
        total = None
        offset = 0
        while True:
            payload = http_json(self._url(offset, category))
            page = payload.get("rows") if isinstance(payload, dict) else None
            if not isinstance(page, list):
                raise AdapterError("LMArena response has no 'rows' list")
            for item in page:
                row = (
                    item.get("row")
                    if isinstance(item, dict) and isinstance(item.get("row"), dict)
                    else item
                )
                if isinstance(row, dict):
                    rows.append(row)
            if total is None and isinstance(payload, dict):
                total = payload.get("num_rows_total")
            offset += len(page)
            if not page:
                break
            if isinstance(total, int) and offset >= total:
                break
            if total is None and len(page) < self.page_size:
                break
            if offset > 50000:
                raise AdapterError("LMArena pagination guard tripped")

        if not rows:
            raise AdapterError("LMArena returned no rows for %s" % category)
        dates = [str(row.get("leaderboard_publish_date") or "") for row in rows]
        return {
            "rows": rows,
            "num_rows_total": total if isinstance(total, int) else len(rows),
            "publish_date": max(dates) if dates else "",
        }

    def fetch(self):
        categories = {}
        for category in self.categories:
            try:
                categories[category] = self._fetch_category(category)
            except AdapterError as exc:
                if category == "overall":
                    raise
                print("  warning: LMArena category %s skipped: %s" % (category, exc))
        return {"categories": categories, "fetched_at": today()}

    def _parse_category(self, payload, category, aliases, index, no_auto, ignore=None):
        rows = payload.get("rows") if isinstance(payload, dict) else None
        if not isinstance(rows, list):
            raise AdapterError("LMArena payload has no 'rows' list for %s" % category)
        data = []
        dates = []
        for row in rows:
            if str(row.get("category") or "").lower() != category:
                continue
            name = str(row.get("model_name") or "").strip()
            rating = row.get("rating")
            if not name or not isinstance(rating, (int, float)):
                continue
            date = str(row.get("leaderboard_publish_date") or "")
            rank = row.get("rank")
            meta = {}
            if isinstance(rank, int):
                meta["rank"] = rank
            dates.append(date)
            data.append((name, float(rating), date, meta))
        plain = [(name, score, date) for name, score, date, _meta in data]
        scores, matches, unresolved, auto_matched = select_scores(
            plain, aliases, index, no_auto=no_auto, ignore=ignore
        )
        entry_scores, entries, _entry_matches, _entry_unresolved, _entry_auto = select_entries(
            data, aliases, index, no_auto=no_auto, ignore=ignore
        )
        updated = max(dates) if dates else ""
        return (
            scores,
            entry_scores,
            entries,
            matches,
            unresolved,
            auto_matched,
            len(data),
            updated,
        )

    def parse(self, payload, fetched_at, aliases, index, no_auto=False, ignore=None):
        categories = payload.get("categories") if isinstance(payload, dict) else None
        if not isinstance(categories, dict):
            # Legacy cache from before category breakdowns: one overall payload.
            if isinstance(payload, dict) and isinstance(payload.get("rows"), list):
                categories = {"overall": payload}
            else:
                raise AdapterError("LMArena payload has no 'categories' object")
        overall = categories.get("overall")
        if not isinstance(overall, dict):
            raise AdapterError("LMArena payload has no overall category")

        (
            scores,
            entry_scores,
            entries,
            matches,
            unresolved,
            auto_matched,
            source_rows,
            updated,
        ) = self._parse_category(
            overall, "overall", aliases, index, no_auto, ignore=ignore
        )
        breakdowns = {}
        dates = [updated]
        for category in self.categories:
            if category == "overall":
                continue
            category_payload = categories.get(category)
            if not isinstance(category_payload, dict):
                continue
            (
                cat_scores,
                cat_entry_scores,
                _cat_entries,
                _cat_matches,
                _cat_unresolved,
                _cat_auto,
                _cat_rows,
                cat_updated,
            ) = self._parse_category(
                category_payload, category, aliases, index, no_auto, ignore=ignore
            )
            combined = dict(cat_scores)
            combined.update(cat_entry_scores)
            if combined:
                breakdowns[category] = combined
            if cat_updated:
                dates.append(cat_updated)

        return AdapterResult(
            benchmark_id=self.benchmark_id,
            scores=scores,
            entry_scores=entry_scores,
            entries=entries,
            breakdowns=breakdowns,
            matches=matches,
            updated=max(dates) if dates else "",
            source_rows=source_rows,
            unresolved=unresolved,
            auto_matched=auto_matched,
            note="text arena, style control, overall + %d categories, reasoning variants kept; %s (%s)"
            % (len(breakdowns), self.dataset, self.split),
        )


class LmArenaAgentAdapter(Adapter):
    """LMArena Agent Arena Index (agent_capability) plus per-task cost.

    The official Agent Arena page ranks one row per model configuration
    (``(Max)``, ``(xHigh)``, ...), so this adapter keeps every configuration as
    a separate entry instead of collapsing them to one row per model.
    """

    benchmark_id = "lmarena-agent"
    cache_name = "lmarena-agent"
    source_url = "https://arena.ai/leaderboard/agent"
    dataset = "lmarena-ai/leaderboard-dataset"
    capability_config = "agent_capability"
    cost_config = "agent"
    split = "latest"
    categories = ("overall", "chat", "code", "work")
    page_size = 100

    def _url(self, config, offset, category):
        params = {
            "dataset": self.dataset,
            "config": config,
            "split": self.split,
            "where": "\"category\"='%s'" % category,
            "offset": offset,
            "length": self.page_size,
        }
        return "https://datasets-server.huggingface.co/filter?" + urllib.parse.urlencode(params)

    def _fetch_category(self, config, category):
        rows = []
        total = None
        offset = 0
        while True:
            payload = http_json(self._url(config, offset, category))
            page = payload.get("rows") if isinstance(payload, dict) else None
            if not isinstance(page, list):
                raise AdapterError("LMArena agent response has no 'rows' list")
            for item in page:
                row = (
                    item.get("row")
                    if isinstance(item, dict) and isinstance(item.get("row"), dict)
                    else item
                )
                if isinstance(row, dict):
                    rows.append(row)
            if total is None and isinstance(payload, dict):
                total = payload.get("num_rows_total")
            offset += len(page)
            if not page:
                break
            if isinstance(total, int) and offset >= total:
                break
            if total is None and len(page) < self.page_size:
                break
            if offset > 50000:
                raise AdapterError("LMArena pagination guard tripped")

        if not rows:
            raise AdapterError("LMArena agent returned no rows for %s" % category)
        dates = [str(row.get("leaderboard_publish_date") or "") for row in rows]
        return {
            "rows": rows,
            "num_rows_total": total if isinstance(total, int) else len(rows),
            "publish_date": max(dates) if dates else "",
        }

    def fetch(self):
        categories = {}
        for category in self.categories:
            try:
                categories[category] = self._fetch_category(
                    self.capability_config, category
                )
            except AdapterError as exc:
                if category == "overall":
                    raise
                print("  warning: LMArena agent category %s skipped: %s" % (category, exc))
        cost = self._fetch_category(self.cost_config, "overall")
        return {"categories": categories, "cost": cost, "fetched_at": today()}

    def _parse_category(self, payload, category, aliases, index, no_auto, costs=None, ignore=None):
        rows = payload.get("rows") if isinstance(payload, dict) else None
        if not isinstance(rows, list):
            raise AdapterError("LMArena agent payload has no 'rows' list for %s" % category)
        data = []
        dates = []
        for row in rows:
            if str(row.get("category") or "").lower() != category:
                continue
            name = str(row.get("model_name") or "").strip()
            score = row.get("index_score")
            if not name or not isinstance(score, (int, float)):
                continue
            date = str(row.get("leaderboard_publish_date") or "")
            meta = {}
            rank = row.get("rank")
            if isinstance(rank, int):
                meta["rank"] = rank
            sessions = row.get("session_count")
            if isinstance(sessions, (int, float)) and math.isfinite(sessions):
                meta["sessions"] = int(sessions)
            if costs:
                cost = costs.get(name)
                if isinstance(cost, (int, float)) and math.isfinite(cost):
                    meta["cost"] = round(float(cost), 4)
            dates.append(date)
            data.append((name, float(score), date, meta))

        plain = [(name, score, date) for name, score, date, _meta in data]
        scores, matches, unresolved, auto_matched = select_scores(
            plain, aliases, index, no_auto=no_auto, ignore=ignore
        )
        entry_scores, entries, _entry_matches, _entry_unresolved, _entry_auto = (
            select_entries(data, aliases, index, no_auto=no_auto, ignore=ignore)
        )
        updated = max(dates) if dates else ""
        return (
            scores,
            entry_scores,
            entries,
            matches,
            unresolved,
            auto_matched,
            len(data),
            updated,
        )

    def parse(self, payload, fetched_at, aliases, index, no_auto=False, ignore=None):
        categories = payload.get("categories") if isinstance(payload, dict) else None
        if not isinstance(categories, dict):
            raise AdapterError("LMArena agent payload has no 'categories' object")
        overall = categories.get("overall")
        if not isinstance(overall, dict):
            raise AdapterError("LMArena agent payload has no overall category")

        costs = {}
        cost_payload = payload.get("cost")
        cost_rows = cost_payload.get("rows") if isinstance(cost_payload, dict) else None
        if isinstance(cost_rows, list):
            for row in cost_rows:
                if str(row.get("category") or "overall").lower() != "overall":
                    continue
                name = str(row.get("model_name") or "").strip()
                value = row.get("cost_per_task_p50")
                if name and isinstance(value, (int, float)):
                    costs[name] = value

        (
            scores,
            entry_scores,
            entries,
            matches,
            unresolved,
            auto_matched,
            source_rows,
            updated,
        ) = self._parse_category(
            overall, "overall", aliases, index, no_auto, costs=costs, ignore=ignore
        )
        breakdowns = {}
        dates = [updated]
        for category in self.categories:
            if category == "overall":
                continue
            category_payload = categories.get(category)
            if not isinstance(category_payload, dict):
                continue
            (
                cat_scores,
                cat_entry_scores,
                _cat_entries,
                _cat_matches,
                _cat_unresolved,
                _cat_auto,
                _cat_rows,
                cat_updated,
            ) = self._parse_category(
                category_payload, category, aliases, index, no_auto, ignore=ignore
            )
            combined = dict(cat_scores)
            combined.update(cat_entry_scores)
            if combined:
                breakdowns[category] = combined
            if cat_updated:
                dates.append(cat_updated)

        return AdapterResult(
            benchmark_id=self.benchmark_id,
            scores=scores,
            entry_scores=entry_scores,
            entries=entries,
            breakdowns=breakdowns,
            matches=matches,
            updated=max(dates) if dates else "",
            source_rows=source_rows,
            unresolved=unresolved,
            auto_matched=auto_matched,
            note="agent arena capability index (overall + %d categories), "
            "one row per reasoning effort, cost from agent config; %s (%s)"
            % (len(breakdowns), self.dataset, self.split),
        )


class LiveBenchAdapter(Adapter):
    benchmark_id = "livebench"
    cache_name = "livebench"
    source_url = "https://livebench.ai/"
    default_release = "20261106"
    suites = (
        "long_agentic",
        "reasoning",
        "coding",
        "browser",
        "data_analysis",
        "research",
        "design",
    )

    def _latest_release(self):
        """Return (release, fallback_reason); the reason is None on discovery."""
        requested = os.environ.get("LIVEBENCH_RELEASE", "").strip()
        if requested:
            return requested, None
        try:
            html = http_text("https://livebench.ai/")
            match = re.search(r"static/js/main\.([a-f0-9]+)\.js", html)
            if not match:
                return self.default_release, "release_discovery_failed"
            bundle = http_text("https://livebench.ai/static/js/main.%s.js" % match.group(1))
            match = re.search(r'Yt=\[((?:"\d{8}",?)+)\]', bundle)
            if not match:
                return self.default_release, "release_discovery_failed"
            releases = re.findall(r'"(\d{8})"', match.group(1))
            if not releases:
                return self.default_release, "release_discovery_failed"
            return max(releases), None
        except AdapterError:
            return self.default_release, "release_discovery_failed"

    def fetch(self):
        release, fallback_reason = self._latest_release()
        base = "https://livebench.ai/data/%s" % release
        table = http_text(base + "/table.csv")
        try:
            categories = http_json(base + "/categories.json")
        except AdapterError:
            categories = {}
        return {
            "release": release,
            "table": table,
            "categories": categories,
            "fetched_at": today(),
            "fallback_reason": fallback_reason,
        }

    def _weights(self, categories):
        weights = {suite: 1.0 for suite in self.suites}
        if not isinstance(categories, dict):
            return weights
        overall = categories.get("_overall_weights") or {}
        if not isinstance(overall, dict):
            overall = {}
        for label, suites in categories.items():
            if label.startswith("_") or not isinstance(suites, list):
                continue
            try:
                weight = float(overall.get(label, 1.0))
            except (TypeError, ValueError):
                weight = 1.0
            for suite in suites:
                if suite in weights:
                    weights[suite] = weight
        return weights

    def parse(self, payload, fetched_at, aliases, index, no_auto=False, ignore=None):
        table = payload.get("table") if isinstance(payload, dict) else None
        if not isinstance(table, str) or not table.strip():
            raise AdapterError("LiveBench payload has no table CSV")
        release = str(payload.get("release") or self.default_release)
        updated = release if DATE_RE.match(release) else (
            "%s-%s-%s" % (release[:4], release[4:6], release[6:8])
            if len(release) == 8 and release.isdigit()
            else release
        )
        weights = self._weights(payload.get("categories"))
        rows = list(csv.DictReader(io.StringIO(table)))
        if not rows:
            raise AdapterError("LiveBench table has no rows")

        data = []
        suite_rows = {suite: [] for suite in self.suites}
        for row in rows:
            name = str(row.get("model") or "").strip()
            if not name:
                continue
            values = {}
            for suite in self.suites:
                raw = str(row.get(suite) or "").strip()
                if not raw:
                    continue
                try:
                    value = float(raw)
                except ValueError:
                    continue
                if 0 <= value <= 100:
                    values[suite] = value
                    suite_rows[suite].append((name, value, updated))
            if not values:
                continue
            total_weight = sum(weights[suite] for suite in values)
            overall = sum(values[suite] * weights[suite] for suite in values) / total_weight
            data.append((name, round(overall, 1), updated))

        scores, matches, unresolved, auto_matched = select_scores(
            data, aliases, index, no_auto=no_auto, ignore=ignore
        )
        breakdowns = {}
        for suite in self.suites:
            if not suite_rows[suite]:
                continue
            suite_scores, _, _, _ = select_scores(
                suite_rows[suite], aliases, index, no_auto=no_auto, ignore=ignore
            )
            if suite_scores:
                breakdowns[suite] = suite_scores

        return AdapterResult(
            benchmark_id=self.benchmark_id,
            scores=scores,
            breakdowns=breakdowns,
            matches=matches,
            updated=updated,
            source_rows=len(data),
            unresolved=unresolved,
            auto_matched=auto_matched,
            note="LiveBench 2.0 release %s; weighted mean of available suites" % updated,
            fallbacks=[payload.get("fallback_reason")] if payload.get("fallback_reason") else [],
        )


class BfclAdapter(Adapter):
    benchmark_id = "bfcl"
    cache_name = "bfcl"
    source_url = "https://gorilla.cs.berkeley.edu/leaderboard.html"
    result_repo = "HuanzhiMao/BFCL-Result"
    fallback_date = "2025-12-16"
    categories = (
        ("non_live", "Non-Live AST Acc"),
        ("live", "Live Acc"),
        ("multi_turn", "Multi Turn Acc"),
        ("web_search", "Web Search Acc"),
        ("memory", "Memory Acc"),
    )

    def _latest_date(self):
        """Return (date, fallback_reason); the reason is None on discovery."""
        requested = os.environ.get("BFCL_RESULT_DATE", "").strip()
        if requested:
            return requested, None
        try:
            payload = http_json(
                "https://api.github.com/repos/%s/contents" % self.result_repo
            )
            dates = [
                item.get("name")
                for item in payload
                if isinstance(item, dict)
                and DATE_RE.match(str(item.get("name") or ""))
            ]
            if not dates:
                return self.fallback_date, "date_discovery_failed"
            return max(dates), None
        except AdapterError:
            return self.fallback_date, "date_discovery_failed"

    def _is_fc(self, name):
        low = name.lower()
        if "prompt" in low:
            return False
        return "(fc" in low or low.endswith("-fc") or low.endswith("-fc-r")

    def _clean(self, name):
        name = re.sub(r"\s*\(fc(?:\s+thinking)?\)\s*$", "", name, flags=re.I)
        name = re.sub(r"-(?:fc|fc-r)$", "", name, flags=re.I)
        name = re.sub(r"[-_ ](?:19|20)\d{2}[-_]\d{2}[-_]\d{2}$", "", name)
        name = re.sub(r"[-_ ](?:19|20)\d{6}$", "", name)
        name = re.sub(r"-v\d+(?::\d+)?$", "", name, flags=re.I)
        name = re.sub(r"-fp8$", "", name, flags=re.I)
        name = re.sub(r"^Moonshotai-", "", name, flags=re.I)
        name = re.sub(r"^Amazon-", "", name, flags=re.I)
        return name.strip()

    def fetch(self):
        date, fallback_reason = self._latest_date()
        url = "https://raw.githubusercontent.com/%s/main/%s/score/data_overall.csv" % (
            self.result_repo,
            date,
        )
        return {
            "date": date,
            "table": http_text(url),
            "fetched_at": today(),
            "fallback_reason": fallback_reason,
        }

    def _percent(self, value):
        text = str(value or "").strip()
        if not text or text.upper() == "N/A":
            return None
        if text.endswith("%"):
            text = text[:-1]
        try:
            number = float(text)
        except ValueError:
            return None
        return round(number, 1) if 0 <= number <= 100 else None

    def parse(self, payload, fetched_at, aliases, index, no_auto=False, ignore=None):
        table = payload.get("table") if isinstance(payload, dict) else None
        if not isinstance(table, str) or not table.strip():
            raise AdapterError("BFCL payload has no CSV")
        date = str(payload.get("date") or self.fallback_date)
        rows = list(csv.DictReader(io.StringIO(table)))
        data = []
        category_rows = {key: [] for key, _ in self.categories}
        for row in rows:
            raw = str(row.get("Model") or "").strip()
            if not raw or not self._is_fc(raw):
                continue
            value = self._percent(row.get("Overall Acc"))
            if value is None:
                continue
            name = self._clean(raw)
            if not name:
                continue
            data.append((name, value, date))
            for key, column in self.categories:
                category_value = self._percent(row.get(column))
                if category_value is not None:
                    category_rows[key].append((name, category_value, date))

        scores, matches, unresolved, auto_matched = select_scores(
            data, aliases, index, no_auto=no_auto, ignore=ignore
        )
        breakdowns = {}
        for key, _ in self.categories:
            if not category_rows[key]:
                continue
            category_scores, _, _, _ = select_scores(
                category_rows[key], aliases, index, no_auto=no_auto, ignore=ignore
            )
            if category_scores:
                breakdowns[key] = category_scores

        return AdapterResult(
            benchmark_id=self.benchmark_id,
            scores=scores,
            breakdowns=breakdowns,
            matches=matches,
            updated=date,
            source_rows=len(data),
            unresolved=unresolved,
            auto_matched=auto_matched,
            note="BFCL V4 overall accuracy, native function-calling (FC) rows only",
            fallbacks=[payload.get("fallback_reason")] if payload.get("fallback_reason") else [],
        )


ADAPTERS = [
    SweBenchAdapter(),
    LmArenaAgentAdapter(),
    LmArenaAdapter(),
    LiveBenchAdapter(),
    BfclAdapter(),
]
ADAPTER_BY_ID = {adapter.benchmark_id: adapter for adapter in ADAPTERS}


def _version_major(version):
    match = re.match(r"(\d+)", str(version or "0"))
    return int(match.group(1)) if match else 0


def _version_tuple(version):
    parts = [int(part) for part in re.findall(r"\d+", str(version or ""))]
    return tuple(parts) if parts else (0,)


# ---------------------------------------------------------------------------
# Refresh orchestration
# ---------------------------------------------------------------------------


def load_payload(adapter, offline):
    """Return ``(payload, fetched_at, fallback)`` for one adapter.

    ``fallback`` is None for a fresh fetch, or ``cache_fallback:<date>`` when
    the source could not be reached and a cached payload was used instead. The
    caller turns that into a warning and, under ``--strict``, a failure, so a
    stale cache never looks like a successful refresh.
    """
    cached, cached_at = read_cache(adapter.cache_name)
    if offline:
        if cached is None:
            raise AdapterUnavailable("no cached payload for %s" % adapter.cache_name)
        return cached, cached_at, None

    try:
        payload = adapter.fetch()
    except AdapterError:
        if cached is None:
            raise
        # run_refresh reports the cache_fallback annotation exactly once.
        return (
            cached,
            cached_at,
            "cache_fallback:%s" % (cached_at or "unknown-date"),
        )

    fetched_at = today()
    write_cache(adapter.cache_name, payload, fetched_at)
    return payload, fetched_at, None


def run_refresh(ids, aliases, index, offline=False, no_auto=False, strict=False, unmapped=None):
    results = []
    strict_errors = []
    memo: Dict[str, Tuple[object, str]] = {}

    for benchmark_id in ids:
        adapter = ADAPTER_BY_ID[benchmark_id]
        ignored = (unmapped or {}).get(benchmark_id, set())
        try:
            if adapter.cache_name not in memo:
                memo[adapter.cache_name] = load_payload(adapter, offline)
            payload, fetched_at, cache_fallback = memo[adapter.cache_name]
            result = adapter.parse(
                payload,
                fetched_at,
                aliases.get(benchmark_id, {}),
                index,
                no_auto=no_auto,
                ignore=ignored,
            )
        except AdapterUnavailable as exc:
            print("  skip %s: %s" % (benchmark_id, exc))
            results.append(AdapterResult(benchmark_id, skipped=True, reason=str(exc)))
            if strict:
                strict_errors.append("%s: %s" % (benchmark_id, exc))
            continue
        except AdapterError as exc:
            print("  error %s: %s" % (benchmark_id, exc))
            results.append(AdapterResult(benchmark_id, skipped=True, reason=str(exc)))
            if strict:
                strict_errors.append("%s: %s" % (benchmark_id, exc))
            continue
        if ignored:
            result.note = (
                (result.note + "; ") if result.note else ""
            ) + "%d reviewed row(s) excluded" % len(ignored)
        if result.unresolved:
            kept = [name for name in result.unresolved if name not in ignored]
            result.unresolved = kept
        if cache_fallback:
            message = "%s: %s" % (benchmark_id, cache_fallback)
            prefix = "::warning::" if os.environ.get("GITHUB_ACTIONS") == "true" else "WARNING:"
            print("%s %s" % (prefix, message))
            if strict:
                strict_errors.append(message)
        for fallback in result.fallbacks:
            message = "%s: %s" % (benchmark_id, fallback)
            prefix = "::warning::" if os.environ.get("GITHUB_ACTIONS") == "true" else "WARNING:"
            print("%s %s" % (prefix, message))
            if strict:
                strict_errors.append(message)
        results.append(result)

    return results, strict_errors


def refresh_guard_errors(benchmarks, results, model_ids):
    """Refuse a refresh that drops too many of the previous rows.

    Only rows that still belong to the current models.dev universe count toward
    the previous total, so pruning a retired model never looks like a
    regression. Both the model-level keys and the entry-level keys are checked.
    """
    scores = benchmarks.get("scores") or {}
    entries = benchmarks.get("entries") or {}
    errors = []
    for result in results:
        if result.skipped:
            continue
        benchmark_id = result.benchmark_id
        old_models = sum(
            1
            for model_id, model_scores in scores.items()
            if model_id in model_ids and benchmark_id in (model_scores or {})
        )
        entry_meta = entries.get(benchmark_id) or {}
        old_entries = 0
        for key, model_scores in scores.items():
            if "::" not in key or benchmark_id not in (model_scores or {}):
                continue
            meta = entry_meta.get(key)
            if meta is None or not isinstance(meta, dict):
                # Without metadata the entry key still names its model, so a
                # retired entry does not look like a live row.
                if key.split("::", 1)[0] in model_ids:
                    old_entries += 1
            elif meta.get("modelId") in model_ids:
                old_entries += 1
        new_models = len(result.scores)
        new_entries = len(result.entry_scores)
        floor = REFRESH_FLOORS.get(benchmark_id, DEFAULT_REFRESH_FLOOR)
        print(
            "%s: model %d→%d, entry %d→%d, floor=%d%%"
            % (benchmark_id, old_models, new_models, old_entries, new_entries, floor * 100)
        )
        for label, old, new in (
            ("model", old_models, new_models),
            ("entry", old_entries, new_entries),
        ):
            if old >= REFRESH_MIN_PREV and new < math.ceil(old * floor):
                errors.append(
                    "%s: %s rows fell from %d to %d (floor %d%%)"
                    % (benchmark_id, label, old, new, floor * 100)
                )

        # A partial breakdown failure would silently replace the whole set, so
        # compare models, categories and rows as well.
        entry_models = {
            entry_id: meta.get("modelId")
            for entry_id, meta in (entries.get(benchmark_id) or {}).items()
            if isinstance(meta, dict)
        }
        old_bd_models, old_categories, old_rows = breakdown_counts(
            (benchmarks.get("breakdowns") or {}).get(benchmark_id), model_ids, entry_models
        )
        new_breakdowns = result.breakdowns or {}
        new_bd_models = set()
        for category_scores in new_breakdowns.values():
            if isinstance(category_scores, dict):
                new_bd_models.update(category_scores)
        new_rows = sum(
            len(category_scores)
            for category_scores in new_breakdowns.values()
            if isinstance(category_scores, dict)
        )
        if new_breakdowns or old_rows:
            print(
                "%s breakdown: model %d→%d, category %d→%d, row %d→%d, floor=%d%%"
                % (
                    benchmark_id,
                    old_bd_models,
                    len(new_bd_models),
                    old_categories,
                    len(new_breakdowns),
                    old_rows,
                    new_rows,
                    floor * 100,
                )
            )
        if new_breakdowns:
            for label, old, new, minimum in (
                ("breakdown model", old_bd_models, len(new_bd_models), REFRESH_MIN_PREV),
                ("breakdown category", old_categories, len(new_breakdowns), 1),
                ("breakdown row", old_rows, new_rows, 1),
            ):
                if old >= minimum and new < math.ceil(old * floor):
                    errors.append(
                        "%s: %s count fell from %d to %d (floor %d%%)"
                        % (benchmark_id, label, old, new, floor * 100)
                    )
        elif old_rows:
            # apply_results() keeps old breakdowns when the refresh produced
            # none, which would leave old category scores paired with the new
            # date. Refuse it unless --force confirms the suite is gone.
            errors.append(
                "%s: no breakdown rows were parsed; %d existing row(s) would be "
                "kept with a new date" % (benchmark_id, old_rows)
            )
    return errors


def breakdown_counts(by_model, model_ids, entry_models):
    """Breakdown models/categories/rows still inside the current universe."""
    if not isinstance(by_model, dict):
        return 0, 0, 0
    categories = set()
    models = 0
    rows = 0
    for key, values in by_model.items():
        if not isinstance(values, dict):
            continue
        if key not in model_ids and entry_models.get(key) not in model_ids:
            continue
        models += 1
        categories.update(values)
        rows += len(values)
    return models, len(categories), rows


def apply_results(benchmarks, results, date, model_count=None):
    merged = json.loads(json.dumps(benchmarks))
    definitions = {bench["id"]: bench for bench in merged.get("benchmarks", [])}
    scores = merged.setdefault("scores", {})

    for result in results:
        if result.skipped:
            continue
        if not result.scores and not result.entry_scores:
            print(
                "  warning: %s produced no mapped scores; keeping existing data%s"
                % (
                    result.benchmark_id,
                    (" (%s)" % result.note) if result.note else "",
                )
            )
            continue

        definition = definitions.get(result.benchmark_id)
        if definition is None:
            print("  warning: %s is not defined in benchmarks.json" % result.benchmark_id)
            continue

        for model_scores in scores.values():
            model_scores.pop(result.benchmark_id, None)

        for model_id, value in result.scores.items():
            scores.setdefault(model_id, {})[result.benchmark_id] = value
        for entry_id, value in result.entry_scores.items():
            scores.setdefault(entry_id, {})[result.benchmark_id] = value

        if result.entries:
            entries = merged.setdefault("entries", {})
            entries[result.benchmark_id] = {
                entry_id: dict(sorted(meta.items()))
                for entry_id, meta in sorted(result.entries.items())
            }

        if result.breakdowns:
            by_model = {}
            for category, category_scores in result.breakdowns.items():
                for model_id, value in category_scores.items():
                    by_model.setdefault(model_id, {})[category] = value
            if by_model:
                breakdowns = merged.setdefault("breakdowns", {})
                breakdowns[result.benchmark_id] = {
                    model_id: dict(sorted(values.items()))
                    for model_id, values in sorted(by_model.items())
                }

        new_breakdown_rows = sum(
            len(category_scores)
            for category_scores in (result.breakdowns or {}).values()
        )
        kept_breakdowns = (merged.get("breakdowns") or {}).get(result.benchmark_id) or {}
        if not new_breakdown_rows and kept_breakdowns:
            # --force can retain the previous category rows; advancing the
            # date would present old scores as freshly refreshed.
            kept_rows = sum(len(values) for values in kept_breakdowns.values())
            print(
                "  warning: %s kept %d old breakdown row(s); its updated date "
                "stays %s. Review provenance."
                % (result.benchmark_id, kept_rows, definition.get("updated") or "unknown")
            )
        else:
            definition["updated"] = result.updated or date
        definition["coverage"] = (
            "complete"
            if model_count and len(result.scores) >= model_count
            else "partial"
        )

    merged["scores"] = {
        model_id: dict(sorted(model_scores.items()))
        for model_id, model_scores in sorted(scores.items())
        if model_scores
    }
    if merged.get("breakdowns"):
        merged["breakdowns"] = {
            benchmark_id: {
                model_id: dict(sorted(values.items()))
                for model_id, values in sorted(by_model.items())
                if values
            }
            for benchmark_id, by_model in sorted(merged["breakdowns"].items())
            if any(by_model.values())
        }
    else:
        merged.pop("breakdowns", None)
    if merged.get("entries"):
        merged["entries"] = {
            benchmark_id: {
                entry_id: dict(sorted(meta.items()))
                for entry_id, meta in sorted(by_entry.items())
                if meta
            }
            for benchmark_id, by_entry in sorted(merged["entries"].items())
            if any(by_entry.values())
        }
    else:
        merged.pop("entries", None)
    merged["asOf"] = date
    merged["notes"] = NOTES
    return merged


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------


def validate(models_file, benchmarks, aliases):
    errors = []

    models = models_file.get("models") or []
    model_ids = {model.get("id") for model in models}
    definitions = benchmarks.get("benchmarks") or []
    benchmark_ids = [definition.get("id") for definition in definitions]
    by_id = {definition.get("id"): definition for definition in definitions}

    if len(benchmark_ids) != len(set(benchmark_ids)):
        errors.append("duplicate benchmark ids")
    if not benchmarks.get("asOf"):
        errors.append("benchmarks.asOf is missing")
    if not isinstance(benchmarks.get("notes"), str) or not benchmarks.get("notes").strip():
        errors.append("benchmarks.notes is missing")

    for definition in definitions:
        benchmark_id = definition.get("id") or "<missing id>"
        for key in ("id", "name", "category", "unit", "source", "sourceUrl", "description"):
            value = definition.get(key)
            if not isinstance(value, str) or not value.strip():
                errors.append("%s: missing %s" % (benchmark_id, key))
        if not isinstance(definition.get("higherIsBetter"), bool):
            errors.append("%s: higherIsBetter must be a boolean" % benchmark_id)
        if definition.get("coverage") not in ("complete", "partial", "pending"):
            errors.append("%s: coverage must be complete, partial or pending" % benchmark_id)
        updated = definition.get("updated") or ""
        if updated and not DATE_RE.match(str(updated)):
            errors.append("%s: updated must be YYYY-MM-DD" % benchmark_id)

    entries = benchmarks.get("entries") or {}
    entry_ids = set()
    if entries and not isinstance(entries, dict):
        errors.append("benchmarks.entries must be an object")
        entries = {}
    for benchmark_id, by_entry in entries.items():
        if benchmark_id not in by_id:
            errors.append("unknown benchmark in entries: %s" % benchmark_id)
            continue
        if not isinstance(by_entry, dict):
            errors.append("%s: entries must be an object" % benchmark_id)
            continue
        for entry_key, meta in by_entry.items():
            if not isinstance(entry_key, str) or not entry_key.strip():
                errors.append("%s: empty entry id" % benchmark_id)
                continue
            entry_ids.add(entry_key)
            if not isinstance(meta, dict):
                errors.append("%s/%s: entry must be an object" % (benchmark_id, entry_key))
                continue
            if meta.get("modelId") not in model_ids:
                errors.append(
                    "%s/%s: entry references unknown model id %r"
                    % (benchmark_id, entry_key, meta.get("modelId"))
                )
            if not isinstance(meta.get("name"), str) or not meta.get("name").strip():
                errors.append("%s/%s: entry name is missing" % (benchmark_id, entry_key))
            variant = meta.get("variant")
            if variant is not None and (
                not isinstance(variant, str) or not variant.strip()
            ):
                errors.append(
                    "%s/%s: entry variant must be a string or null"
                    % (benchmark_id, entry_key)
                )
            rank = meta.get("rank")
            if rank is not None and (isinstance(rank, bool) or not isinstance(rank, int)):
                errors.append(
                    "%s/%s: entry rank must be an integer" % (benchmark_id, entry_key)
                )
            for meta_key in ("cost", "sessions"):
                value = meta.get(meta_key)
                if value is not None and (
                    isinstance(value, bool)
                    or not isinstance(value, (int, float))
                    or not math.isfinite(value)
                ):
                    errors.append(
                        "%s/%s: entry %s must be numeric"
                        % (benchmark_id, entry_key, meta_key)
                    )

    for model_id, model_scores in (benchmarks.get("scores") or {}).items():
        if model_id not in model_ids and model_id not in entry_ids:
            errors.append("unknown model id in scores: %s" % model_id)
        if not isinstance(model_scores, dict):
            errors.append("%s: score entry must be an object" % model_id)
            continue
        for benchmark_id, value in model_scores.items():
            if benchmark_id not in by_id:
                errors.append("%s: unknown benchmark %s" % (model_id, benchmark_id))
                continue
            if (
                isinstance(value, bool)
                or not isinstance(value, (int, float))
                or not math.isfinite(value)
            ):
                errors.append("%s/%s: non-numeric score %r" % (model_id, benchmark_id, value))
                continue
            unit = by_id[benchmark_id].get("unit")
            if unit == "%" and not 0 <= value <= 100:
                errors.append("%s/%s: percent score outside 0..100" % (model_id, benchmark_id))
            elif unit in ("Elo", "Index") and not 0 < value < 4000:
                errors.append(
                    "%s/%s: %s score outside a sane range"
                    % (model_id, benchmark_id, unit)
                )

    breakdowns = benchmarks.get("breakdowns") or {}
    if breakdowns and not isinstance(breakdowns, dict):
        errors.append("benchmarks.breakdowns must be an object")
        breakdowns = {}
    for benchmark_id, by_model in breakdowns.items():
        if benchmark_id not in by_id:
            errors.append("unknown benchmark in breakdowns: %s" % benchmark_id)
            continue
        if not isinstance(by_model, dict):
            errors.append("%s: breakdown entry must be an object" % benchmark_id)
            continue
        for model_id, categories in by_model.items():
            if model_id not in model_ids and model_id not in entry_ids:
                errors.append("unknown model id in breakdowns: %s" % model_id)
            if not isinstance(categories, dict):
                errors.append("%s/%s: breakdown must be an object" % (benchmark_id, model_id))
                continue
            for category, value in categories.items():
                if not isinstance(category, str) or not category.strip():
                    errors.append("%s/%s: empty breakdown category" % (benchmark_id, model_id))
                    continue
                if (
                    isinstance(value, bool)
                    or not isinstance(value, (int, float))
                    or not math.isfinite(value)
                ):
                    errors.append(
                        "%s/%s/%s: non-numeric breakdown score %r"
                        % (benchmark_id, model_id, category, value)
                    )
                    continue
                unit = by_id[benchmark_id].get("unit")
                if unit == "%" and not 0 <= value <= 100:
                    errors.append(
                        "%s/%s/%s: percent score outside 0..100"
                        % (benchmark_id, model_id, category)
                    )
                elif unit in ("Elo", "Index") and not 0 < value < 4000:
                    errors.append(
                        "%s/%s/%s: %s score outside a sane range"
                        % (benchmark_id, model_id, category, unit)
                    )

    if not isinstance(aliases, dict):
        errors.append("benchmark_aliases.json must contain an object")
    else:
        for benchmark_id, mapping in aliases.items():
            if benchmark_id not in by_id:
                errors.append("unknown benchmark in aliases: %s" % benchmark_id)
                continue
            if not isinstance(mapping, dict):
                errors.append("%s: alias entry must be an object" % benchmark_id)
                continue
            for source_name, model_id in mapping.items():
                if not isinstance(source_name, str) or not source_name.strip():
                    errors.append("%s: empty alias name" % benchmark_id)
                if model_id not in model_ids:
                    errors.append(
                        "alias %s/%s: unknown model id %s"
                        % (benchmark_id, source_name, model_id)
                    )

    return errors


def print_results(results):
    for result in results:
        if result.skipped:
            print(
                "%-22s %s"
                % (result.benchmark_id, "skipped (%s)" % (result.reason or "unavailable"))
            )
            continue
        print(
            "%-22s %4d scores %4d entries  updated %-10s rows %-4d unmapped %-4d auto %-4d  %s"
            % (
                result.benchmark_id,
                len(result.scores),
                len(result.entry_scores),
                result.updated or "—",
                result.source_rows,
                len(result.unresolved),
                result.auto_matched,
                result.note,
            )
        )
        if result.breakdowns:
            print(
                "    breakdown: %s"
                % ", ".join("%s=%d" % (key, len(value)) for key, value in result.breakdowns.items())
            )
        if result.auto_matched:
            print(
                "    %d row(s) auto-matched; add reviewed names to "
                "scripts/benchmark_aliases.json to pin them" % result.auto_matched
            )
        if result.unresolved:
            preview = ", ".join(result.unresolved[:6])
            if len(result.unresolved) > 6:
                preview += ", …"
            print("    unmapped: %s" % preview)


def print_summary(benchmarks):
    scores = benchmarks.get("scores") or {}
    entries = benchmarks.get("entries") or {}
    for definition in benchmarks.get("benchmarks", []):
        count = sum(1 for model_scores in scores.values() if definition["id"] in model_scores)
        entry_count = len(entries.get(definition["id"], {}))
        print(
            "%-24s %3d scores %3d entries  [%s]  updated %s"
            % (
                definition["name"],
                count,
                entry_count,
                definition["coverage"],
                definition["updated"] or "—",
            )
        )


def prune_missing_models(models_file, benchmarks, aliases):
    """Drop benchmark and alias rows whose model is absent from models.json.

    models.dev drops models over time. Keeping their scores would fail the
    universe check and block every deployment, even though the rows are inert
    (the model registry is models.json). This prunes the committed snapshot in
    place and returns a count per table.
    """
    valid = {
        model.get("id")
        for model in models_file.get("models") or []
        if model.get("id")
    }
    removed = {"scores": 0, "entries": 0, "breakdowns": 0, "aliases": 0}

    entries = benchmarks.get("entries") or {}
    kept_entries = {}
    entry_models = {}
    if isinstance(entries, dict):
        for benchmark_id, by_entry in entries.items():
            kept = {}
            for entry_id, meta in (by_entry or {}).items():
                model_id = meta.get("modelId") if isinstance(meta, dict) else None
                if model_id in valid:
                    kept[entry_id] = meta
                    entry_models[entry_id] = model_id
                else:
                    removed["entries"] += 1
            if kept:
                kept_entries[benchmark_id] = kept
    if kept_entries:
        benchmarks["entries"] = kept_entries
    else:
        benchmarks.pop("entries", None)

    def keep_key(key):
        return key in valid or key in entry_models

    scores = benchmarks.get("scores") or {}
    kept_scores = {}
    for key, value in scores.items():
        if keep_key(key):
            kept_scores[key] = value
        else:
            removed["scores"] += 1
    benchmarks["scores"] = kept_scores

    breakdowns = benchmarks.get("breakdowns") or {}
    kept_breakdowns = {}
    if isinstance(breakdowns, dict):
        for benchmark_id, by_model in breakdowns.items():
            kept = {}
            for key, value in (by_model or {}).items():
                if keep_key(key):
                    kept[key] = value
                else:
                    removed["breakdowns"] += 1
            if kept:
                kept_breakdowns[benchmark_id] = kept
    if kept_breakdowns:
        benchmarks["breakdowns"] = kept_breakdowns
    else:
        benchmarks.pop("breakdowns", None)

    if isinstance(aliases, dict):
        kept_aliases = {}
        for benchmark_id, mapping in aliases.items():
            kept = {}
            for name, model_id in (mapping or {}).items():
                if model_id in valid:
                    kept[name] = model_id
                else:
                    removed["aliases"] += 1
            if kept:
                kept_aliases[benchmark_id] = kept
        aliases.clear()
        aliases.update(kept_aliases)

    return removed


def prune_guard_errors(removed, old_scores, old_aliases):
    """Refuse a prune that would delete a large part of the snapshot.

    ``--prune`` follows models.dev, so a few removals are expected. Deleting
    more than 10 score rows (or 10% of them, whichever is larger) usually means
    models.json itself is broken or truncated, not that models were retired.
    """
    errors = []
    score_limit = max(10, old_scores * 0.10)
    alias_limit = max(5, old_aliases * 0.10)
    if removed.get("scores", 0) > score_limit:
        errors.append(
            "prune would remove %d score row(s), more than the %d allowed"
            % (removed["scores"], math.floor(score_limit))
        )
    if removed.get("aliases", 0) > alias_limit:
        errors.append(
            "prune would remove %d alias row(s), more than the %d allowed"
            % (removed["aliases"], math.floor(alias_limit))
        )
    return errors


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def build_parser():
    parser = argparse.ArgumentParser(
        description="Validate or refresh the benchmark snapshot."
    )
    parser.add_argument(
        "--refresh",
        nargs="*",
        metavar="ID",
        help="refresh these benchmark ids (omit values to refresh every adapter)",
    )
    parser.add_argument(
        "--offline",
        action="store_true",
        help="use .cache/benchmarks payloads; never touch the network",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="build and validate the refreshed snapshot without writing it",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="exit non-zero when an adapter is skipped or fails",
    )
    parser.add_argument(
        "--no-auto-match",
        action="store_true",
        help="only use explicit entries from benchmark_aliases.json",
    )
    parser.add_argument(
        "--prune",
        action="store_true",
        help="drop benchmark and alias rows for models absent from models.json",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help=(
            "write even when a refresh or prune guard reports a large drop; a "
            "legitimate category removal or a sparser suite can trip the "
            "breakdown guard, so review the diff and confirm before forcing. "
            "When old breakdown rows are kept, that benchmark's updated date "
            "stays unchanged"
        ),
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="list registered adapters and exit",
    )
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)

    if args.list:
        for adapter in ADAPTERS:
            print("%-22s %s" % (adapter.benchmark_id, adapter.source_url))
        return 0

    models_file = load(MODELS)
    benchmarks = load(BENCHMARKS)
    aliases = load(ALIASES)

    prune_changed = False
    # A refresh must also prune first: aliases and old rows that point at models
    # retired from models.dev would otherwise be resurrected by the refresh and
    # fail validation before the separate --prune workflow step can run.
    if args.prune or args.refresh is not None:
        # Work on copies so a failed guard or validation never leaves the
        # in-memory snapshot half-pruned. Nothing is written here: the prune is
        # only saved together with the run that finally validates its output.
        old_scores = (
            len(benchmarks.get("scores") or {}) if isinstance(benchmarks, dict) else 0
        )
        old_aliases = (
            sum(len(mapping or {}) for mapping in aliases.values())
            if isinstance(aliases, dict)
            else 0
        )
        pruned_benchmarks = copy.deepcopy(benchmarks)
        pruned_aliases = copy.deepcopy(aliases)
        removed = prune_missing_models(models_file, pruned_benchmarks, pruned_aliases)
        changed = any(removed.values())
        print(
            "Prune: %d score row(s), %d entry row(s), %d breakdown row(s), "
            "%d alias row(s) removed%s."
            % (
                removed["scores"],
                removed["entries"],
                removed["breakdowns"],
                removed["aliases"],
                " (dry run)" if args.dry_run and changed else "",
            )
        )

        guard_errors = prune_guard_errors(removed, old_scores, old_aliases)
        if guard_errors:
            if args.force:
                for error in guard_errors:
                    print("OVERRIDE:", error)
            else:
                print("Prune guard failed; benchmarks.json was not written:")
                for error in guard_errors:
                    print("  -", error)
                return 1

        errors = validate(models_file, pruned_benchmarks, pruned_aliases)
        if errors:
            print("Pruned snapshot failed validation; benchmarks.json was not written:")
            for error in errors:
                print("  -", error)
            return 1

        prune_changed = changed
        benchmarks, aliases = pruned_benchmarks, pruned_aliases

    if args.refresh is None:
        errors = validate(models_file, benchmarks, aliases)
        print_summary(benchmarks)
        if errors:
            print("Benchmark validation failed:")
            for error in errors:
                print("  -", error)
            return 1
        if prune_changed and not args.dry_run:
            save(BENCHMARKS, benchmarks)
            save(ALIASES, aliases)
        print("Benchmark snapshot OK.")
        return 0

    requested = args.refresh or [adapter.benchmark_id for adapter in ADAPTERS]
    unknown = [benchmark_id for benchmark_id in requested if benchmark_id not in ADAPTER_BY_ID]
    if unknown:
        print("Unknown benchmark id(s): %s" % ", ".join(unknown))
        print("Registered: %s" % ", ".join(ADAPTER_BY_ID))
        return 2

    index = build_name_index(models_file.get("models") or [])
    unmapped = load_unmapped()
    print("Refreshing %d adapter(s)%s" % (len(requested), " from cache" if args.offline else ""))
    results, strict_errors = run_refresh(
        requested,
        aliases,
        index,
        offline=args.offline,
        no_auto=args.no_auto_match,
        strict=args.strict,
        unmapped=unmapped,
    )
    print_results(results)

    if not any(not result.skipped and result.scores for result in results):
        if prune_changed and not args.dry_run:
            save(BENCHMARKS, benchmarks)
            save(ALIASES, aliases)
            print("No benchmark scores refreshed; pruned snapshot written.")
        else:
            print("No benchmark scores refreshed; benchmarks.json left unchanged.")
        if strict_errors:
            print("Strict mode: adapter failures:")
            for error in strict_errors:
                print("  -", error)
            return 1
        return 0

    model_ids = {model.get("id") for model in models_file.get("models") or []}
    guard_errors = refresh_guard_errors(benchmarks, results, model_ids)
    if guard_errors:
        if args.force:
            for error in guard_errors:
                print("OVERRIDE:", error)
        else:
            print("Refresh guard failed; benchmarks.json was not written:")
            for error in guard_errors:
                print("  -", error)
            return 1

    merged = apply_results(
        benchmarks,
        results,
        today(),
        model_count=len(models_file.get("models") or []),
    )
    errors = validate(models_file, merged, aliases)
    print_summary(merged)

    if errors:
        print("Refreshed snapshot failed validation:")
        for error in errors:
            print("  -", error)
        return 1

    if args.dry_run:
        print("Dry run: benchmarks.json was not written.")
    else:
        save(BENCHMARKS, merged)
        if prune_changed:
            save(ALIASES, aliases)
        print("Wrote %s." % os.path.relpath(BENCHMARKS, ROOT))

    if strict_errors:
        print("Strict mode: adapter failures:")
        for error in strict_errors:
            print("  -", error)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
