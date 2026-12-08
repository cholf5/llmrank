import { describe, expect, it } from 'vitest';
import { BENCHMARKS, MODEL_BY_ID } from '../data';
import type { Model } from './types';
import {
  compareKey,
  dedupeSelection,
  removeSelection,
  selectionRef,
  toggleSelection,
} from './selection';

const base: Model = {
  id: 'lab/model',
  name: 'Model',
  lab: 'lab',
  family: null,
  desc: '',
  ctx: 1000,
  out: 100,
  costIn: 1,
  costOut: 2,
  costCache: null,
  blend: 1.25,
  reasoning: true,
  tool: true,
  structured: false,
  vision: false,
  open: false,
  knowledge: null,
  release: null,
  updated: null,
  status: null,
  modalities: ['text'],
  outModalities: ['text'],
  reasoningOptions: [],
  temperature: null,
  providers: 1,
  score: 50,
  parts: { ctx: 0, out: 0, recency: 0, caps: 0, knowledge: 0, ecosystem: 0 },
  value: null,
  valueX: null,
  canonical: 'lab/model',
  path: 'lab/model',
  repProvider: 'provider',
  repProviderName: 'Provider',
};

const max: Model = {
  ...base,
  id: 'lab/model::max',
  name: 'Model (Max)',
  variant: 'Max',
};

const high: Model = {
  ...base,
  id: 'lab/model::high',
  name: 'Model (High)',
  variant: 'High',
};

const other: Model = {
  ...base,
  id: 'lab/other',
  name: 'Other',
  canonical: 'lab/other',
  path: 'lab/other',
};

const byId = (id: string) =>
  ({ [base.id]: base, [max.id]: max, [high.id]: high, [other.id]: other })[id];

// Data-backed pair: the canonical row stands for the Max configuration.
const canonicalFable = MODEL_BY_ID.get('anthropic/claude-fable-5-2')!;
const maxFable = MODEL_BY_ID.get('anthropic/claude-fable-5-2::max')!;
const realById = (id: string) => MODEL_BY_ID.get(id);

describe('compare selection', () => {
  it('keys a row by model and reasoning effort', () => {
    expect(compareKey(base)).toBe('lab/model|');
    expect(compareKey(max)).toBe('lab/model|Max');
    expect(compareKey(high)).toBe('lab/model|High');
    expect(compareKey(other)).toBe('lab/other|');
  });

  it('folds a canonical row into the effort its score matches', () => {
    expect(compareKey(canonicalFable)).toBe(compareKey(maxFable));
  });

  it('joins a canonical row to the shared default configuration', () => {
    const canonical = MODEL_BY_ID.get('openai/gpt-5.4')!;
    const textDefault = MODEL_BY_ID.get('openai/gpt-5.4::default')!;
    expect(compareKey(canonical)).toBe('openai/gpt-5.4|');
    expect(compareKey(canonical)).toBe(compareKey(textDefault));
  });

  it('keeps the default and high configurations in separate slots', () => {
    const textDefault = MODEL_BY_ID.get('openai/gpt-5.4::default')!;
    const textHigh = MODEL_BY_ID.get('openai/gpt-5.4::high')!;
    const agentHigh = MODEL_BY_ID.get('openai/gpt-5.4::high')!;
    expect(compareKey(textDefault)).not.toBe(compareKey(textHigh));
    expect(compareKey(textHigh)).toBe('openai/gpt-5.4|High');
    expect(compareKey(textHigh)).toBe(compareKey(agentHigh));
  });

  it('gives every default entry the same slot as its canonical model', () => {
    const pairs: Array<[string, string]> = [];
    for (const benchmarkId of ['lmarena-agent', 'lmarena-elo']) {
      for (const [entryId, entry] of Object.entries(
        BENCHMARKS.entries?.[benchmarkId] ?? {},
      )) {
        if (entry.variant == null || entry.variant === '') {
          pairs.push([entry.modelId, entryId]);
        }
      }
    }
    expect(pairs.length).toBeGreaterThan(0);
    for (const [modelId, entryId] of pairs) {
      const canonical = MODEL_BY_ID.get(modelId);
      const entry = MODEL_BY_ID.get(entryId);
      expect(canonical, modelId).toBeDefined();
      expect(entry, entryId).toBeDefined();
      expect(compareKey(canonical!), modelId).toBe(compareKey(entry!));
    }
  });

  it('puts an empty-string variant in the default slot', () => {
    const high = MODEL_BY_ID.get('deepseek/deepseek-v4-pro-0813::high')!;
    const blank = {
      ...high,
      id: 'deepseek/deepseek-v4-pro-0813::blank',
      variant: '',
    };
    expect(compareKey(blank)).toBe('deepseek/deepseek-v4-pro-0813|');
    expect(compareKey(blank)).not.toBe(compareKey(high));
  });

  it('keeps one row per model and effort when loading a selection', () => {
    expect(dedupeSelection([max.id, high.id, max.id, other.id], byId)).toEqual([
      max.id,
      high.id,
      other.id,
    ]);
    expect(dedupeSelection([canonicalFable.id, maxFable.id], realById)).toEqual([
      canonicalFable.id,
    ]);
    expect(dedupeSelection(['missing', base.id], byId)).toEqual([base.id]);
    expect(dedupeSelection([max.id, high.id, base.id], byId, 2)).toEqual([max.id, high.id]);
  });

  it('adds one row per model and effort', () => {
    expect(toggleSelection([], max.id, byId)).toEqual({ ids: [max.id], status: 'added' });

    const twoEfforts = toggleSelection([max.id], high.id, byId);
    expect(twoEfforts).toEqual({ ids: [max.id, high.id], status: 'added' });

    expect(toggleSelection(twoEfforts.ids, max.id, byId)).toEqual({
      ids: [high.id],
      status: 'removed',
    });
  });

  it('removes the canonical row together with its effort row', () => {
    expect(toggleSelection([canonicalFable.id], maxFable.id, realById)).toEqual({
      ids: [],
      status: 'removed',
    });
    expect(toggleSelection([canonicalFable.id, maxFable.id], canonicalFable.id, realById)).toEqual({
      ids: [],
      status: 'removed',
    });
  });

  it('stops at the comparison limit', () => {
    expect(toggleSelection([max.id, high.id], base.id, byId, 2)).toEqual({
      ids: [max.id, high.id],
      status: 'full',
    });
  });

  it('ignores unknown ids', () => {
    expect(toggleSelection([base.id], 'missing', byId)).toEqual({
      ids: [base.id],
      status: 'unknown',
    });
  });

  it('removes a row by any id in its model and effort slot', () => {
    expect(removeSelection([max.id, other.id], max.id, byId)).toEqual([other.id]);
    expect(removeSelection([canonicalFable.id, other.id], maxFable.id, realById)).toEqual([
      other.id,
    ]);
  });

  it('keeps a reference on the surviving id of the same slot', () => {
    expect(selectionRef([canonicalFable.id, other.id], maxFable.id, realById)).toBe(
      canonicalFable.id,
    );
    expect(selectionRef([other.id], null, byId)).toBe(other.id);
    expect(selectionRef([max.id, other.id], 'missing', byId)).toBe(max.id);
  });
});
