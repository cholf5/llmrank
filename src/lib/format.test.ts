import { describe, expect, it } from 'vitest';
import {
  fmtDate,
  fmtDateFull,
  fmtKnowledge,
  fmtPrice,
  fmtRelease,
  fmtTokens,
  fmtX,
} from './format';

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

  it('formats knowledge cutoffs at full and month precision', () => {
    expect(fmtKnowledge('2026-05-18')).toBe('2026.05.18');
    expect(fmtKnowledge('2026-05')).toBe('2026.05');
    expect(fmtKnowledge(null)).toBe('—');
  });

  it('keeps month-precision dates without inventing a day', () => {
    expect(fmtDate('2025-09')).toBe('2025.09');
    expect(fmtDate('2025')).toBe('2025');
    expect(fmtDateFull('2025-09')).toBe('2025-09');
    expect(fmtDateFull('2025')).toBe('2025');
    expect(fmtDateFull('2026-05-18')).toBe('2026-05-18');
    expect(fmtDateFull(null)).toBe('—');
  });

  it('rejects impossible months and days instead of rolling them over', () => {
    expect(fmtDateFull('2026-13')).toBe('—');
    expect(fmtDateFull('2026-09-31')).toBe('—');
    expect(fmtDateFull('2026-09')).toBe('2026-09');
    expect(fmtDateFull('2026-09-30')).toBe('2026-09-30');
  });

  it('formats release labels with their real precision', () => {
    expect(fmtRelease('2026-13')).toBe('—');
    expect(fmtRelease('2026-09-31')).toBe('—');
    expect(fmtRelease('2026-09')).toBe('2026.09');
    expect(fmtRelease('2025')).toBe('2025');
    expect(fmtRelease('2026-03-04')).toBe('2026.03');
    expect(fmtRelease(null)).toBe('—');
  });
});
