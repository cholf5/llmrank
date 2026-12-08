import { scoreFor } from '../data';
import type { MetricDefinition, MetricKey } from './config';
import type { Model } from './types';

export interface EligibilityInput {
  metric: MetricKey;
  benchmarkId: string | null;
  definition: MetricDefinition;
}

/**
 * Whether a row can appear on the ladder for the active metric. This is the
 * universe before the toolbar filters; lab counts and the shrink guard use it.
 */
export function isMetricEligible(
  model: Model,
  { metric, benchmarkId, definition }: EligibilityInput,
): boolean {
  const isPriceMetric = metric === 'blend' || metric === 'priceIn' || metric === 'priceOut';
  return (
    // A model without a vendor price has nothing to show on a price ladder.
    (!isPriceMetric || model.blend != null) &&
    (metric !== 'value' || model.value != null) &&
    (metric !== 'agent' || definition.get(model) != null) &&
    (!benchmarkId || scoreFor(model, benchmarkId) != null)
  );
}
