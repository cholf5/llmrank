import { describe, expect, it } from 'vitest';
import { ARENA_MODELS_BY_BENCHMARK, LABS, MODELS } from '../data';
import { CHIP_LIMIT, CORE_LABS, countLabs, rankLabs } from './labs';

describe('countLabs', () => {
  it('counts rows per lab', () => {
    const models = [
      { ...MODELS[0], lab: 'a' },
      { ...MODELS[0], id: 'lab/second', lab: 'a' },
      { ...MODELS[0], id: 'lab/third', lab: 'b' },
    ];
    const counts = countLabs(models);
    expect(counts.get('a')).toBe(2);
    expect(counts.get('b')).toBe(1);
    expect(counts.size).toBe(2);
  });

  it('counts only the labs that have rows in the agent ladder', () => {
    const universe = ARENA_MODELS_BY_BENCHMARK['lmarena-agent'];
    const counts = countLabs(universe);
    expect(counts.get('cohere') ?? 0).toBe(0);
    expect([...counts.values()].reduce((total, count) => total + count, 0)).toBe(
      universe.length,
    );
  });
});

describe('rankLabs', () => {
  it('leads with core labs in editorial order regardless of row counts', () => {
    const counts = new Map<string, number>(
      CORE_LABS.map((id, index) => [id, index + 1]),
    );
    counts.set('meta', 99);
    const { visible, all } = rankLabs(counts);
    expect(visible.slice(0, CORE_LABS.length).map(([id]) => id)).toEqual([...CORE_LABS]);
    expect(all[0][0]).toBe('openai');
  });

  it('hides core labs that have no rows on this ladder', () => {
    const counts = new Map([
      ['openai', 1],
      ['deepseek', 0],
      ['meta', 2],
    ]);
    const { all } = rankLabs(counts);
    expect(all.map(([id]) => id)).toEqual(['openai', 'meta']);
  });

  it('fills the remaining slots by row count and caps the visible chips', () => {
    const counts = new Map<string, number>();
    for (const id of CORE_LABS) counts.set(id, 1);
    counts.set('meta', 8);
    counts.set('mistral', 4);
    counts.set('cohere', 2);
    const { visible, all } = rankLabs(counts);
    expect(visible).toHaveLength(CHIP_LIMIT);
    expect(visible.slice(CORE_LABS.length).map(([id]) => id)).toEqual(['meta', 'mistral']);
    expect(all).toHaveLength(CORE_LABS.length + 3);
    expect(all.length - visible.length).toBe(1);
  });

  it('breaks row-count ties by lab id instead of localized display names', () => {
    const counts = new Map([
      ['openai', 1],
      ['alibaba', 1],
      ['tencent', 1],
      ['mistral', 1],
    ]);
    const { all } = rankLabs(counts);
    expect(all.map(([id]) => id)).toEqual(['openai', 'alibaba', 'mistral', 'tencent']);
  });

  it('lists every core lab in the data registry', () => {
    for (const id of CORE_LABS) expect(LABS[id]).toBeDefined();
  });
});
