/**
 * Roving-tabindex tablist navigation. Returns the index the key should move
 * to, or null when the key is not a tablist key. An out-of-range current index
 * restarts from the first (or last, going backwards) tab, matching
 * nextFocusIndex, instead of wrapping by arithmetic.
 */
export function nextTabIndex(current: number, key: string, count: number): number | null {
  if (count <= 0) return null;
  const outside = current < 0 || current >= count;
  switch (key) {
    case 'ArrowLeft':
      return outside ? count - 1 : (current - 1 + count) % count;
    case 'ArrowRight':
      return outside ? 0 : (current + 1) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
