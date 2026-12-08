import modelsJson from './models.json';
import benchmarksJson from './benchmarks.json';
import type { BenchmarksFile, Model, ModelsFile, VariantEntry } from '../lib/types';

export const DATA = modelsJson as unknown as ModelsFile;
export const BENCHMARKS = benchmarksJson as unknown as BenchmarksFile;

export const MODELS: Model[] = DATA.models;
export const LABS = DATA.labs;

export const AGENT_BENCHMARK = 'lmarena-agent';
export const TEXT_BENCHMARK = 'lmarena-elo';
export const ARENA_BENCHMARKS = [AGENT_BENCHMARK, TEXT_BENCHMARK] as const;

export interface ValueRank {
  value: number;
  valueX: number | null;
}

interface ValuePool {
  ranks: Map<string, ValueRank>;
  raws: number[];
  median: number;
}

export function rankFor(raw: number, raws: number[], median: number): ValueRank {
  // Percentile rank with ties sharing the midpoint, matching the other ladders.
  // Count values below and at-or-below instead of searching for `raw`: an
  // effort variant can score outside the canonical pool, where indexOf returns
  // -1 and the old formula produced a negative percentile.
  let lo = 0;
  let hi = 0;
  for (const value of raws) {
    if (value < raw) lo += 1;
    if (value <= raw) hi += 1;
  }
  return {
    value: raws.length ? Math.round((1000 * ((lo + hi) / 2)) / raws.length) / 10 : 0,
    valueX: median ? Math.round((raw / median) * 100) / 100 : null,
  };
}

/**
 * Value = LMArena Agent Arena index ÷ the vendor's own blended price.
 *
 * Both inputs are facts from separate snapshots (models.json holds the
 * first-party price, benchmarks.json holds the arena score), so the rank is
 * derived here instead of being frozen into models.json. Only models with both
 * an arena score and a paid first-party listing qualify; everything else keeps
 * `value: null` and stays off the value ladder.
 */
export function valuePool(
  entries: { id: string; blend: number | null }[],
  scores: Record<string, Record<string, number>>,
): ValuePool {
  const pool: { id: string; raw: number }[] = [];
  for (const entry of entries) {
    const arena = scores?.[entry.id]?.[AGENT_BENCHMARK];
    if (typeof arena !== 'number' || entry.blend == null || entry.blend <= 0) continue;
    pool.push({ id: entry.id, raw: arena / entry.blend });
  }
  const raws = pool.map((entry) => entry.raw).sort((a, b) => a - b);
  const mid = Math.floor(raws.length / 2);
  const median = !raws.length
    ? 0
    : raws.length % 2
      ? raws[mid]
      : (raws[mid - 1] + raws[mid]) / 2;
  const ranks = new Map<string, ValueRank>();
  if (raws.length) {
    for (const entry of pool) ranks.set(entry.id, rankFor(entry.raw, raws, median));
  }
  return { ranks, raws, median };
}

const CANONICAL_VALUE = valuePool(MODELS, BENCHMARKS.scores ?? {});

for (const model of MODELS) {
  const rank = CANONICAL_VALUE.ranks.get(model.id);
  model.value = rank?.value ?? null;
  model.valueX = rank?.valueX ?? null;
}

/** How many models have both an arena score and a first-party price. */
export const VALUE_POOL_SIZE = CANONICAL_VALUE.ranks.size;

/**
 * Rank one arena score against the canonical pool. Used for effort variants,
 * which carry their own Agent Arena score but are not part of the ladder pool.
 */
export function valueForScore(arena: number, blend: number | null): ValueRank | null {
  if (typeof arena !== 'number' || blend == null || blend <= 0) return null;
  if (!CANONICAL_VALUE.raws.length) return null;
  return rankFor(arena / blend, CANONICAL_VALUE.raws, CANONICAL_VALUE.median);
}

const CANONICAL_BY_ID = new Map(MODELS.map((model) => [model.id, model]));

/**
 * LMArena lists one row per model configuration, e.g. `Claude Fable 5.2 (Max)`.
 * Each row becomes a ladder entry that borrows the canonical models.dev specs
 * but keeps its own id, name, score and reasoning-effort label.
 */
const ENTRY_BY_ID = new Map<string, Model>();
const ENTRY_MODELS: Record<string, Model[]> = {};

for (const benchmarkId of ARENA_BENCHMARKS) {
  const entries = BENCHMARKS.entries?.[benchmarkId] ?? {};
  const models: Model[] = [];
  for (const [entryId, entry] of Object.entries(entries)) {
    const base = CANONICAL_BY_ID.get(entry.modelId);
    if (!base) continue;
    let variant = ENTRY_BY_ID.get(entryId);
    if (!variant) {
      variant = {
        ...base,
        id: entryId,
        name: entry.name,
        canonical: base.id,
        variant: entry.variant ?? null,
      };
      ENTRY_BY_ID.set(entryId, variant);
    }
    models.push(variant);
  }
  ENTRY_MODELS[benchmarkId] = models;
}

// Each arena configuration carries its own Agent Arena score, so recompute its
// value from that score instead of inheriting the canonical default. The
// percentile stays anchored to the canonical model pool the ladder ranks.
for (const variant of ENTRY_BY_ID.values()) {
  const arena = BENCHMARKS.scores?.[variant.id]?.[AGENT_BENCHMARK];
  const rank = typeof arena === 'number' ? valueForScore(arena, variant.blend) : null;
  variant.value = rank?.value ?? null;
  variant.valueX = rank?.valueX ?? null;
}

export const ARENA_MODELS_BY_BENCHMARK: Record<string, Model[]> = ENTRY_MODELS;

/** Canonical models plus every LMArena configuration entry. */
export const MODEL_BY_ID = new Map<string, Model>([
  ...MODELS.map((model) => [model.id, model] as const),
  ...ENTRY_BY_ID,
]);

export function isArenaBenchmark(benchmarkId: string): boolean {
  return (ARENA_BENCHMARKS as readonly string[]).includes(benchmarkId);
}

/** Score for a canonical model or one of its arena configuration entries. */
export function scoreFor(model: Model, benchmarkId: string): number | null {
  const own = BENCHMARKS.scores[model.id]?.[benchmarkId];
  if (typeof own === 'number') return own;
  // Arena scores are variant-scoped: never borrow another configuration's score.
  if (isArenaBenchmark(benchmarkId)) return null;
  const parent = model.canonical ?? model.id;
  return parent === model.id ? null : (BENCHMARKS.scores[parent]?.[benchmarkId] ?? null);
}

export function arenaEntry(model: Model, benchmarkId: string): VariantEntry | null {
  return BENCHMARKS.entries?.[benchmarkId]?.[model.id] ?? null;
}

/**
 * Entry metadata for a ladder row or a canonical model. A canonical model has
 * no entry key of its own, so pick the configuration whose score matches the
 * model-level score; fall back to the best-ranked configuration.
 */
export function arenaEntryFor(model: Model, benchmarkId: string): VariantEntry | null {
  const direct = arenaEntry(model, benchmarkId);
  if (direct) return direct;
  const parent = model.canonical ?? model.id;
  const target = BENCHMARKS.scores[parent]?.[benchmarkId];
  const entries = BENCHMARKS.entries?.[benchmarkId] ?? {};
  let fallback: VariantEntry | null = null;
  for (const [entryId, entry] of Object.entries(entries)) {
    if (entry.modelId !== parent) continue;
    const score = BENCHMARKS.scores[entryId]?.[benchmarkId];
    if (target != null && typeof score === 'number' && Math.abs(score - target) < 0.05) {
      return entry;
    }
    if (
      !fallback ||
      (entry.rank ?? Number.MAX_SAFE_INTEGER) < (fallback.rank ?? Number.MAX_SAFE_INTEGER)
    ) {
      fallback = entry;
    }
  }
  return fallback;
}

export const BENCHMARK_COUNT = BENCHMARKS.benchmarks.length;

/**
 * Canonical models that have an unlabelled (`default`) arena configuration.
 * `null` covers a missing variant; `''` is how a stored entry spells "no
 * variant", and both describe the same default configuration.
 */
export function defaultConfigModels(
  entriesByBenchmark: Record<string, Record<string, VariantEntry>> | undefined,
): Set<string> {
  const models = new Set<string>();
  for (const entries of Object.values(entriesByBenchmark ?? {})) {
    for (const entry of Object.values(entries ?? {})) {
      if (entry.variant == null || entry.variant === '') {
        models.add(entry.modelId);
      }
    }
  }
  return models;
}

const DEFAULT_CONFIG_MODELS = defaultConfigModels(
  Object.fromEntries(
    ARENA_BENCHMARKS.map((benchmarkId) => [
      benchmarkId,
      BENCHMARKS.entries?.[benchmarkId] ?? {},
    ]),
  ),
);

/**
 * Effort label a model occupies in the comparison list. A labelled entry
 * keeps its own effort. An unlabelled entry is the `default` configuration and
 * stays unlabelled. A canonical model joins the default configuration when one
 * exists in either arena; otherwise it stands for the configuration its
 * model-level score matches, so adding it from a spec/price ladder and adding
 * that effort row are one entry.
 */
export function compareVariant(model: Model): string {
  if (model.variant != null) return model.variant;
  const canonicalId = model.canonical ?? model.id;
  const isCanonical = model.canonical == null || model.canonical === model.id;
  if (!isCanonical) return '';
  if (DEFAULT_CONFIG_MODELS.has(canonicalId)) return '';
  const agent = arenaEntryFor(model, AGENT_BENCHMARK);
  if (agent) return agent.variant ?? '';
  return arenaEntryFor(model, TEXT_BENCHMARK)?.variant ?? '';
}

export function coverageFor(model: Model): number {
  return BENCHMARKS.benchmarks.reduce(
    (count, benchmark) => count + (scoreFor(model, benchmark.id) != null ? 1 : 0),
    0,
  );
}

export function breakdownFor(model: Model, benchmarkId: string): Record<string, number> | null {
  const own = BENCHMARKS.breakdowns?.[benchmarkId]?.[model.id];
  if (own) return own;
  if (isArenaBenchmark(benchmarkId)) return null;
  const parent = model.canonical ?? model.id;
  return parent === model.id ? null : (BENCHMARKS.breakdowns?.[benchmarkId]?.[parent] ?? null);
}

export function benchmarkById(id: string) {
  return BENCHMARKS.benchmarks.find((benchmark) => benchmark.id === id);
}
