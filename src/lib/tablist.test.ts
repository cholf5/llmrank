import { describe, expect, it } from 'vitest';
import { nextTabIndex } from './tablist';

describe('nextTabIndex', () => {
  it('moves left and right with wraparound', () => {
    expect(nextTabIndex(0, 'ArrowRight', 3)).toBe(1);
    expect(nextTabIndex(2, 'ArrowRight', 3)).toBe(0);
    expect(nextTabIndex(0, 'ArrowLeft', 3)).toBe(2);
    expect(nextTabIndex(1, 'ArrowLeft', 3)).toBe(0);
  });

  it('jumps to the first and last tab', () => {
    expect(nextTabIndex(1, 'Home', 3)).toBe(0);
    expect(nextTabIndex(1, 'End', 3)).toBe(2);
  });

  it('ignores other keys and empty lists', () => {
    expect(nextTabIndex(1, 'Enter', 3)).toBeNull();
    expect(nextTabIndex(0, 'ArrowRight', 0)).toBeNull();
  });

  it('handles a single tab', () => {
    expect(nextTabIndex(0, 'ArrowRight', 1)).toBe(0);
    expect(nextTabIndex(0, 'ArrowLeft', 1)).toBe(0);
  });

  it('restarts from an end when the current index is out of range', () => {
    expect(nextTabIndex(-1, 'ArrowRight', 3)).toBe(0);
    expect(nextTabIndex(3, 'ArrowRight', 3)).toBe(0);
    expect(nextTabIndex(-1, 'ArrowLeft', 3)).toBe(2);
    expect(nextTabIndex(3, 'ArrowLeft', 3)).toBe(2);
    expect(nextTabIndex(3, 'Home', 3)).toBe(0);
    expect(nextTabIndex(-1, 'End', 3)).toBe(2);
  });
});
