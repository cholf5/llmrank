import { describe, expect, it } from 'vitest';
import { canRestoreFocus, type FocusRestoreTarget } from './useFocusTrap';

function target(overrides: Partial<FocusRestoreTarget> = {}): FocusRestoreTarget {
  return {
    isConnected: true,
    matches: () => false,
    closest: () => null,
    getClientRects: () => ({ length: 1 }),
    ...overrides,
  };
}

describe('canRestoreFocus', () => {
  it('restores a connected, visible, enabled opener', () => {
    expect(canRestoreFocus(target())).toBe(true);
  });

  it('rejects a null or detached opener', () => {
    expect(canRestoreFocus(null)).toBe(false);
    expect(canRestoreFocus(target({ isConnected: false }))).toBe(false);
  });

  it('rejects body or html, which a mouse click can leave focused', () => {
    const onBody = target({ matches: (selector) => selector === 'body, html' });
    expect(canRestoreFocus(onBody)).toBe(false);
  });

  it('rejects a disabled opener', () => {
    const disabled = target({ matches: (selector) => selector === ':disabled' });
    expect(canRestoreFocus(disabled)).toBe(false);
  });

  it('rejects an opener inside an inert ancestor', () => {
    const inert = target({ closest: () => ({}) as Element });
    expect(canRestoreFocus(inert)).toBe(false);
  });

  it('rejects an opener inside a hidden accessibility subtree', () => {
    const hidden = target({
      closest: (selector) =>
        selector.includes('aria-hidden') ? (({}) as Element) : null,
    });
    expect(canRestoreFocus(hidden)).toBe(false);
  });

  it('rejects an opener without layout boxes', () => {
    expect(
      canRestoreFocus(target({ getClientRects: () => ({ length: 0 }) })),
    ).toBe(false);
  });
});
