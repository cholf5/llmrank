import { useEffect, type RefObject } from 'react';

/**
 * Index Tab should move to inside a focus list. Wraps at both ends; invalid
 * current indices restart from the first (or last, going backwards) element.
 */
export function nextFocusIndex(current: number, count: number, backwards = false): number {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return backwards ? count - 1 : 0;
  return (current + (backwards ? -1 : 1) + count) % count;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** An opener can take focus back only while it is still visible and usable. */
function canRestoreFocus(element: HTMLElement | null): element is HTMLElement {
  if (!element || !element.isConnected) return false;
  if (element.matches(':disabled')) return false;
  return element.closest('[inert], [aria-hidden="true"]') === null;
}

/**
 * Keep Tab inside an open dialog, then restore focus to the element that opened
 * it. The panel should also carry tabIndex={-1} as a fallback target.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const container = ref.current;
    if (!container) return undefined;
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusable = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));

    const focusFirst = () => {
      const target = focusable()[0] ?? container;
      target.focus();
    };

    if (!container.contains(document.activeElement)) {
      focusFirst();
    }

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next = nextFocusIndex(current, items.length, event.shiftKey);
      event.preventDefault();
      items[next]?.focus();
    };

    // aria-hidden does not stop focus or pointer input, and `inert` is not
    // available everywhere, so pull focus back if it lands outside the panel.
    const handleFocusIn = (event: globalThis.FocusEvent) => {
      if (container.contains(event.target as Node)) return;
      focusFirst();
    };

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('focusin', handleFocusIn, true);
      // App marks the page inert while a dialog is open and removes that in a
      // separate effect. Passive cleanups run before it, so calling focus()
      // here would hit an inert ancestor and leave focus on <body>. Wait one
      // frame, then restore only when the opener is still connected, enabled
      // and outside any inert/subtree; otherwise fall back to the board.
      requestAnimationFrame(() => {
        if (canRestoreFocus(previous)) {
          previous.focus();
          return;
        }
        document.getElementById('board')?.focus();
      });
    };
  }, [ref]);
}
