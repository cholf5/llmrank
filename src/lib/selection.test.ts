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

const defaultVariant: Model = {
  ...base,
  id: 'lab/model::default',
  name: 'Model (default)',
};

const byId = (id: string) =>
  ({
    [base.id]: base,
    [max.id]: max,
    [high.id]: high,
    [defaultVariant.id]: defaultVariant,
    [other.id]: other,
  })[id];

function findDataEntry(kind: 'default' | 'effort') {
  for (const benchmarkId of ['lmarena-agent', 'lmarena-elo']) {
    for (const [entryId, entry] of Object.entries(
      BENCHMARKS.entries?.[benchmarkId] ?? {},
    )) {
      const isDefault = entry.variant == null || entry.variant === '';
      if ((kind === 'default') !== isDefault) continue;
      const canonical = MODEL_BY_ID.get(entry.modelId);
      const entryModel = MODEL_BY_ID.get(entryId);
      if (!canonical || !entryModel) continue;
      if (kind === 'effort' && compareKey(canonical) !== compareKey(entryModel)) {
        continue;
      }
      return { canonical, entryModel };
    }
  }
  return null;
}

describe('compare selection', () => {
  it('keys a row by model and reasoning effort', () => {
    expect(compareKey(base)).toBe('lab/model|');
    expect(compareKey(max)).toBe('lab/model|Max');
    expect(compareKey(high)).toBe('lab/model|High');
    expect(compareKey(other)).toBe('lab/other|');
  });

  it('folds a canonical row into an effort it matches', () => {
    const pair = findDataEntry('effort');
    if (!pair) return; // this snapshot only carries default configurations
    expect(compareKey(pair.canonical)).toBe(compareKey(pair.entryModel));
  });

  it('joins a canonical row to its shared default configuration', () => {
    const pair = findDataEntry('default');
    expect(pair).not.toBeNull();
    expect(compareKey(pair!.canonical)).toBe(compareKey(pair!.entryModel));
  });

  it('keeps the default and high configurations in separate slots', () => {
    const textDefault = { ...max, id: 'lab/model::default', variant: '' };
    const textHigh = { ...high, id: 'lab/model::high', variant: 'High' };
    expect(compareKey(textDefault)).not.toBe(compareKey(textHigh));
    expect(compareKey(textDefault)).toBe(compareKey(base));
    expect(compareKey(textHigh)).toBe('lab/model|High');
  });

  it('gives every mapped default entry the same slot as its canonical model', () => {
    let checked = 0;
    for (const benchmarkId of ['lmarena-agent', 'lmarena-elo']) {
      for (const [entryId, entry] of Object.entries(
        BENCHMARKS.entries?.[benchmarkId] ?? {},
      )) {
        if (entry.variant != null && entry.variant !== '') continue;
        const canonical = MODEL_BY_ID.get(entry.modelId);
        const entryModel = MODEL_BY_ID.get(entryId);
        if (!canonical || !entryModel) continue;
        checked += 1;
        expect(compareKey(canonical), `${entry.modelId}/${entryId}`).toBe(
          compareKey(entryModel),
        );
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('puts an empty-string variant in the default slot', () => {
    const blank = {
      ...high,
      id: 'lab/model::blank',
      variant: '',
    };
    expect(compareKey(blank)).toBe('lab/model|');
    expect(compareKey(blank)).not.toBe(compareKey(high));
  });

  it('keeps one row per model and effort when loading a selection', () => {
    expect(dedupeSelection([max.id, high.id, max.id, other.id], byId)).toEqual([
      max.id,
      high.id,
      other.id,
    ]);
    expect(dedupeSelection([base.id, defaultVariant.id], byId)).toEqual([base.id]);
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
    expect(toggleSelection([base.id], defaultVariant.id, byId)).toEqual({
      ids: [],
      status: 'removed',
    });
    expect(toggleSelection([base.id, defaultVariant.id], base.id, byId)).toEqual({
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
    expect(removeSelection([base.id, other.id], defaultVariant.id, byId)).toEqual([other.id]);
  });

  it('keeps a reference on the surviving id of the same slot', () => {
    expect(selectionRef([base.id, other.id], defaultVariant.id, byId)).toBe(base.id);
    expect(selectionRef([other.id], null, byId)).toBe(other.id);
    expect(selectionRef([max.id, other.id], 'missing', byId)).toBe(max.id);
  });
});
