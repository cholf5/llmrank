import { describe, expect, it } from 'vitest';
import { MODELS, MODEL_BY_ID, scoreFor } from '../data';
import { definitionForMetric, universeForMetric, type MetricDefinition } from './config';
import { isMetricEligible } from './eligibility';
import { countLabs } from './labs';
import type { Model } from './types';

const base: Model = {
  ...MODELS[0],
  id: 'lab/model',
  lab: 'lab',
  canonical: 'lab/model',
  path: 'lab/model',
  blend: null,
  value: null,
};

function definitionWith(get: (model: Model) => number | null): MetricDefinition {
  return { get } as unknown as MetricDefinition;
}

function eligible(
  model: Model,
  metric: Parameters<typeof isMetricEligible>[1]['metric'],
  benchmarkId: string | null = null,
  definition: MetricDefinition = definitionWith(() => null),
): boolean {
  return isMetricEligible(model, { metric, benchmarkId, definition });
}

function labCountsFor(
  metric: Parameters<typeof isMetricEligible>[1]['metric'],
  agentView: 'overall' | 'code' | 'work' | 'chat' = 'overall',
): Map<string, number> {
  const definition = definitionForMetric(metric, agentView);
  const benchmarkId = definition.benchmarkId ?? null;
  return countLabs(
    universeForMetric(metric, agentView).filter((model) =>
      isMetricEligible(model, { metric, benchmarkId, definition }),
    ),
  );
}

describe('isMetricEligible', () => {
  it('requires a price on price ladders', () => {
    expect(eligible(base, 'blend')).toBe(false);
    expect(eligible({ ...base, blend: 0 }, 'blend')).toBe(true);
    expect(eligible({ ...base, blend: 1 }, 'priceIn')).toBe(true);
    expect(eligible(base, 'priceOut')).toBe(false);
  });

  it('requires a value on the value ladder', () => {
    expect(eligible(base, 'value')).toBe(false);
    expect(eligible({ ...base, value: 50 }, 'value')).toBe(true);
  });

  it('requires a score for agent views', () => {
    expect(eligible(base, 'agent', null, definitionWith(() => null))).toBe(false);
    expect(eligible(base, 'agent', null, definitionWith(() => 1435))).toBe(true);
  });

  it('requires the benchmark score for arena ladders', () => {
    const scored = [...MODEL_BY_ID.values()].find(
      (model) => scoreFor(model, 'lmarena-elo') != null,
    );
    expect(scored).toBeDefined();
    expect(eligible(scored!, 'capability', 'lmarena-elo')).toBe(true);
    expect(eligible(base, 'capability', 'lmarena-elo')).toBe(false);
  });

  it('keeps spec rows without extra requirements', () => {
    expect(eligible(base, 'score')).toBe(true);
  });
});

describe('eligible lab counts', () => {
  it('narrows the lab list on value and price ladders', () => {
    const allLabs = countLabs(MODELS).size;
    const valueLabs = labCountsFor('value');
    const priceLabs = labCountsFor('blend');
    expect(valueLabs.size).toBeLessThan(allLabs);
    expect(priceLabs.size).toBeLessThan(allLabs);
    for (const count of valueLabs.values()) expect(count).toBeGreaterThan(0);
    for (const count of priceLabs.values()) expect(count).toBeGreaterThan(0);
  });

  it('drops a lab with no eligible value rows', () => {
    const allLabs = new Set(MODELS.map((model) => model.lab));
    const valueLabs = labCountsFor('value');
    const missing = [...allLabs].find((lab) => !valueLabs.has(lab));
    expect(missing).toBeDefined();
    expect(valueLabs.has(missing!)).toBe(false);
  });
});
