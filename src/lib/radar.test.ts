import { describe, expect, it } from 'vitest';
import {
  AGENT_BENCHMARK,
  ARENA_MODELS_BY_BENCHMARK,
  BENCHMARKS,
  MODELS,
  scoreFor,
} from '../data';
import {
  RADAR_AXES,
  ordinalRankOf,
  percentileOf,
  radarReading,
  type RadarAxisKey,
} from './radar';

const axis = (key: RadarAxisKey) => {
  const found = RADAR_AXES.find((item) => item.key === key);
  if (!found) throw new Error(`missing radar axis ${key}`);
  return found;
};

describe('radar ranks', () => {
  it('shares the midpoint on ties like the value ladder', () => {
    const values = [100, 200, 200, 300];
    expect(percentileOf(100, values)).toBe(12.5);
    expect(percentileOf(200, values)).toBe(50);
    expect(percentileOf(300, values)).toBe(87.5);
    expect(percentileOf(50, values)).toBe(0);
    expect(percentileOf(400, values)).toBe(100);
  });

  it('gives tied models the same competition rank', () => {
    expect(ordinalRankOf(300, [100, 200, 300])).toBe(1);
    expect(ordinalRankOf(200, [100, 200, 200, 300])).toBe(2);
    expect(ordinalRankOf(100, [100, 200, 300])).toBe(3);
  });
});

describe('radar data', () => {
  it('fills every board with a non-trivial pool', () => {
    for (const item of RADAR_AXES) {
      expect(item.pool.length, item.key).toBeGreaterThan(20);
    }
  });

  it('ranks a model on a board it actually appears on', () => {
    const model = MODELS.find((item) => {
      const agent = scoreFor(item, AGENT_BENCHMARK);
      return agent != null && item.blend != null && item.blend > 0;
    });
    expect(model).toBeDefined();
    for (const item of RADAR_AXES) {
      const reading = radarReading(model!, item);
      expect(reading.pct, item.key).not.toBeNull();
      expect(reading.pct!, item.key).toBeGreaterThanOrEqual(0);
      expect(reading.pct!, item.key).toBeLessThanOrEqual(100);
      expect(reading.rank!, item.key).toBeGreaterThanOrEqual(1);
      expect(reading.rank!, item.key).toBeLessThanOrEqual(reading.total);
    }
  });

  it('puts a cheaper price further out and at a lower rank number', () => {
    const priced = MODELS.filter((model) => model.blend != null);
    const cheap = priced.reduce((best, model) => (model.blend! < best.blend! ? model : best));
    const pricey = priced.reduce((worst, model) => (model.blend! > worst.blend! ? model : worst));
    const price = axis('price');
    const cheapReading = radarReading(cheap, price);
    const priceyReading = radarReading(pricey, price);
    expect(cheapReading.pct!).toBeGreaterThan(priceyReading.pct!);
    expect(cheapReading.rank!).toBeLessThan(priceyReading.rank!);
    expect(cheapReading.rank).toBe(1);
  });

  it('leaves a board empty instead of ranking a model that has no score', () => {
    const model = MODELS.find((item) => scoreFor(item, 'lmarena-elo') == null);
    expect(model).toBeDefined();
    const reading = radarReading(model!, axis('text'));
    expect(reading.pct).toBeNull();
    expect(reading.rank).toBeNull();
    expect(reading.total).toBeGreaterThan(20);
  });

  it('treats a zero blend as free rather than missing', () => {
    const free = MODELS.find((model) => model.blend === 0);
    expect(free).toBeDefined();
    const price = radarReading(free!, axis('price'));
    expect(price.pct).not.toBeNull();
    expect(price.rank).toBe(1);
    // Free cannot be divided into value per dollar, so that axis stays empty.
    expect(radarReading(free!, axis('value')).rank).toBeNull();
  });

  it('uses an effort variant own score, not its base model score', () => {
    const variant = (ARENA_MODELS_BY_BENCHMARK[AGENT_BENCHMARK] ?? []).find(
      (item) => BENCHMARKS.scores?.[item.id]?.[AGENT_BENCHMARK] != null,
    );
    expect(variant).toBeDefined();
    const agent = axis('agent');
    const own = BENCHMARKS.scores[variant!.id][AGENT_BENCHMARK];
    const reading = radarReading(variant!, agent);
    expect(reading.pct).toBe(percentileOf(own, agent.pool));
    expect(reading.rank).toBe(ordinalRankOf(own, agent.pool));
  });
});
