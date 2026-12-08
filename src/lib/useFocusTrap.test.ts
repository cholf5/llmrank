import { describe, expect, it } from 'vitest';
import { nextFocusIndex } from './useFocusTrap';

describe('nextFocusIndex', () => {
  it('moves forward and wraps at the end', () => {
    expect(nextFocusIndex(0, 3)).toBe(1);
    expect(nextFocusIndex(2, 3)).toBe(0);
  });

  it('moves backward and wraps at the start', () => {
    expect(nextFocusIndex(1, 3, true)).toBe(0);
    expect(nextFocusIndex(0, 3, true)).toBe(2);
  });

  it('restarts from an end when the current element is outside the list', () => {
    expect(nextFocusIndex(-1, 3)).toBe(0);
    expect(nextFocusIndex(3, 3)).toBe(0);
    expect(nextFocusIndex(-1, 3, true)).toBe(2);
  });

  it('returns -1 for an empty list', () => {
    expect(nextFocusIndex(0, 0)).toBe(-1);
  });
});
