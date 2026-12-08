import { describe, expect, it } from 'vitest';
import {
  AGENT_BENCHMARK,
  ARENA_MODELS_BY_BENCHMARK,
  BENCHMARKS,
  MODELS,
  VALUE_POOL_SIZE,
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
    expect(pool.ranks.get('b')!.valueX).toBe(0.5);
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
});
