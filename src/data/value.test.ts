import { describe, expect, it } from 'vitest';
import {
  AGENT_BENCHMARK,
  ARENA_MODELS_BY_BENCHMARK,
  BENCHMARKS,
  MODELS,
  VALUE_POOL_SIZE,
  compareVariant,
  defaultConfigModels,
  rankFor,
  valueForScore,
  valuePool,
} from './index';

function scores(values: Record<string, number>) {
  return Object.fromEntries(
    Object.entries(values).map(([id, value]) => [id, { [AGENT_BENCHMARK]: value }]),
  );
}

describe('value pool', () => {
  it('ranks a model by arena score per first-party dollar', () => {
    const pool = valuePool(
      [
        { id: 'a', blend: 1 },
        { id: 'b', blend: 2 },
      ],
      scores({ a: 1000, b: 1000 }),
    );
    expect(pool.ranks.get('a')!.value).toBeGreaterThan(pool.ranks.get('b')!.value);
    // raws are [500, 1000], so the median is 750: 1000/750 = 1.33, 500/750 = 0.67.
    expect(pool.ranks.get('a')!.valueX).toBe(1.33);
    expect(pool.ranks.get('b')!.valueX).toBe(0.67);
  });

  it('shares the midpoint when two models tie', () => {
    const pool = valuePool(
      [
        { id: 'a', blend: 1 },
        { id: 'b', blend: 1 },
      ],
      scores({ a: 1000, b: 1000 }),
    );
    expect(pool.ranks.get('a')!.value).toBe(50);
    expect(pool.ranks.get('b')!.value).toBe(50);
  });

  it('keeps in-pool ranks and clamps values outside the pool', () => {
    const raws = [100, 200, 200, 300];
    // In-pool values keep the old midpoint-of-ties result.
    expect(rankFor(100, raws, 200).value).toBe(12.5);
    expect(rankFor(200, raws, 200).value).toBe(50);
    expect(rankFor(300, raws, 200).value).toBe(87.5);
    // A variant can score below or above every canonical value.
    expect(rankFor(50, raws, 200).value).toBe(0);
    expect(rankFor(400, raws, 200).value).toBe(100);
    // A value inside the range but not a member still lands between its
    // neighbours (50 here: (lo+hi)/2 = 1 of n = 2), never at 0.
    expect(rankFor(150, [100, 200], 100).value).toBe(50);
  });

  it('skips models without an arena score or a paid price', () => {
    const pool = valuePool(
      [
        { id: 'a', blend: 1 },
        { id: 'b', blend: null },
        { id: 'c', blend: 0 },
        { id: 'd', blend: 1 },
      ],
      scores({ a: 1000, b: 1000, c: 1000 }),
    );
    expect([...pool.ranks.keys()]).toEqual(['a']);
  });

  it('returns an empty pool when nothing qualifies', () => {
    expect(valuePool([], {}).ranks.size).toBe(0);
  });
});

describe('value data', () => {
  it('has a non-trivial pool, so an empty benchmark file cannot pass silently', () => {
    expect(VALUE_POOL_SIZE).toBeGreaterThan(20);
    expect(VALUE_POOL_SIZE).toBeLessThanOrEqual(MODELS.length);
  });

  it('gives each effort variant its own value from its own score', () => {
    const scored = (ARENA_MODELS_BY_BENCHMARK['lmarena-agent'] ?? []).filter(
      (model) => {
        const arena = BENCHMARKS.scores?.[model.id]?.[AGENT_BENCHMARK];
        return typeof arena === 'number' && model.blend != null && model.blend > 0;
      },
    );
    expect(scored.length).toBeGreaterThan(0);
    for (const variant of scored) {
      const arena = BENCHMARKS.scores[variant.id][AGENT_BENCHMARK];
      expect(variant.value, variant.id).toBe(valueForScore(arena, variant.blend)?.value ?? null);
    }
    const differsFromCanonical = scored.some((variant) => {
      const base = MODELS.find((model) => model.id === variant.canonical);
      return (
        base?.value != null &&
        variant.value != null &&
        Math.abs(base.value - variant.value) > 0.05
      );
    });
    expect(differsFromCanonical).toBe(true);
  });

  it('never ranks an arena variant below 0 or above 100', () => {
    const variants = ARENA_MODELS_BY_BENCHMARK['lmarena-agent'] ?? [];
    expect(variants.length).toBeGreaterThan(0);
    for (const variant of variants) {
      if (variant.value == null) continue;
      expect(variant.value, variant.id).toBeGreaterThanOrEqual(0);
      expect(variant.value, variant.id).toBeLessThanOrEqual(100);
    }
  });

  // Percentiles rank against the live price pool, which the daily data refresh
  // can shift by a few tenths; check the neighbourhood instead of one digit.
  it('keeps two real effort variants near their known percentiles', () => {
    const variants = ARENA_MODELS_BY_BENCHMARK['lmarena-agent'] ?? [];
    const valueOf = (id: string) => variants.find((model) => model.id === id)?.value;
    expect(valueOf('openai/gpt-6-luna::low')).toBeGreaterThan(85);
    expect(valueOf('openai/gpt-6-luna::low')).toBeLessThan(95);
    expect(valueOf('anthropic/claude-opus-5-5::max')).toBeGreaterThan(12);
    expect(valueOf('anthropic/claude-opus-5-5::max')).toBeLessThan(28);
  });
});

describe('default arena configuration', () => {
  it('treats null and empty variants as unlabelled', () => {
    const entries = {
      'lmarena-agent': {
        'a::default': { modelId: 'a', name: 'A', variant: null },
        'b::default': { modelId: 'b', name: 'B', variant: '' },
        'c::high': { modelId: 'c', name: 'C', variant: 'High' },
      },
    };
    expect(defaultConfigModels(entries)).toEqual(new Set(['a', 'b']));
  });

  it('ignores a missing entries table', () => {
    expect(defaultConfigModels(undefined)).toEqual(new Set());
  });

  it('keeps an explicit empty variant on the default configuration', () => {
    const luna = MODELS.find((model) => model.id === 'openai/gpt-6-luna');
    expect(luna).toBeDefined();
    // A truthiness check would fall through to luna's ranked effort entry.
    expect(compareVariant({ ...luna!, variant: '' })).toBe('');
  });
});
