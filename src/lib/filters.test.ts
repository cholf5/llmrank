import { describe, expect, it } from 'vitest';
import { MODELS, scoreFor } from '../data';
import { matchesFilters, type FilterInput } from './filters';
import type { Model } from './types';

const base: Model = {
  ...MODELS[0],
  id: 'lab/model',
  name: 'Model',
  lab: 'lab',
  family: null,
  canonical: 'lab/model',
  path: 'lab/model',
  blend: null,
  reasoning: false,
  tool: false,
  structured: false,
  vision: false,
  open: false,
};

function model(overrides: Partial<Model> = {}): Model {
  return { ...base, ...overrides };
}

function filters(overrides: Partial<FilterInput> = {}): FilterInput {
  return {
    metric: 'score',
    benchmarkId: null,
    lab: 'all',
    price: 'all',
    caps: new Set(),
    query: '',
    measuredOnly: false,
    ...overrides,
  };
}

describe('capability filters', () => {
  const caps = ['reasoning', 'tool', 'structured', 'vision', 'open'] as const;
  const enabled: Record<(typeof caps)[number], Partial<Model>> = {
    reasoning: { reasoning: true },
    tool: { tool: true },
    structured: { structured: true },
    vision: { vision: true },
    open: { open: true },
  };

  it('rejects a model that lacks the selected capability', () => {
    for (const cap of caps) {
      expect(matchesFilters(model(), filters({ caps: new Set([cap]) })), cap).toBe(false);
    }
  });

  it('accepts a model that has the selected capability', () => {
    for (const cap of caps) {
      expect(
        matchesFilters(model(enabled[cap]), filters({ caps: new Set([cap]) })),
        cap,
      ).toBe(true);
    }
  });

  it('keeps only structured rows when the structured filter is on', () => {
    const rows = [model({ id: 'on', structured: true }), model({ id: 'off', structured: false })];
    const kept = rows.filter((row) =>
      matchesFilters(row, filters({ caps: new Set(['structured']) })),
    );
    expect(kept.map((row) => row.id)).toEqual(['on']);
  });
});

describe('lab filter', () => {
  it('matches the lab exactly and ignores "all"', () => {
    expect(matchesFilters(model({ lab: 'openai' }), filters())).toBe(true);
    expect(matchesFilters(model({ lab: 'openai' }), filters({ lab: 'openai' }))).toBe(true);
    expect(matchesFilters(model({ lab: 'openai' }), filters({ lab: 'google' }))).toBe(false);
  });
});

describe('price bands', () => {
  const cases: Array<[number | null, string, boolean]> = [
    [null, 'all', true],
    [null, 'free', false],
    [0, 'free', true],
    [0.01, 'free', false],
    [0, 'low', false],
    [0.5, 'low', true],
    [0.6, 'low', false],
    [0.5, 'mid', false],
    [0.6, 'mid', true],
    [5, 'mid', true],
    [5, 'high', false],
    [5.01, 'high', true],
    [5.5, 'mid', false],
    [20, 'high', true],
    [20.01, 'high', false],
    [20.01, 'ultra', true],
    [20, 'ultra', false],
  ];

  it('maps blended prices onto the bands', () => {
    for (const [blend, band, expected] of cases) {
      expect(matchesFilters(model({ blend }), filters({ price: band })), `${blend}/${band}`).toBe(
        expected,
      );
    }
  });

  it('excludes unpriced models from every price band', () => {
    for (const band of ['free', 'low', 'mid', 'high', 'ultra']) {
      expect(matchesFilters(model({ blend: null }), filters({ price: band })), band).toBe(false);
    }
  });
});

describe('query filter', () => {
  it('matches case-insensitively across name, id and family', () => {
    const row = model({ name: 'Claude Fable 5.2', id: 'anthropic/claude-fable-5-2', family: 'Fable' });
    expect(matchesFilters(row, filters({ query: 'fable' }))).toBe(true);
    expect(matchesFilters(row, filters({ query: 'FABLE' }))).toBe(true);
    expect(matchesFilters(row, filters({ query: '  fable  ' }))).toBe(true);
    expect(matchesFilters(row, filters({ query: 'claude' }))).toBe(true);
    expect(matchesFilters(row, filters({ query: 'gemini' }))).toBe(false);
  });
});

describe('benchmark and measured filters', () => {
  function scoredModel() {
    const scored = MODELS.find((entry) => scoreFor(entry, 'lmarena-agent') != null);
    expect(scored).toBeDefined();
    return scored!;
  }

  it('keeps only models with the active benchmark score', () => {
    expect(
      matchesFilters(scoredModel(), filters({ benchmarkId: 'lmarena-agent' })),
    ).toBe(true);
    expect(
      matchesFilters(model(), filters({ benchmarkId: 'lmarena-agent' })),
    ).toBe(false);
  });

  it('keeps only models with measured coverage when measuredOnly is on', () => {
    expect(matchesFilters(scoredModel(), filters({ measuredOnly: true }))).toBe(true);
    expect(matchesFilters(model(), filters({ measuredOnly: true }))).toBe(false);
  });
});
