import { describe, expect, it } from 'vitest';
import { fmtDate, fmtPrice, fmtTokens, fmtX } from './format';

describe('format helpers', () => {
  it('formats token counts compactly', () => {
    expect(fmtTokens(1050000)).toBe('1.05M');
    expect(fmtTokens(262144)).toBe('262K');
    expect(fmtTokens(32768)).toBe('32.8K');
    expect(fmtTokens(0)).toBe('—');
  });

  it('formats prices and free models', () => {
    expect(fmtPrice(0)).toBe('免费');
    expect(fmtPrice(0.0225)).toBe('$0.0225');
    expect(fmtPrice(1.942135)).toBe('$1.94');
    expect(fmtPrice(30)).toBe('$30');
    expect(fmtPrice(null)).toBe('—');
  });

  it('formats value multiples and dates', () => {
    expect(fmtX(22.32)).toBe('22');
    expect(fmtX(2.34)).toBe('2.3');
    expect(fmtDate('2026-11-09')).toBe('2026.11');
    expect(fmtDate(null)).toBe('—');
  });
});
