import { describe, expect, it } from 'vitest';
import { ARENA_MODELS_BY_BENCHMARK, BENCHMARKS, MODELS, arenaEntryFor } from '../data';
import {
  AGENT_BENCHMARK_ID,
  AGENT_VIEW_METRICS,
  CAPABILITY_BENCHMARK,
  METRICS,
  METRIC_ORDER,
} from './config';

function agentEntry(entryId: string) {
  const entry = ARENA_MODELS_BY_BENCHMARK['lmarena-agent'].find(
    (model) => model.id === entryId,
  );
  if (!entry) throw new Error(`missing agent entry ${entryId}`);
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

  it('keeps one row per reasoning effort', () => {
    const entries = BENCHMARKS.entries?.['lmarena-agent'] ?? {};
    expect(Object.keys(entries).length).toBeGreaterThan(50);
    expect(ARENA_MODELS_BY_BENCHMARK['lmarena-agent'].length).toBe(
      Object.keys(entries).length,
    );
    expect(entries['anthropic/claude-opus-5-5::max']).toBeDefined();
    expect(entries['anthropic/claude-opus-5-5::high']).toBeDefined();
  });

  it('matches the official Agent Arena index for the top row', () => {
    const entry = 'anthropic/claude-fable-5-2::max';
    expect(Math.round(BENCHMARKS.scores[entry]['lmarena-agent'])).toBe(1435);
  });

  it('exposes coding, work and chat domain views', () => {
    const entry = agentEntry('anthropic/claude-fable-5-2::max');
    expect(AGENT_VIEW_METRICS.overall.get(entry)).toBe(1434.8);
    expect(AGENT_VIEW_METRICS.code.get(entry)).toBe(1483.2);
    expect(AGENT_VIEW_METRICS.work.get(entry)).toBe(1430.8);
    expect(AGENT_VIEW_METRICS.chat.get(entry)).toBe(1364.7);
  });

  it('finds agent entry metadata for a canonical model', () => {
    const luna = MODELS.find((model) => model.id === 'openai/gpt-6-luna');
    expect(luna).toBeDefined();
    const entry = arenaEntryFor(luna!, 'lmarena-agent');
    expect(entry?.modelId).toBe('openai/gpt-6-luna');
    expect(typeof entry?.cost).toBe('number');
  });

  it('hides entries that have no score in a domain view', () => {
    const entry = agentEntry('anthropic/claude-fable-5-2::max');
    expect(AGENT_VIEW_METRICS.code.get({ ...entry, id: 'missing' })).toBeNull();
  });

  it('returns no score for a model outside the benchmark', () => {
    expect(METRICS.capability.get({ id: 'no/such-model' } as never)).toBeNull();
  });
});

describe('model universe', () => {
  it('only scores models listed in the models.dev snapshot', () => {
    const ids = new Set(MODELS.map((model) => model.id));
    const entryIds = new Set(
      Object.values(BENCHMARKS.entries ?? {}).flatMap((entries) => Object.keys(entries)),
    );
    for (const [modelId, scores] of Object.entries(BENCHMARKS.scores)) {
      if (!Object.values(scores).some((value) => typeof value === 'number')) continue;
      expect(
        ids.has(modelId) || entryIds.has(modelId),
        `score for ${modelId} has no models.dev row`,
      ).toBe(true);
    }
  });

  it('maps every arena entry to a canonical model', () => {
    const ids = new Set(MODELS.map((model) => model.id));
    for (const entries of Object.values(BENCHMARKS.entries ?? {})) {
      for (const [entryId, entry] of Object.entries(entries)) {
        expect(ids.has(entry.modelId), `${entryId} has no models.dev row`).toBe(true);
      }
    }
  });
});
