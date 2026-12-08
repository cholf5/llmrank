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

/**
 * Value = LMArena Agent Arena index ÷ the vendor's own blended price.
 *
 * Both inputs are facts from separate snapshots (models.json holds the
 * first-party price, benchmarks.json holds the arena score), so the rank is
 * derived here instead of being frozen into models.json. Only models with both
 * an arena score and a paid first-party listing qualify; everything else keeps
 * `value: null` and stays off the value ladder.
 */
const VALUE_POOL: { model: Model; raw: number }[] = [];
for (const model of MODELS) {
  const arena = BENCHMARKS.scores?.[model.id]?.[AGENT_BENCHMARK];
  const blend = model.blend;
  if (typeof arena !== 'number' || blend == null || blend <= 0) {
    model.value = null;
    model.valueX = null;
    continue;
  }
  VALUE_POOL.push({ model, raw: arena / blend });
}

const VALUE_RAWS = VALUE_POOL.map((entry) => entry.raw).sort((a, b) => a - b);
const VALUE_MEDIAN = VALUE_RAWS.length ? VALUE_RAWS[Math.floor(VALUE_RAWS.length / 2)] : 0;

for (const { model, raw } of VALUE_POOL) {
  // Percentile rank with ties sharing the midpoint, matching the other ladders.
  const lo = VALUE_RAWS.indexOf(raw);
  const hi = VALUE_RAWS.lastIndexOf(raw) + 1;
  model.value = Math.round((1000 * ((lo + hi) / 2)) / VALUE_RAWS.length) / 10;
  model.valueX = VALUE_MEDIAN ? Math.round((raw / VALUE_MEDIAN) * 100) / 100 : null;
}

/** How many models have both an arena score and a first-party price. */
export const VALUE_POOL_SIZE = VALUE_POOL.length;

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
 * Effort label a model occupies in the comparison list. A canonical model
 * stands for the configuration its model-level score matches, so adding it
 * from a spec/price ladder and adding that effort row are one entry. Other
 * efforts of the same model stay separate entries.
 */
export function compareVariant(model: Model): string {
  if (model.variant != null) return model.variant;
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
