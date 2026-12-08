import { describe, expect, it } from 'vitest';
import { resultCount } from './result-count';

describe('resultCount', () => {
  it('counts shown rows against rankable rows', () => {
    expect(resultCount([1, 2], [1, 2, 3, 4])).toEqual({ shown: 2, total: 4 });
  });

  it('shows the full rankable count when nothing is filtered out', () => {
    expect(resultCount([1, 2, 3], [1, 2, 3])).toEqual({ shown: 3, total: 3 });
  });
});
