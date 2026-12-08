import { compareVariant } from '../data';
import type { Model } from './types';

const MAX_COMPARE = 4;

type Lookup = (id: string) => Model | undefined;

/**
 * One comparison slot per model and reasoning effort. A canonical row joins the
 * unlabelled `default` configuration when the model has one in either arena;
 * otherwise it stands for the effort its model-level score matches. Labeled
 * efforts (Max, High, …) of the same model stay separate slots.
 */
export const compareKey = (model: Model): string =>
  `${model.canonical ?? model.id}|${compareVariant(model)}`;

const selectionKey = (id: string, lookup: Lookup): string | null => {
  const model = lookup(id);
  return model ? compareKey(model) : null;
};

/** Keep one id per canonical model, in first-seen order, capped for the tray. */
export function dedupeSelection(
  ids: readonly string[],
  lookup: Lookup,
  max = MAX_COMPARE,
): string[] {
  const keys = new Set<string>();
  const kept: string[] = [];
  for (const id of ids) {
    const key = selectionKey(id, lookup);
    if (!key || keys.has(key)) continue;
    keys.add(key);
    kept.push(id);
    if (kept.length >= max) break;
  }
  return kept;
}

type ToggleStatus = 'added' | 'removed' | 'full' | 'unknown';

interface ToggleResult {
  ids: string[];
  status: ToggleStatus;
}

/**
 * Add a row, or remove every id that resolves to the same canonical model.
 * Clicking the canonical row while an effort variant is selected (or the
 * reverse) therefore toggles the model instead of adding it a second time.
 */
export function toggleSelection(
  selected: readonly string[],
  id: string,
  lookup: Lookup,
  max = MAX_COMPARE,
): ToggleResult {
  const key = selectionKey(id, lookup);
  if (!key) return { ids: [...selected], status: 'unknown' };

  const matching = selected.filter((item) => selectionKey(item, lookup) === key);
  if (matching.length > 0) {
    return { ids: selected.filter((item) => !matching.includes(item)), status: 'removed' };
  }
  if (selected.length >= max) return { ids: [...selected], status: 'full' };
  return { ids: [...selected, id], status: 'added' };
}

/** Remove a model by any of its ids; stale duplicate ids go with it. */
export function removeSelection(selected: readonly string[], id: string, lookup: Lookup): string[] {
  const key = selectionKey(id, lookup) ?? id;
  return selected.filter((item) => (selectionKey(item, lookup) ?? item) !== key);
}

/** Normalize a hash-provided `ref` onto an id that survived deduplication. */
export function selectionRef(
  selected: readonly string[],
  ref: string | null,
  lookup: Lookup,
): string | null {
  const fallback = selected[0] ?? null;
  if (!ref) return fallback;
  if (selected.includes(ref)) return ref;
  const key = selectionKey(ref, lookup);
  if (!key) return fallback;
  return selected.find((id) => selectionKey(id, lookup) === key) ?? fallback;
}
