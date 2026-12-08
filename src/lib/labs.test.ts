import { describe, expect, it } from 'vitest';
import { ARENA_MODELS_BY_BENCHMARK, MODELS } from '../data';
import { countLabs } from './labs';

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
