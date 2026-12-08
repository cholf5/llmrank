import type { Model } from './types';
import { translate, type Locale } from './i18n';

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function logNorm(value: number | null | undefined, floor: number, ceiling: number): number {
  if (!value || value <= 0) return 0;
  return clamp01(Math.log10(Math.max(value, floor) / floor) / Math.log10(ceiling / floor));
}

function trimDecimal(value: string): string {
  return value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value;
}

export function fmtTokens(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return '—';
  if (value >= 1e6) return `${trimDecimal((value / 1e6).toFixed(2))}M`;
  if (value >= 1e3) return `${trimDecimal((value / 1e3).toFixed(value >= 1e5 ? 0 : 1))}K`;
  return String(Math.round(value));
}

export function fmtPrice(value: number | null | undefined, locale: Locale = 'zh'): string {
  if (value == null || !Number.isFinite(value)) return '—';
  if (value === 0) return translate(locale, 'common.free');
  const raw =
    value < 0.1 ? value.toFixed(4) : value < 1 ? value.toFixed(3) : value < 100 ? value.toFixed(2) : value.toFixed(0);
  return `$${trimDecimal(raw)}`;
}

export function fmtX(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  if (value >= 100) return String(Math.round(value));
  if (value >= 10) return value.toFixed(0);
  if (value >= 1) return trimDecimal(value.toFixed(1));
  return trimDecimal(value.toFixed(2));
}

/**
 * Parse a `YYYY-MM-DD`, `YYYY-MM` or `YYYY` date at local midnight. models.dev
 * stores some dates at month precision, so pad the missing parts explicitly
 * instead of relying on engine-specific lenient parsing of `YYYY-MMT00:00:00`.
 */
export function parseIsoDate(iso: string): Date {
  const text = /^\d{4}$/.test(iso)
    ? `${iso}-01-01`
    : /^\d{4}-\d{2}$/.test(iso)
      ? `${iso}-01`
      : iso;
  return new Date(`${text}T00:00:00`);
}

export function fmtDate(iso: string | null | undefined, locale: Locale = 'zh'): string {
  if (!iso) return '—';
  const date = parseIsoDate(iso);
  if (Number.isNaN(date.getTime())) return '—';
  if (locale === 'en') {
    return new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short' }).format(date);
  }
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function fmtDateFull(iso: string | null | undefined): string {
  if (!iso) return '—';
  // A month-precision source keeps its precision; never invent a day.
  if (/^\d{4}-\d{2}$/.test(iso)) return iso;
  const date = parseIsoDate(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

export function fmtKnowledge(value: string | null | undefined): string {
  return value ? String(value).replace(/-/g, '.') : '—';
}

export function pricePair(model: Model, locale: Locale = 'zh'): string {
  if (model.costIn == null && model.costOut == null) return '—';
  if (model.costIn === 0 && model.costOut === 0) return translate(locale, 'common.free');
  return `${fmtPrice(model.costIn, locale)} / ${fmtPrice(model.costOut, locale)}`;
}

export function fmtBenchmark(value: number | null | undefined, unit: string): string {
  if (value == null) return '—';
  if (unit === 'Elo' || unit === 'Index') return String(Math.round(value));
  return `${value.toFixed(1)}${unit}`;
}
