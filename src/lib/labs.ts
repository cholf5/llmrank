import type { Model } from './types';

/**
 * Labs pinned to the front of the toolbar, in editorial order. This is a
 * navigation order, not a capability score: a lab keeps its slot even when the
 * active ladder only has one or two of its rows.
 */
export const CORE_LABS = [
  'openai',
  'anthropic',
  'google',
  'deepseek',
  'alibaba',
  'zhipuai',
  'moonshotai',
  'minimax',
] as const;

/** Lab chips shown before the "more" toggle. */
export const CHIP_LIMIT = 10;

const CORE_LAB_SET = new Set<string>(CORE_LABS);

export interface LabRanking {
  /** Chips shown while the row is collapsed. */
  visible: Array<[string, number]>;
  /** Every lab with rows, in display order. */
  all: Array<[string, number]>;
}

/** Rows per lab in the current ladder universe. */
export function countLabs(models: Model[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const model of models) {
    counts.set(model.lab, (counts.get(model.lab) ?? 0) + 1);
  }
  return counts;
}

/**
 * Order labs for the toolbar. Core labs keep their editorial order; remaining
 * slots follow the active ladder's row count, with the lab id as a
 * locale-independent tie-break. Labs without rows are dropped, so a core lab
 * that has nothing on this ladder is not shown.
 */
export function rankLabs(
  counts: ReadonlyMap<string, number>,
  limit = CHIP_LIMIT,
): LabRanking {
  const present = Array.from(counts.entries()).filter(([, count]) => count > 0);
  const core: Array<[string, number]> = [];
  for (const id of CORE_LABS) {
    const count = counts.get(id) ?? 0;
    if (count > 0) core.push([id, count]);
  }
  const rest = present
    .filter(([id]) => !CORE_LAB_SET.has(id))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const all = [...core, ...rest];
  return {
    visible: all.slice(0, limit),
    all,
  };
}
