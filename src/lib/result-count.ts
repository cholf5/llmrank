export interface ResultCount {
  shown: number;
  total: number;
}

/**
 * Rows currently shown against the rows this ladder can rank. The denominator
 * is `ranked`, not every model in the snapshot, so an unfiltered Value ladder
 * reads "60 / 60" instead of "60 / 472".
 */
export function resultCount(
  rows: readonly unknown[],
  ranked: readonly unknown[],
): ResultCount {
  return { shown: rows.length, total: ranked.length };
}
