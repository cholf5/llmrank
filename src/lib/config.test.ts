import { describe, expect, it } from 'vitest';
import {
  ARENA_MODELS_BY_BENCHMARK,
  BENCHMARKS,
  DATA,
  MODELS,
  arenaEntryFor,
} from '../data';
import type { Model } from './types';
import {
  AGENT_BENCHMARK_ID,
  AGENT_VIEW_METRICS,
  CAPABILITY_BENCHMARK,
  METRICS,
  METRIC_ORDER,
  releaseRatio,
  releaseWindow,
} from './config';

function scoredAgentEntry() {
  const entry = ARENA_MODELS_BY_BENCHMARK['lmarena-agent'].find(
    (model) => typeof BENCHMARKS.scores?.[model.id]?.['lmarena-agent'] === 'number',
  );
  if (!entry) throw new Error('missing a scored Agent Arena entry');
  return entry;
}

describe('home ladder', () => {
  it('opens on the LMArena Agent Arena ladder', () => {
    expect(METRIC_ORDER[0]).toBe('agent');
    expect(AGENT_BENCHMARK_ID).toBe('lmarena-agent');
    expect(METRICS.agent.benchmarkId).toBe(AGENT_BENCHMARK_ID);
  });

  it('keeps the text arena as its own ladder', () => {
    expect(CAPABILITY_BENCHMARK).toBe('lmarena-elo');
    expect(METRICS.capability.benchmarkId).toBe(CAPABILITY_BENCHMARK);
  });

  it('keeps each arena row as its own reasoning-effort entry', () => {
    const entries = BENCHMARKS.entries?.['lmarena-agent'] ?? {};
    const mapped = ARENA_MODELS_BY_BENCHMARK['lmarena-agent'];
    expect(mapped.length).toBeGreaterThan(0);
    for (const model of mapped) {
      expect(model.variant ?? null).toBe(entries[model.id]?.variant ?? null);
    }
  });

  // The Agent Arena index is refetched from the live leaderboard, so values
  // drift on every refresh. Catch a rescaled or dropped score without pinning
  // one model or a narrow current-digit window.
  const INDEX_SCALE = { min: 500, max: 4000 };

  it('keeps Agent Arena index scores on the source scale', () => {
    const scores = Object.values(BENCHMARKS.scores)
      .map((byBenchmark) => byBenchmark['lmarena-agent'])
      .filter((value): value is number => typeof value === 'number');
    expect(scores.length).toBeGreaterThan(0);
    for (const score of scores) {
      expect(score).toBeGreaterThan(INDEX_SCALE.min);
      expect(score).toBeLessThan(INDEX_SCALE.max);
    }
  });

  it('exposes coding, work and chat domain views from the breakdown', () => {
    const entry = scoredAgentEntry();
    // Overall is the ladder score itself, never a second average over domains.
    expect(AGENT_VIEW_METRICS.overall.get(entry)).toBe(
      BENCHMARKS.scores[entry.id]['lmarena-agent'],
    );
    const breakdown = BENCHMARKS.breakdowns?.['lmarena-agent']?.[entry.id];
    for (const view of ['code', 'work', 'chat'] as const) {
      const expected = breakdown?.[view] ?? null;
      expect(AGENT_VIEW_METRICS[view].get(entry), view).toBe(expected);
      if (expected != null) {
        expect(expected, view).toBeGreaterThan(0);
        expect(expected, view).toBeLessThan(INDEX_SCALE.max);
      }
    }
  });

  it('finds agent entry metadata for a canonical model', () => {
    const model = MODELS.find(
      (candidate) => arenaEntryFor(candidate, 'lmarena-agent')?.modelId === candidate.id,
    );
    expect(model).toBeDefined();
    const entry = arenaEntryFor(model!, 'lmarena-agent');
    expect(entry?.modelId).toBe(model!.id);
    if (entry?.cost != null) expect(typeof entry.cost).toBe('number');
  });

  it('hides entries that have no score in a domain view', () => {
    const entry = { ...MODELS[0], id: 'test/no-agent-entry' };
    expect(AGENT_VIEW_METRICS.code.get(entry)).toBeNull();
  });

  it('returns no score for a model outside the benchmark', () => {
    expect(METRICS.capability.get({ id: 'no/such-model' } as never)).toBeNull();
  });
});

describe('price ladders', () => {
  it('ranks the highest price first', () => {
    expect(METRICS.blend.dir).toBe(-1);
    expect(METRICS.priceIn.dir).toBe(-1);
    expect(METRICS.priceOut.dir).toBe(-1);
  });

  it('draws a longer bar for a more expensive model', () => {
    const base = MODELS[0];
    expect(METRICS.priceIn.bar({ ...base, costIn: 30 })).toBeGreaterThan(
      METRICS.priceIn.bar({ ...base, costIn: 0.1 }),
    );
    expect(METRICS.priceOut.bar({ ...base, costOut: 180 })).toBeGreaterThan(
      METRICS.priceOut.bar({ ...base, costOut: 0.1 }),
    );
    expect(METRICS.priceIn.bar({ ...base, costIn: 0 })).toBe(0);
  });

  it('records a first-party source exactly when a price exists', () => {
    for (const model of MODELS) {
      if (model.blend == null) {
        expect(model.repProvider, model.id).toBeNull();
        continue;
      }
      expect(model.repProvider, model.id).not.toBeNull();
      if (model.blend > 0) {
        expect(model.costIn != null || model.costOut != null, model.id).toBe(true);
      }
    }
    expect(MODELS.filter((model) => model.blend != null && model.blend > 0).length).toBeGreaterThan(20);
    expect(MODELS.filter((model) => model.blend == null).length).toBeGreaterThan(0);
  });

  it('keeps official free tiers at zero with a source', () => {
    const free = MODELS.filter((model) => model.blend === 0);
    expect(free.length).toBeGreaterThan(0);
    for (const model of free) {
      expect(model.repProvider, model.id).not.toBeNull();
    }
  });
});

describe('value ladder', () => {
  it('ranks only models with both an arena score and a first-party price', () => {
    for (const model of MODELS) {
      const arena = BENCHMARKS.scores?.[model.id]?.['lmarena-agent'];
      const qualifies =
        typeof arena === 'number' && model.blend != null && model.blend > 0;
      if (qualifies) {
        expect(typeof model.value, model.id).toBe('number');
      } else {
        expect(model.value, model.id).toBeNull();
      }
    }
  });

  it('draws no bar and no tier for an unranked model', () => {
    const free = MODELS.find((model) => model.value == null);
    expect(free).toBeDefined();
    expect(METRICS.value.bar(free!)).toBe(0);
    expect(METRICS.value.format(null, free!, 'en')).toBe('—');
  });
});

const DAY_MS = 24 * 60 * 60 * 1000;

function releaseModel(release: string): Model {
  return { ...MODELS[0], release };
}

describe('release window', () => {
  it('is one day wide for an empty snapshot', () => {
    const window = releaseWindow([]);
    expect(window.end - window.start).toBe(DAY_MS);
  });

  it('starts at an old release and leaves its bar empty', () => {
    const window = releaseWindow([releaseModel('2023-03-01')]);
    expect(window.start).toBe(Date.parse('2023-03-01T00:00:00'));
    expect(window.end).toBe(window.start + DAY_MS);
    expect(METRICS.release.bar(releaseModel('2023-03-01'))).toBe(0);
  });

  it('ends at a release newer than the base date', () => {
    const window = releaseWindow([releaseModel('2027-01-01')]);
    expect(window.end).toBe(Date.parse('2027-01-01T00:00:00'));
    expect(METRICS.release.bar(releaseModel('2027-01-01'))).toBe(1);
  });

  it('keeps the end after the start for two equal dates', () => {
    const window = releaseWindow([
      releaseModel('2023-03-01'),
      releaseModel('2023-03-01'),
    ]);
    expect(window.end).toBe(window.start + DAY_MS);
  });

  it('treats an impossible release date as missing', () => {
    const model = releaseModel('2026-13');
    expect(METRICS.release.get(model)).toBeNull();
    expect(METRICS.release.bar(model)).toBe(0);
  });

  it('positions releases inside an injected window', () => {
    const window = {
      start: Date.parse('2024-06-01T00:00:00'),
      end: Date.parse('2026-06-01T00:00:00'),
    };
    expect(releaseRatio('2023-01-01', window)).toBe(0);
    expect(releaseRatio('2027-01-01', window)).toBe(1);
    expect(releaseRatio('2025-06-01', window)).toBeCloseTo(0.5, 5);
    expect(releaseRatio('2026-13', window)).toBe(0);
    expect(releaseRatio(null, window)).toBe(0);
  });

  it('returns zero for a degenerate or non-finite window', () => {
    const release = '2025-01-01';
    expect(releaseRatio(release, { start: 100, end: 100 })).toBe(0);
    expect(releaseRatio(release, { start: 200, end: 100 })).toBe(0);
    expect(releaseRatio(release, { start: Number.NaN, end: 100 })).toBe(0);
    expect(releaseRatio(release, { start: 100, end: Number.NaN })).toBe(0);
    expect(
      releaseRatio(release, { start: Number.NEGATIVE_INFINITY, end: 100 }),
    ).toBe(0);
    expect(
      releaseRatio(release, { start: 100, end: Number.POSITIVE_INFINITY }),
    ).toBe(0);
  });

  it('formats release labels through the shared date helper', () => {
    expect(METRICS.release.format(null, releaseModel('2026-13'), 'en')).toBe('—');
    expect(METRICS.release.format(null, releaseModel('2026-09'), 'en')).toBe('2026.09');
    expect(METRICS.release.format(null, releaseModel('2025'), 'en')).toBe('2025');
  });

  it('anchors the release bar to the real snapshot window', () => {
    const window = releaseWindow(DATA.models);
    const dated = DATA.models.filter((model) => METRICS.release.get(model) != null);
    expect(dated.length).toBeGreaterThan(0);
    const newest = dated.reduce((best, model) =>
      METRICS.release.get(model)! > METRICS.release.get(best)! ? model : best,
    );
    const oldest = dated.reduce((best, model) =>
      METRICS.release.get(model)! < METRICS.release.get(best)! ? model : best,
    );
    const middle = dated[Math.floor(dated.length / 2)];
    expect(METRICS.release.bar(newest)).toBe(1);
    if (METRICS.release.get(oldest)! < Date.parse('2024-06-01T00:00:00')) {
      expect(METRICS.release.bar(oldest)).toBe(0);
    }
    // Compare against the live window so a hard-coded start or end is red.
    for (const model of [newest, middle, oldest]) {
      expect(METRICS.release.bar(model)).toBe(releaseRatio(model.release, window));
    }
  });
});
