# -*- coding: utf-8 -*-
"""Build src/data/models.json from the models.dev catalogue.

Usage:
    python scripts/sync_models.py                 # downloads https://models.dev/api.json
    python scripts/sync_models.py api.json        # uses a local snapshot
    python scripts/sync_models.py --as-of 2026-12-06
    python scripts/sync_models.py --refresh       # ignore .cache/ and download again
    python scripts/sync_models.py --allow-shrink  # accept a snapshot below 300 models
    python scripts/sync_models.py --force         # accept any model count

The output is JSON consumed by the React app at build time. The download is
cached in .cache/api.json (gitignored). A structurally broken or suspiciously
small catalogue is rejected before the previous snapshot is overwritten.
"""

import datetime
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.request
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "data", "models.json")
CACHE = os.path.join(ROOT, ".cache", "api.json")
API_URL = "https://models.dev/api.json"

# models.dev rejects the default "Python-urllib/x.y" agent with HTTP 403.
USER_AGENT = "llm-rank/0.1 (+https://github.com/cholf5/llmrank)"
HTTP_TIMEOUT = 150
MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024

# Snapshot guards. models.dev currently publishes ~9,900 catalogue rows and
# ~470 usable models across ~327 providers; a much smaller payload means the
# source returned an error page, a partial download, or the transform broke.
MIN_MODELS_HARD = 100
MIN_MODELS_EXPECTED = 300
MIN_PROVIDERS = 200
MIN_RAW_MODELS = 5000
SHRINK_RATIO = 0.90

# ---------------------------------------------------------------------------
# Lab metadata (display name, monogram, accent colour)
# ---------------------------------------------------------------------------
LAB_META = {
    "openai": ("OpenAI", "OA", "#10a37f"),
    "anthropic": ("Anthropic", "AN", "#d97757"),
    "google": ("Google", "GO", "#4285f4"),
    "deepseek": ("DeepSeek", "DS", "#4d6bfe"),
    "meta": ("Meta", "ME", "#0866ff"),
    "mistral": ("Mistral", "MI", "#fa520f"),
    "xai": ("xAI", "XA", "#cbd5e1"),
    "alibaba": ("阿里云 Qwen", "QW", "#ff6a00"),
    "moonshotai": ("月之暗面 Kimi", "KM", "#8b5cf6"),
    "zhipuai": ("智谱 GLM", "GL", "#2563eb"),
    "minimax": ("MiniMax", "MM", "#f43f5e"),
    "nvidia": ("NVIDIA", "NV", "#76b900"),
    "cohere": ("Cohere", "CO", "#39594d"),
    "xiaomi": ("小米 MiMo", "XM", "#ff6900"),
    "tencent": ("腾讯混元", "HY", "#00a4ff"),
    "bytedance-seed": ("字节 Seed", "BD", "#325ab4"),
    "stepfun": ("阶跃星辰", "SF", "#22c55e"),
    "amazon": ("Amazon Nova", "AM", "#ff9900"),
    "microsoft": ("Microsoft", "MS", "#00a4ef"),
    "thinkingmachines": ("Thinking Machines", "TM", "#e11d48"),
    "perplexity": ("Perplexity", "PX", "#20b8cd"),
    "inclusionai": ("蚂蚁 InclusionAI", "IA", "#1677ff"),
    "sakana": ("Sakana AI", "SA", "#f59e0b"),
    "morph": ("Morph", "MO", "#a855f7"),
    "writer": ("Writer", "WR", "#14b8a6"),
    "upstage": ("Upstage", "UP", "#6366f1"),
    "poolside": ("Poolside", "PO", "#84cc16"),
    "inception": ("Inception", "IN", "#ec4899"),
    "nousresearch": ("Nous Research", "NR", "#eab308"),
    "arcee-ai": ("Arcee AI", "AR", "#06b6d4"),
    "rekaai": ("Reka AI", "RK", "#f97316"),
    "aleph-alpha": ("Aleph Alpha", "AA", "#7c3aed"),
    "openbmb": ("OpenBMB", "OB", "#0ea5e9"),
    "baai": ("BAAI", "BA", "#ef4444"),
    "baidu": ("百度", "DU", "#2932e1"),
    "baichuan": ("百川智能", "BC", "#f43f5e"),
    "huawei": ("华为", "HW", "#cf0a2c"),
    "liquid": ("Liquid AI", "LQ", "#22d3ee"),
    "aion-labs": ("Aion Labs", "AL", "#a3e635"),
    "swiss-ai": ("Swiss AI", "SW", "#dc2626"),
    "ibm": ("IBM", "IB", "#0f62fe"),
    "meituan": ("美团 LongCat", "MT", "#ffd100"),
    "sarvam": ("Sarvam AI", "SV", "#f59e0b"),
    "sdaia": ("SDAIA", "SD", "#10b981"),
    "aisingapore": ("AI Singapore", "SG", "#ef4444"),
    "trendyol": ("Trendyol", "TY", "#f97316"),
    "meragpt": ("MeraGPT", "MG", "#8b5cf6"),
    "reflection": ("Reflection", "RF", "#64748b"),
    "unbiased": ("Unbiased", "UB", "#14b8a6"),
    "vispark": ("Vispark", "VP", "#f472b6"),
    "quiverai": ("QuiverAI", "QV", "#06b6d4"),
    "substrate-ai": ("Substrate AI", "SB", "#84cc16"),
    "subquadratic": ("Subquadratic", "SQ", "#e879f9"),
    "paperinstruments": ("Paper Instruments", "PI", "#fb923c"),
    "fireworks": ("Fireworks", "FW", "#f97316"),
    "recursive": ("Recursive", "RC", "#a78bfa"),
    "motif-technologies": ("Motif", "MF", "#2dd4bf"),
    "allenai": ("Allen AI", "AI2", "#38bdf8"),
    "mixedbread": ("Mixedbread", "MB", "#fbbf24"),
    "moondream": ("Moondream", "MD", "#f472b6"),
    "vivgrid": ("Vivgrid", "VV", "#60a5fa"),
    "lightonai": ("LightOn", "LO", "#f59e0b"),
    "ricursiveai": ("Ricursive AI", "RI", "#a78bfa"),
    "deepreinforce": ("DeepReinforce", "DR", "#0ea5e9"),
    "paddlepaddle": ("PaddlePaddle", "PP", "#0284c7"),
    "particle-ai": ("Particle AI", "PA", "#f43f5e"),
    "mindlab": ("MindLab", "ML", "#ec4899"),
}

PALETTE = [
    "#38bdf8", "#a78bfa", "#fb7185", "#34d399", "#fbbf24", "#f472b6",
    "#60a5fa", "#c084fc", "#4ade80", "#fb923c", "#e879f9", "#2dd4bf",
]

# Providers whose listings make good canonical representatives when the lab
# itself has no provider entry in models.dev.
PROVIDER_PRIORITY = [
    "openrouter", "vercel", "nano-gpt", "llmgateway-providers", "llmgateway",
    "kilo", "poe", "aimlapi", "fireworks-ai", "togetherai", "deepinfra",
    "groq", "azure", "amazon-bedrock", "google-vertex", "huggingface",
]

# models.dev catalogs a few vendors under their cloud platform id instead of
# the lab id. Those platforms are the vendor's own API, so their per-token
# price is the official list price and counts as first-party.
FIRST_PARTY_ALIASES = {
    "bytedance-seed": {"volcengine", "byteplus"},
    "tencent": {"tencent-tokenhub"},
    "microsoft": {"azure", "azure-cognitive-services"},
    "amazon": {"amazon-bedrock"},
    "ibm": {"watsonx"},
    "huawei": {"huawei-maas"},
    "arcee-ai": {"arcee"},
    "fireworks": {"fireworks-ai"},
    "zhipuai": {"zai"},
    "google": {"google-vertex"},
    "meituan": {"longcat"},
    "subquadratic": {"subq"},
    "inclusionai": {"bailing"},
}


def first_party_providers(lab):
    """Provider ids that publish a vendor's own list price."""
    return {lab} | FIRST_PARTY_ALIASES.get(lab, set())


# These labs publish stylised/roleplay merges or narrow tool models rather than
# foundation models, which would add noise to a general capability ladder.
EXCLUDED_LABS = {
    "relace", "perceptron", "pipecat-ai", "inference-net", "opendatalab",
    "thedrummer", "sao10k", "gryphe", "cognitivecomputations",
    "anthracite-org", "mancer", "undi95", "radixark", "elorian-labs",
    "tngtech",
}

NAME_PREFIX = re.compile(
    r"^(?:Anthropic|OpenAI|Google|Meta|Mistral|DeepSeek|Alibaba|Qwen/|Qwen|xAI|X\.AI|"
    r"Z\.AI|ZAI|MiniMax|Moonshot\s*AI|NVIDIA|Cohere|Amazon|Microsoft|Tencent|"
    r"ByteDance|Sakana\s*AI|Thinking\s*Machines|Perplexity|Upstage|InclusionAI|"
    r"IBM|Writer|Morph|Poolside|AionLabs|Aion\s*Labs|TheDrummer|Sao10K|Relace|"
    r"Perceptron|Inference\.net|Particle\s*AI|LiquidAI|Elorian|Venice)\s*:\s*",
    re.IGNORECASE,
)
NAME_SUFFIX = re.compile(
    r"\s*(?:\((?:free|latest|\$+)\)|\[(?:free|beta)\]|\bfree\b|\bfree\s*$|\$\$\$\$)\s*$",
    re.IGNORECASE,
)
LAB_PAREN = re.compile(r"\s*\([^)]*\b(?:AI|Labs)\b[^)]*\)\s*$", re.IGNORECASE)
CHANNEL_PAREN = re.compile(r"\s*\([^()]*(?:\([^()]*\))?[^()]*\)\s*$")
CHANNEL_WORDS = re.compile(
    r"(Alibaba Cloud|Tencent Cloud|Perplexity|Sakana\s*AI|Vertex\s*AI|Azure|AWS|"
    r"OpenRouter|Google\s*Cloud|Cloud)",
    re.IGNORECASE,
)

# Non-conversational / specialist models are not part of the general ladder.
BAD_NAME = re.compile(
    r"(embed|rerank|moderation|\bguard\b|classif|detect|ocr|translat|voxtral|"
    r"\btts\b|whisper|speech|\baudio\b|video|\bimage\b|computer[\s-]*use|realtime|"
    r"\blive\b|character|health|qwen-mt|phone|lyria|restyler|robotic|"
    r"safety|calibration|bevformer|streampetr|sparsedrive|paligemma)",
    re.IGNORECASE,
)
BAD_TYPES = {"embedding", "image", "video", "speech", "transcription", "reranking"}


def clean_name(name):
    text = (name or "").strip()
    text = NAME_PREFIX.sub("", text)
    text = re.sub(r"^[A-Za-z][A-Za-z0-9_.-]*/", "", text)
    text = LAB_PAREN.sub("", text)
    while True:
        match = CHANNEL_PAREN.search(text)
        if not match or not CHANNEL_WORDS.search(match.group(0)):
            break
        text = text[:match.start()].rstrip()
    text = NAME_SUFFIX.sub("", text)
    text = re.sub(r"\s+", " ", text).strip(" -–—")
    return text or (name or "").strip()


def norm_name(name):
    return re.sub(r"[^a-z0-9]+", "", (name or "").lower())


# Upstream sometimes points a distinct SKU at another model's canonical id.
# Each correction is keyed by (bad canonical id, normalized listing name), so
# listings that legitimately belong to the other model are left alone.
CANONICAL_OVERRIDES = {
    ("alibaba/qwen3.8-max-preview", "qwen38max"): "alibaba/qwen3.8-max",
    ("xai/grok-code-fast-1", "grok41fastreasoning"): "xai/grok-4.1-fast-reasoning",
    # models.dev alternates between the dated snapshot id and the family id for
    # the same DeepSeek V4 Pro listing, which made the generated models.json
    # flip between snapshots. Keep the shorter family id so benchmark aliases
    # and deployed URLs stay stable.
    ("deepseek/deepseek-v4-pro-0813", "deepseekv4pro"): "deepseek/deepseek-v4-pro",
    # models.dev also alternates the DeepSeek V3 0324 canonical between the
    # dated id and the chat id. Keep the chat id used by the committed
    # benchmark snapshot so a refresh cannot strand its LMArena rows.
    ("deepseek/deepseek-v3-0324", "deepseekv30324"): "deepseek/deepseek-chat-v3-0324",
}


def resolve_canon(model):
    canon = model.get("canonical_model_id")
    if not canon:
        return None
    name_norm = norm_name(clean_name(model.get("name")))
    return CANONICAL_OVERRIDES.get((canon, name_norm), canon)


def clamp01(value):
    return max(0.0, min(1.0, value))


def log_norm(value, floor, ceiling):
    """Map value onto 0..1 on a log scale."""
    if not value or value <= 0:
        return 0.0
    return clamp01(
        math.log10(max(value, floor) / floor) / math.log10(ceiling / floor)
    )


def blended_price(cost):
    if not cost:
        return None
    inp, out = cost.get("input"), cost.get("output")
    if inp is None and out is None:
        return None
    if inp is None:
        inp = out
    if out is None:
        out = inp
    return (inp * 3 + out) / 4


def listing_priced(model):
    """True when a provider listing charges a positive per-token price.

    models.dev also carries free-tier SKUs (`:free` ids, "(free)" names) and
    first-party trial endpoints that report input/output 0. Those must not set
    the model's price while a paid listing exists.
    """
    cost = model.get("cost") or {}
    return _positive_number(cost.get("input")) or _positive_number(cost.get("output"))


def _positive_number(value):
    """True for a real number above zero; malformed values never raise here."""
    return (
        not isinstance(value, bool)
        and isinstance(value, (int, float))
        and value > 0
    )


def pick_price_listing(items, lab, canon):
    """Pick the listing that supplies a model's official price.

    Only the vendor's own listings set a price: the lab's provider entry, or a
    mapped first-party platform such as volcengine for ByteDance. Third-party
    resellers are ignored, so a model with no first-party listing has no price
    at all rather than a price from whichever marketplace happened to rank
    first.

    A vendor often lists several SKUs under one canonical model (a standard
    endpoint plus "Contributor", regional or trial variants). Prefer the listing
    whose id or display name matches the canonical model, then the first paid
    listing in the order the caller supplied; when every first-party listing is
    free, the first one still supplies the $0 so genuinely free models keep
    their price.
    """
    providers = first_party_providers(lab)
    own = [item for item in items if item[0] in providers]
    if not own:
        return None

    slug = canon.split("/", 1)[1] if canon and "/" in canon else None
    if slug:
        slug_norm = norm_name(slug)

        def listing_key(item):
            mid, model = item[1], item[2]
            raw_norm = norm_name(model.get("name"))
            clean_norm = norm_name(clean_name(model.get("name")))
            name_match = 0 if slug_norm in (raw_norm, clean_norm) else 1
            return (0 if mid == slug else 1, name_match)

        own = sorted(own, key=listing_key)

    for item in own:
        if listing_priced(item[2]):
            return item
    return own[0]


def parse_date(value, fallback):
    """Parse `YYYY-MM-DD`, `YYYY-MM` or `YYYY`, matching parse_knowledge."""
    if not value:
        return fallback
    text = str(value)
    if len(text) == 7:
        text += "-01"
    elif len(text) == 4:
        text += "-01-01"
    try:
        return datetime.date.fromisoformat(text[:10])
    except ValueError:
        return fallback


def parse_knowledge(value):
    if not value:
        return None
    text = str(value)
    if len(text) == 7:
        text += "-01"
    elif len(text) == 4:
        text += "-01-01"
    try:
        return datetime.date.fromisoformat(text[:10])
    except ValueError:
        return None


def read_limited(response, limit=MAX_DOWNLOAD_BYTES):
    """Read a response fully, refusing bodies above ``limit`` bytes."""
    declared = response.headers.get("Content-Length")
    if declared is not None:
        try:
            size = int(declared)
        except (TypeError, ValueError):
            size = None
        if size is not None and size > limit:
            raise RuntimeError("response is larger than %d bytes" % limit)
    chunks = []
    total = 0
    while True:
        chunk = response.read(64 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > limit:
            raise RuntimeError("response exceeded %d bytes" % limit)
        chunks.append(chunk)
    return b"".join(chunks)


def download(url):
    """Fetch a URL with a real User-Agent and a small retry budget.

    models.dev answers the default "Python-urllib/x.y" agent with HTTP 403,
    which is how CI broke before this helper existed.
    """
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Accept-Encoding": "identity",
        },
    )
    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=HTTP_TIMEOUT) as resp:
                return read_limited(resp)
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(2**attempt)
                continue
            raise RuntimeError(
                "HTTP %s while downloading %s. The source may be blocking this "
                "network or User-Agent (%s)." % (exc.code, url, USER_AGENT)
            ) from exc
        except (urllib.error.URLError, OSError) as exc:
            last_error = exc
            if attempt < 2:
                time.sleep(2**attempt)
                continue
            raise RuntimeError("could not download %s: %s" % (url, exc)) from exc
    raise RuntimeError("could not download %s: %s" % (url, last_error))


def is_provider(value):
    """A catalogue entry that carries a models map; other dicts are metadata."""
    return isinstance(value, dict) and isinstance(value.get("models"), dict)


def validate_catalog(data):
    """Structural and volume checks for the raw models.dev catalogue.

    A schema change or an HTML error page used to fail deep inside the
    transform (or produce a near-empty snapshot). Reject it up front so the
    previous models.json is left untouched.
    """
    if not isinstance(data, dict):
        return ["catalogue must be a JSON object"]

    errors = []
    raw_models = 0
    providers = 0
    for pid, provider in data.items():
        if not isinstance(provider, dict):
            # Top-level scalars are catalogue metadata (e.g. generated_at).
            continue
        models = provider.get("models")
        if not isinstance(models, dict):
            # A dict without a models map is metadata too, not a provider.
            continue
        providers += 1
        for mid, model in models.items():
            raw_models += 1
            label = "%s/%s" % (pid, mid)
            if not isinstance(model, dict):
                errors.append("model %s is not an object" % label)
                continue
            name = model.get("name")
            if not isinstance(name, str) or not name.strip():
                errors.append("model %s has no name" % label)
            for key in ("modalities", "limit", "cost"):
                value = model.get(key)
                if value is not None and not isinstance(value, dict):
                    errors.append("model %s has a non-object %s" % (label, key))
            reasoning_options = model.get("reasoning_options")
            if reasoning_options is not None and not isinstance(reasoning_options, list):
                errors.append("model %s has a non-list reasoning_options" % label)
            canonical = model.get("canonical_model_id")
            if canonical is not None and not isinstance(canonical, str):
                errors.append("model %s has a non-string canonical_model_id" % label)
            if isinstance(reasoning_options, list):
                for option in reasoning_options:
                    if not isinstance(option, dict) or not isinstance(
                        option.get("type"), str
                    ):
                        errors.append(
                            "model %s has an invalid reasoning_options entry" % label
                        )
                        break
            modalities = model.get("modalities")
            if isinstance(modalities, dict):
                for key in ("input", "output"):
                    value = modalities.get(key)
                    if value is not None and (
                        not isinstance(value, list)
                        or not all(isinstance(item, str) for item in value)
                    ):
                        errors.append(
                            "model %s has a non-string-list modalities.%s"
                            % (label, key)
                        )
            limit = model.get("limit")
            if isinstance(limit, dict):
                # Only the two keys the transform reads are checked; sources
                # may add descriptive keys such as notes.
                for key in ("context", "output"):
                    value = limit.get(key)
                    if value is not None and (
                        isinstance(value, bool)
                        or not isinstance(value, (int, float))
                    ):
                        errors.append(
                            "model %s has a non-number limit.%s" % (label, key)
                        )

    if providers < MIN_PROVIDERS:
        errors.append(
            "catalogue has %d providers, expected at least %d" % (providers, MIN_PROVIDERS)
        )
    if raw_models < MIN_RAW_MODELS:
        errors.append(
            "catalogue has %d raw models, expected at least %d"
            % (raw_models, MIN_RAW_MODELS)
        )
    return errors


def previous_model_count(path=None):
    """Model count of the last written snapshot, or None when unavailable."""
    path = path or OUT
    try:
        with open(path, encoding="utf-8") as fh:
            payload = json.load(fh)
    except (OSError, ValueError):
        return None
    models = payload.get("models") if isinstance(payload, dict) else None
    return len(models) if isinstance(models, list) else None


def expected_and_shrink_errors(count, previous):
    """Soft floors: a smaller-than-usual snapshot, or a sudden shrink."""
    errors = []
    if count < MIN_MODELS_EXPECTED:
        errors.append(
            "%d models produced, below the expected floor of %d" % (count, MIN_MODELS_EXPECTED)
        )
    if previous is not None and count < previous * SHRINK_RATIO:
        errors.append(
            "model count shrank from %d to %d, below %.0f%% of the previous snapshot"
            % (previous, count, SHRINK_RATIO * 100)
        )
    return errors


def snapshot_guard_errors(count, previous, force=False, allow_shrink=False):
    """Size checks that run after dedupe and before models.json is written."""
    if force:
        return []
    errors = []
    if count < MIN_MODELS_HARD:
        errors.append(
            "only %d models produced, below the hard floor of %d"
            % (count, MIN_MODELS_HARD)
        )
    if not allow_shrink:
        errors.extend(expected_and_shrink_errors(count, previous))
    return errors


def reject_json_constant(token):
    """Reject NaN/Infinity tokens: they are not JSON and poison the snapshot."""
    raise ValueError("invalid JSON constant: %s" % token)


def finite_number(value, field, minimum=0, maximum=None, allow_none=True):
    """Validate a numeric field, rejecting bools, NaN, infinities and ranges."""
    if value is None:
        if allow_none:
            return None
        raise ValueError("%s must be a number" % field)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("%s must be a number, got %r" % (field, value))
    try:
        number = float(value)
    except OverflowError:
        raise ValueError("%s is too large to represent" % field) from None
    if not math.isfinite(number):
        raise ValueError("%s must be finite" % field)
    if minimum is not None and number < minimum:
        raise ValueError("%s must be at least %s" % (field, minimum))
    if maximum is not None and number > maximum:
        raise ValueError("%s must be at most %s" % (field, maximum))
    return value


def validate_source_numbers(model):
    """Reject bad raw cost/limit values before any arithmetic touches them."""
    cost = model.get("cost")
    if isinstance(cost, dict):
        for key in ("input", "output", "cache_read"):
            finite_number(cost.get(key), "cost.%s" % key, 0, 1e6)
    limit = model.get("limit")
    if isinstance(limit, dict):
        for key in ("context", "output"):
            finite_number(limit.get(key), "limit.%s" % key, 0, 1e9)


def validate_record_numbers(records):
    """Reject non-finite or out-of-range numbers before serialising."""
    for record in records:
        model_id = record.get("id")
        try:
            finite_number(record.get("costIn"), "costIn", 0, 1e6)
            finite_number(record.get("costOut"), "costOut", 0, 1e6)
            finite_number(record.get("costCache"), "costCache", 0, 1e6)
            finite_number(record.get("ctx"), "ctx", 0, 1e9)
            finite_number(record.get("out"), "out", 0, 1e9)
            # models.dev stores temperature as an ability flag, not a value.
            temperature = record.get("temperature")
            if temperature is not None and not isinstance(temperature, bool):
                raise ValueError("temperature must be a boolean")
        except ValueError as exc:
            raise ValueError("%s: %s" % (model_id, exc)) from exc


def write_json_atomic(path, payload):
    """Write JSON through a temp file so a failed run never truncates the old one."""
    directory = os.path.dirname(path)
    if directory:
        os.makedirs(directory, exist_ok=True)
    tmp = path + ".tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2, allow_nan=False)
            fh.write("\n")
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


# Raw bytes of a catalogue downloaded by load_source(). They are held until
# main() proves the whole snapshot usable, so a payload with a bad numeric
# field can fail the run without evicting the previous good cache.
_PENDING_CACHE = None


def commit_source_cache():
    """Atomically store the last downloaded catalogue; returns True if written."""
    global _PENDING_CACHE
    raw = _PENDING_CACHE
    if raw is None:
        return False
    directory = os.path.dirname(CACHE)
    if directory:
        os.makedirs(directory, exist_ok=True)
    tmp = CACHE + ".tmp"
    try:
        with open(tmp, "wb") as fh:
            fh.write(raw)
        os.replace(tmp, CACHE)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    _PENDING_CACHE = None
    return True


def load_source(args):
    global _PENDING_CACHE
    _PENDING_CACHE = None
    path = None
    index = 0
    while index < len(args):
        arg = args[index]
        if arg == "--as-of":
            index += 2
            continue
        if arg.startswith("--"):
            index += 1
            continue
        path = arg
        index += 1
    explicit = path is not None
    path = path or CACHE
    if "--refresh" not in args and os.path.exists(path):
        try:
            mtime = os.path.getmtime(path)
            with open(path, encoding="utf-8") as fh:
                payload = json.load(fh, parse_constant=reject_json_constant)
        except (OSError, ValueError) as exc:
            raise RuntimeError(
                "cached catalogue at %s could not be read (%s); pass --refresh to "
                "download a fresh copy." % (path, exc)
            ) from exc
        age = time.time() - mtime
        if age > 24 * 60 * 60:
            print(
                "WARNING: using cached catalogue from %s (age %.0fh); "
                "pass --refresh to re-download."
                % (
                    datetime.datetime.fromtimestamp(mtime).strftime("%Y-%m-%d %H:%M"),
                    age / 3600,
                )
            )
        return payload
    print("Downloading", API_URL, "...")
    raw = download(API_URL)
    try:
        payload = json.loads(raw.decode("utf-8"), parse_constant=reject_json_constant)
    except ValueError as exc:
        raise RuntimeError(
            "downloaded catalogue is not valid JSON (%s); the cache was left untouched. "
            "Pass --refresh to try again." % exc
        ) from exc
    # Only replace the cached download once the whole catalogue passes the same
    # structural checks main() applies, so a truncated or error-page payload
    # never evicts a good cache. A rejected download writes no temp file.
    errors = validate_catalog(payload)
    if errors:
        raise RuntimeError(
            "downloaded catalogue failed validation (%s); the cache was left untouched. "
            "Pass --refresh to try again." % errors[0]
        )
    # Hold the download; main() commits it only after the numeric checks and
    # output guards pass. A rejected payload writes no temp file and leaves the
    # previous cache bytes untouched.
    _PENDING_CACHE = raw
    if explicit and path != CACHE:
        print(
            "Note: --refresh keeps %s untouched; the shared cache at %s is "
            "updated once the sync succeeds." % (path, CACHE)
        )
    return payload


def main(argv=None):
    args = sys.argv[1:] if argv is None else argv
    as_of = datetime.date.today()
    for i, arg in enumerate(args):
        if arg == "--as-of" and i + 1 < len(args):
            as_of = datetime.date.fromisoformat(args[i + 1])
    force = "--force" in args
    allow_shrink = "--allow-shrink" in args

    try:
        data = load_source(args)
    except RuntimeError as exc:
        print("Catalogue load failed; models.json was not written:")
        print("  -", exc)
        return 1
    errors = validate_catalog(data)
    if errors:
        print("Catalogue validation failed; models.json was not written:")
        for error in errors[:50]:
            print("  -", error)
        return 1
    provider_count = sum(1 for value in data.values() if is_provider(value))
    print("providers:", provider_count)

    owners = set()
    for pid, provider in data.items():
        if not is_provider(provider):
            continue
        for model in provider.get("models", {}).values():
            canon = resolve_canon(model) or ""
            if canon.startswith(pid + "/"):
                owners.add(pid)
                break
    print("owner providers:", len(owners))

    providers_by_canon = defaultdict(set)
    providers_by_name = defaultdict(set)
    for pid, provider in data.items():
        if not is_provider(provider):
            continue
        for mid, model in provider.get("models", {}).items():
            canon = resolve_canon(model)
            if canon:
                providers_by_canon[canon].add(pid)
            providers_by_name[norm_name(clean_name(model.get("name")))].add(pid)

    groups = defaultdict(list)
    for pid, provider in data.items():
        if not is_provider(provider):
            continue
        for mid, model in provider.get("models", {}).items():
            modalities = model.get("modalities") or {}
            if "text" not in (modalities.get("output") or []):
                continue
            if model.get("type") in BAD_TYPES:
                continue
            item = dict(model)
            item["_clean"] = clean_name(model.get("name"))
            canon = resolve_canon(model)
            if canon:
                groups[canon].append((pid, mid, item))
            elif pid in owners:
                groups["name:" + norm_name(item["_clean"])].append((pid, mid, item))

    # Fold canonical-less owner entries into a canonical group with the same
    # display name (e.g. OpenAI's gpt-5.5-pro alias).
    name_to_canon = {}
    for key, items in groups.items():
        if not key.startswith("name:"):
            name_to_canon.setdefault(norm_name(items[0][2]["_clean"]), key)
    for key in list(groups):
        if key.startswith("name:"):
            target = name_to_canon.get(key[5:])
            if target:
                groups[target].extend(groups.pop(key))

    # Consolidate canonical aliases that share the same lab and display name
    # (e.g. anthropic/claude-haiku-4-5 and ...-20251001). Prefer the shorter
    # canonical id as the surviving key.
    consolidated = {}
    for key in sorted(groups, key=lambda k: (k.startswith("name:"), len(k), k)):
        items = groups[key]
        canon = None if key.startswith("name:") else key
        lab = canon.split("/")[0] if canon else items[0][0]
        name_key = lab + "|" + norm_name(clean_name(items[0][2]["_clean"]))
        if name_key in consolidated:
            consolidated[name_key][1].extend(items)
        else:
            consolidated[name_key] = [key, items]
    groups = {key: items for key, items in consolidated.values()}

    priority = {pid: i for i, pid in enumerate(PROVIDER_PRIORITY)}
    records = []

    for key, items in groups.items():
        canon = None if key.startswith("name:") else key
        lab = canon.split("/")[0] if canon else items[0][0]
        if lab in EXCLUDED_LABS:
            continue

        # Drop groups that only contain deprecated entries, otherwise prefer a
        # still-supported provider listing.
        items = [i for i in items if i[2].get("status") != "deprecated"] or items
        if all(i[2].get("status") == "deprecated" for i in items):
            continue

        # Pick a representative listing. Specs still come from the lab's own
        # entry when it has one; first-party aliases only affect pricing, so
        # switching the price source never rewrites a model's specs or name.
        # Among a lab's own SKUs, prefer the one that names the canonical model
        # so the row is not represented by a "Contributor" or regional variant.
        slug = canon.split("/", 1)[1] if canon and "/" in canon else None
        slug_norm = norm_name(slug) if slug else ""
        has_lab_provider = lab in data

        def canonical_match(item):
            if not has_lab_provider or not slug:
                return (0, 0)
            mid, model = item[1], item[2]
            raw_norm = norm_name(model.get("name"))
            clean_norm = norm_name(clean_name(model.get("name")))
            return (1 if mid == slug else 0, 1 if slug_norm in (raw_norm, clean_norm) else 0)

        def rep_key(item):
            pid, mid, model = item
            cost = model.get("cost") or {}
            limits = model.get("limit") or {}
            own = 1 if pid == lab else 0
            complete = (
                (1 if cost.get("input") is not None else 0)
                + (1 if cost.get("output") is not None else 0)
                + (1 if limits.get("context") else 0)
                + (1 if model.get("knowledge") else 0)
            )
            # Only the lab's own listings can represent the canonical SKU;
            # alias platforms change prices, never specs or names.
            exact, name_match = canonical_match(item) if own else (0, 0)
            return (
                own,
                exact,
                name_match,
                complete,
                -priority.get(pid, 999),
                model.get("last_updated") or "",
            )

        items.sort(key=rep_key, reverse=True)
        pid, mid, model = items[0]
        name = model["_clean"]
        if BAD_NAME.search(name) or name.lower() in {"auto", "restyler 1"}:
            continue

        # Specs come from the representative listing above. The price comes from
        # the vendor's own listing only; without one the model has no price and
        # stays off the price and value ladders.
        price = pick_price_listing(items, lab, canon)

        # Only the representative and the price listing feed the record, so a
        # malformed third-party reseller row is reported but never aborts the
        # whole sync.
        used = {id(model)}
        if price is not None:
            used.add(id(price[2]))
        for item_pid, item_mid, item_model in items:
            if id(item_model) in used:
                continue
            try:
                validate_source_numbers(item_model)
            except ValueError as exc:
                print(
                    "WARNING: ignoring bad numbers for %s/%s: %s"
                    % (item_pid, item_mid, exc)
                )
        for _pid, _mid, item_model in items:
            if id(item_model) not in used:
                continue
            try:
                validate_source_numbers(item_model)
            except ValueError as exc:
                print("Numeric validation failed; models.json was not written:")
                print("  - %s: %s" % (_mid, exc))
                return 1

        if price is None:
            price_pid = None
            cost = {}
        else:
            price_pid, _price_mid, price_model = price
            cost = price_model.get("cost") or {}
        cost_in = cost.get("input")
        cost_out = cost.get("output")
        cost_cache = cost.get("cache_read")
        blend = blended_price(cost)
        if blend is None:
            # A vendor listing with no usable cost is not a price source.
            price_pid = None

        limits = model.get("limit") or {}
        ctx = int(limits.get("context") or 0)
        out = int(limits.get("output") or 0)

        if ctx <= 0 and out <= 0:
            continue

        modalities = model.get("modalities") or {}
        modalities_in = modalities.get("input") or []
        modalities_out = modalities.get("output") or []
        reasoning_opts = sorted(
            {r.get("type") for r in (model.get("reasoning_options") or []) if r.get("type")}
        )

        release = parse_date(model.get("release_date"), datetime.date(2024, 1, 1))
        updated = model.get("last_updated")
        knowledge_date = parse_knowledge(model.get("knowledge"))

        # Coverage across every provider in the catalogue.
        coverage = set(providers_by_canon.get(canon, set())) if canon else set()
        coverage |= set(providers_by_name.get(norm_name(name), set()))
        coverage |= {i[0] for i in items}
        coverage.discard(None)

        score, parts = score_model(
            ctx=ctx,
            out=out,
            release=release,
            reasoning=bool(model.get("reasoning")),
            tool=bool(model.get("tool_call")),
            structured=bool(model.get("structured_output")),
            vision="image" in modalities_in,
            knowledge=knowledge_date,
            providers=len(coverage),
            as_of=as_of,
        )

        record = {
            "id": canon or (lab + "/" + mid),
            "name": name,
            "lab": lab,
            "family": model.get("family"),
            "desc": re.sub(r"\s+", " ", model.get("description") or "").strip()[:400],
            "ctx": ctx,
            "out": out,
            "costIn": cost_in,
            "costOut": cost_out,
            "costCache": cost_cache,
            "blend": round(blend, 4) if blend is not None else None,
            "reasoning": bool(model.get("reasoning")),
            "tool": bool(model.get("tool_call")),
            "structured": bool(model.get("structured_output")),
            "vision": "image" in modalities_in,
            "open": bool(model.get("open_weights")),
            "knowledge": model.get("knowledge"),
            "release": model.get("release_date"),
            "updated": updated,
            "status": model.get("status"),
            "modalities": modalities_in,
            "outModalities": modalities_out,
            "reasoningOptions": reasoning_opts,
            "temperature": model.get("temperature"),
            "providers": len(coverage),
            "score": score,
            "parts": parts,
            "canonical": canon,
            "path": canon or (pid + "/" + mid),
            "repProvider": price_pid,
            "repProviderName": (data.get(price_pid) or {}).get("name") or price_pid,
        }
        records.append(record)

    # Final guard: never show two rows with the same lab + display name.
    # Canonical aliases (dated ids, spaced/hyphenated names) can slip past the
    # grouping pass, so pick the most complete/representative listing once more.
    def record_quality(item):
        return (
            1 if item["canonical"] else 0,
            1 if item["costIn"] is not None and item["costOut"] is not None else 0,
            item["providers"],
            item["ctx"],
            item["out"],
            -(item["blend"] if item["blend"] is not None else 1e9),
            item["release"] or "",
        )

    deduped = {}
    for record in records:
        key = (record["lab"], norm_name(record["name"]))
        existing = deduped.get(key)
        if existing is None or record_quality(record) > record_quality(existing):
            deduped[key] = record
    records = list(deduped.values())

    # The same canonical id can also arrive once from a canonical group and
    # once from a provider-specific alias group; keep one stable row per id.
    by_id = {}
    for record in records:
        existing = by_id.get(record["id"])
        if existing is None or record_quality(record) > record_quality(existing):
            by_id[record["id"]] = record
    records = list(by_id.values())

    # Value (Arena Agent index per dollar) is derived in the frontend from
    # models.json + benchmarks.json, so the two snapshots can refresh in either
    # order without leaving a stale rank behind.

    records.sort(key=lambda r: (-r["score"], r["name"].lower()))

    # ---- lab metadata for the labs that survived ---------------------------
    labs = {}
    fallback_colors = {}
    all_labs = sorted({r["lab"] for r in records})
    for index, lab in enumerate(all_labs):
        if lab in LAB_META:
            name, code, color = LAB_META[lab]
        else:
            name = lab.replace("-", " ").replace("_", " ").title()
            code = re.sub(r"[^A-Za-z0-9]", "", name)[:2].upper() or "??"
            color = PALETTE[index % len(PALETTE)]
        labs[lab] = {"name": name, "code": code, "color": color}
        fallback_colors[lab] = color

    try:
        validate_record_numbers(records)
    except ValueError as exc:
        print("Numeric validation failed; models.json was not written:")
        print("  -", exc)
        return 1

    # Output guards run after dedupe and before anything is written. --force
    # overrides every size check; --allow-shrink only the soft floors.
    previous = previous_model_count()
    if previous is None and os.path.exists(OUT):
        print(
            "WARNING: previous models.json could not be read; the shrink guard is skipped."
        )
    if force or allow_shrink:
        flag = "--force" if force else "--allow-shrink"
        print(
            "WARNING: %s old=%s new=%d"
            % (flag, previous if previous is not None else "unknown", len(records))
        )
    errors = snapshot_guard_errors(
        len(records), previous, force=force, allow_shrink=allow_shrink
    )
    if errors:
        print("Snapshot validation failed; models.json was not written:")
        for error in errors:
            print("  -", error)
        return 1

    free_count = sum(1 for r in records if r["blend"] == 0)
    open_count = sum(1 for r in records if r["open"])
    longest = max((r["ctx"] for r in records), default=0)

    payload = {
        "asOf": as_of.isoformat(),
        "source": "https://models.dev",
        "counts": {
            "models": len(records),
            "labs": len(all_labs),
            "providers": provider_count,
            "free": free_count,
            "open": open_count,
            "longestContext": longest,
        },
        "labs": labs,
        "models": records,
    }

    write_json_atomic(OUT, payload)
    # The snapshot passed every check, so the downloaded catalogue is safe to
    # promote to the shared cache.
    commit_source_cache()

    print("models:", len(records), "labs:", len(all_labs), "free:", free_count)
    print("longest context:", longest)
    print("wrote", OUT)
    print("\nTop 15:")
    for r in records[:15]:
        print(
            f"  {r['score']:5.1f}  {labs[r['lab']]['name']:<18} {r['name']:<36}"
            f" ctx={r['ctx']:<8} ${r['costIn']}/${r['costOut']}"
        )
    return 0


def score_model(ctx, out, release, reasoning, tool, structured, vision,
                knowledge, providers, as_of):
    # Price is deliberately excluded: it is set by the vendor, so it says
    # nothing about capability. The old weights outside price summed to 78;
    # each component is rescaled so the remaining weights sum to 100.
    ctx_n = log_norm(ctx, 16000, 1050000)
    out_n = log_norm(out, 4000, 131072)
    rec_n = clamp01(
        (release - datetime.date(2024, 6, 1)).days
        / max(1, (as_of - datetime.date(2024, 6, 1)).days)
    )
    know_n = 0.0
    if knowledge:
        know_n = clamp01(
            (knowledge - datetime.date(2024, 1, 1)).days
            / max(1, (as_of - datetime.date(2024, 1, 1)).days)
        )
    eco_n = clamp01(math.log10(max(providers, 1)) / math.log10(200))

    parts = {
        "ctx": round(ctx_n * (24 / 78) * 100, 1),
        "out": round(out_n * (12 / 78) * 100, 1),
        "recency": round(rec_n * (10 / 78) * 100, 1),
        "caps": round(
            (
                10 / 78 * reasoning
                + 6 / 78 * tool
                + 4 / 78 * structured
                + 4 / 78 * vision
            )
            * 100,
            1,
        ),
        "knowledge": round(know_n * (4 / 78) * 100, 1),
        "ecosystem": round(eco_n * (4 / 78) * 100, 1),
    }
    return round(sum(parts.values()), 1), parts


if __name__ == "__main__":
    sys.exit(main())
