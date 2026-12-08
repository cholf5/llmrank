import type { Model } from './types';

/** Rows per lab in the current ladder universe. */
export function countLabs(models: Model[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const model of models) {
    counts.set(model.lab, (counts.get(model.lab) ?? 0) + 1);
  }
  return counts;
}
