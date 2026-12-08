import { LABS, coverageFor, scoreFor } from '../data';
import type { MetricKey } from './config';
import type { Model } from './types';

export interface FilterInput {
  metric: MetricKey;
  benchmarkId: string | null;
  lab: string;
  price: string;
  caps: Set<string>;
  query: string;
  measuredOnly: boolean;
}

/**
 * Whether a ladder row survives the toolbar filters. Ranks are assigned before
 * filtering, so this only hides rows; it never renumbers them.
 */
export function matchesFilters(model: Model, filters: FilterInput): boolean {
  const { benchmarkId, lab, price, caps, query, measuredOnly } = filters;
  if (benchmarkId && scoreFor(model, benchmarkId) == null) return false;
  if (measuredOnly && coverageFor(model) === 0) return false;
  if (lab !== 'all' && model.lab !== lab) return false;

  const lowerQuery = query.trim().toLowerCase();
  if (lowerQuery) {
    const labName = LABS[model.lab]?.name ?? '';
    const haystack = `${model.name} ${model.id} ${model.family ?? ''} ${labName} ${model.lab}`.toLowerCase();
    if (!haystack.includes(lowerQuery)) return false;
  }

  if (price !== 'all') {
    if (model.blend == null) return false;
    if (price === 'free' && model.blend !== 0) return false;
    if (price === 'low' && !(model.blend > 0 && model.blend <= 0.5)) return false;
    if (price === 'mid' && !(model.blend > 0.5 && model.blend <= 5)) return false;
    if (price === 'high' && !(model.blend > 5 && model.blend <= 20)) return false;
    if (price === 'ultra' && !(model.blend > 20)) return false;
  }

  if (caps.has('reasoning') && !model.reasoning) return false;
  if (caps.has('tool') && !model.tool) return false;
  if (caps.has('structured') && !model.structured) return false;
  if (caps.has('vision') && !model.vision) return false;
  if (caps.has('open') && !model.open) return false;

  return true;
}
