import { describe, expect, it } from 'vitest';
import { BENCHMARKS, MODELS } from '../data';
import { CAPABILITY_BENCHMARK, METRICS, METRIC_ORDER } from './config';

describe('capability ladder', () => {
  it('opens on the LMArena capability ladder', () => {
    expect(METRIC_ORDER[0]).toBe('capability');
    expect(CAPABILITY_BENCHMARK).toBe('lmarena-elo');
    expect(METRICS.capability.benchmarkId).toBe(CAPABILITY_BENCHMARK);
  });

  it('returns no score for a model outside the benchmark', () => {
    expect(METRICS.capability.get({ id: 'no/such-model' } as never)).toBeNull();
  });
});

describe('model universe', () => {
  it('only scores models listed in the models.dev snapshot', () => {
    const ids = new Set(MODELS.map((model) => model.id));
    for (const [modelId, scores] of Object.entries(BENCHMARKS.scores)) {
      if (!Object.values(scores).some((value) => typeof value === 'number')) continue;
      expect(ids.has(modelId), `score for ${modelId} has no models.dev row`).toBe(true);
    }
  });
});
