import { describe, expect, it } from 'vitest';
import { MESSAGES } from './i18n';
import { LEGEND_KEYS } from './legend';

describe('legend keys', () => {
  it('maps every non-agent metric to its own legend copy', () => {
    expect(LEGEND_KEYS).toEqual({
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
    });
  });

  it('uses message keys that exist in both languages', () => {
    for (const key of Object.values(LEGEND_KEYS)) {
      expect(MESSAGES.zh[key], key).toBeTruthy();
      expect(MESSAGES.en[key], key).toBeTruthy();
    }
  });
});
