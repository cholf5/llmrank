import type { MetricKey } from './config';
import type { MessageKey } from './i18n';

/** Legend copy shown above the board for every non-agent metric. */
export const LEGEND_KEYS: Record<Exclude<MetricKey, 'agent'>, MessageKey> = {
  capability: 'app.legendCapability',
  value: 'app.legendValue',
  score: 'app.legendScore',
  ctx: 'app.legendContext',
  out: 'app.legendOutput',
  release: 'app.legendRelease',
  providers: 'app.legendProviders',
  blend: 'app.legendPrice',
  priceIn: 'app.legendPrice',
  priceOut: 'app.legendPrice',
};
