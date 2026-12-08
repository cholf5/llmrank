import { useEffect, useRef, type RefObject } from 'react';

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

/** The parts of an element that decide whether focus can return to it. */
export interface FocusRestoreTarget {
  isConnected: boolean;
  matches(selectors: string): boolean;
  closest(selectors: string): Element | null;
  getClientRects(): { length: number };
}

/**
 * An opener can take focus back only while it is still visible and usable.
 * Body/html is rejected because a mouse click may leave activeElement there,
 * and focusing it would skip the board fallback. An element with no client
 * rects is display:none, visibility:hidden or hidden.
 */
export function canRestoreFocus(
  element: FocusRestoreTarget | null,
): element is FocusRestoreTarget & HTMLElement {
  if (!element || !element.isConnected) return false;
  if (element.matches('body, html')) return false;
  if (element.matches(':disabled')) return false;
  if (element.getClientRects().length === 0) return false;
  return element.closest('[inert], [aria-hidden="true"]') === null;
}

/**
 * Keep Tab inside an open dialog, then restore focus to the element that opened
 * it. The panel should also carry tabIndex={-1} as a fallback target.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>): void {
  const restoreFrame = useRef<number | null>(null);
  useEffect(() => {
    // StrictMode runs effect → cleanup → effect again. Drop the pending
    // restore from the discarded run so it cannot move focus afterwards.
    if (restoreFrame.current !== null) {
      cancelAnimationFrame(restoreFrame.current);
      restoreFrame.current = null;
    }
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

    // Without `inert`, pointer activation of page content behind the overlay
    // still fires click. Block anything outside the overlay root; the backdrop
    // is a sibling of the panel, so click-to-close keeps working.
    const outsideOverlay = (target: EventTarget | null): boolean => {
      if (!(target instanceof Node)) return false;
      const layer = container.parentElement;
      return layer ? !layer.contains(target) : !container.contains(target);
    };
    const handleOutsideActivation = (event: globalThis.Event) => {
      if (!outsideOverlay(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      focusFirst();
    };

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('pointerdown', handleOutsideActivation, true);
    document.addEventListener('click', handleOutsideActivation, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('pointerdown', handleOutsideActivation, true);
      document.removeEventListener('click', handleOutsideActivation, true);
      // App marks the page inert while a dialog is open and removes that in a
      // separate effect. Passive cleanups run before it, so calling focus()
      // here would hit an inert ancestor and leave focus on <body>. Wait one
      // frame, then restore only when the opener is still connected, enabled
      // and outside any inert subtree; otherwise fall back to the board. If a
      // new dialog opened in the same frame, the old opener is inside that
      // page's inert subtree, so this falls back to #board and the new panel's
      // focusin guard takes over.
      restoreFrame.current = requestAnimationFrame(() => {
        restoreFrame.current = null;
        if (canRestoreFocus(previous)) {
          previous.focus();
          return;
        }
        document.getElementById('board')?.focus();
      });
    };
  }, [ref]);
}
