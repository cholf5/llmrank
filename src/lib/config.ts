import type { Model } from './types';
import { translate, type Locale, type MessageKey } from './i18n';
import { DEEPSWE_SCORES } from '../data';
import { clamp01, fmtPrice, fmtTokens, fmtX, logNorm } from './format';

export type MetricKey =
  | 'score'
  | 'deepswe'
  | 'value'
  | 'ctx'
  | 'out'
  | 'priceIn'
  | 'priceOut'
  | 'release'
  | 'providers';

export interface MetricDefinition {
  tabKey: MessageKey;
  titleKey: MessageKey;
  subKey: MessageKey;
  get: (model: Model) => number | null;
  format: (value: number | null, model: Model, locale: Locale) => string;
  bar: (model: Model) => number;
  dir: 1 | -1;
  tiered?: boolean;
  extra?: (model: Model) => string;
  benchmarkId?: string;
}

export const METRICS: Record<MetricKey, MetricDefinition> = {
  score: {
    tabKey: 'metric.score.tab',
    titleKey: 'metric.score.title',
    subKey: 'metric.score.sub',
    get: (model) => model.score,
    format: (value) => (value == null ? '—' : value.toFixed(1)),
    bar: (model) => model.score / 100,
    dir: -1,
    tiered: true,
  },
  deepswe: {
    tabKey: 'metric.deepswe.tab',
    titleKey: 'metric.deepswe.title',
    subKey: 'metric.deepswe.sub',
    get: (model) => DEEPSWE_SCORES[model.id] ?? null,
    format: (value) => (value == null ? '—' : `${value.toFixed(1)}%`),
    bar: (model) => (DEEPSWE_SCORES[model.id] ?? 0) / 100,
    dir: -1,
    benchmarkId: 'deepswe-1.1',
  },
  value: {
    tabKey: 'metric.value.tab',
    titleKey: 'metric.value.title',
    subKey: 'metric.value.sub',
    get: (model) => model.value,
    format: (value) => (value == null ? '—' : value.toFixed(1)),
    bar: (model) => model.value / 100,
    dir: -1,
    tiered: true,
    extra: (model) => (model.valueX == null ? '' : `×${fmtX(model.valueX)}`),
  },
  ctx: {
    tabKey: 'metric.ctx.tab',
    titleKey: 'metric.ctx.title',
    subKey: 'metric.ctx.sub',
    get: (model) => model.ctx || null,
    format: (value) => fmtTokens(value),
    bar: (model) => logNorm(model.ctx, 16000, 1050000),
    dir: -1,
  },
  out: {
    tabKey: 'metric.out.tab',
    titleKey: 'metric.out.title',
    subKey: 'metric.out.sub',
    get: (model) => model.out || null,
    format: (value) => fmtTokens(value),
    bar: (model) => logNorm(model.out, 4000, 131072),
    dir: -1,
  },
  priceIn: {
    tabKey: 'metric.priceIn.tab',
    titleKey: 'metric.priceIn.title',
    subKey: 'metric.priceIn.sub',
    get: (model) => model.costIn,
    format: (value, _model, locale) => fmtPrice(value, locale),
    bar: (model) => (model.costIn == null ? 0 : 1 - logNorm(model.costIn, 0.02, 200)),
    dir: 1,
  },
  priceOut: {
    tabKey: 'metric.priceOut.tab',
    titleKey: 'metric.priceOut.title',
    subKey: 'metric.priceOut.sub',
    get: (model) => model.costOut,
    format: (value, _model, locale) => fmtPrice(value, locale),
    bar: (model) => (model.costOut == null ? 0 : 1 - logNorm(model.costOut, 0.02, 300)),
    dir: 1,
  },
  release: {
    tabKey: 'metric.release.tab',
    titleKey: 'metric.release.title',
    subKey: 'metric.release.sub',
    get: (model) => (model.release ? Date.parse(`${model.release}T00:00:00`) : null),
    format: (_value, model) => (model.release ? model.release.slice(0, 7).replace('-', '.') : '—'),
    bar: (model) => {
      const timestamp = model.release ? Date.parse(`${model.release}T00:00:00`) : NaN;
      const start = Date.parse('2024-06-01T00:00:00');
      const end = Date.parse('2026-12-06T00:00:00');
      return Number.isNaN(timestamp) ? 0 : clamp01((timestamp - start) / (end - start));
    },
    dir: -1,
  },
  providers: {
    tabKey: 'metric.providers.tab',
    titleKey: 'metric.providers.title',
    subKey: 'metric.providers.sub',
    get: (model) => model.providers || null,
    format: (value, _model, locale) =>
      value == null ? '—' : translate(locale, 'common.providerCount', { n: value }),
    bar: (model) => logNorm(model.providers, 1, 200),
    dir: -1,
  },
};

export const METRIC_ORDER: MetricKey[] = [
  'score',
  'deepswe',
  'value',
  'ctx',
  'out',
  'priceIn',
  'priceOut',
  'release',
  'providers',
];

export interface TierDefinition {
  id: string;
  min: number;
  labelKey: MessageKey;
  color: string;
  range: string;
}

export const SCORE_TIERS: TierDefinition[] = [
  { id: 'T0', min: 88, labelKey: 'tier.T0.label', color: '#fbbf24', range: '≥ 88' },
  { id: 'T1', min: 82, labelKey: 'tier.T1.label', color: '#a78bfa', range: '82 – 88' },
  { id: 'T2', min: 74, labelKey: 'tier.T2.label', color: '#38bdf8', range: '74 – 82' },
  { id: 'T3', min: 64, labelKey: 'tier.T3.label', color: '#34d399', range: '64 – 74' },
  { id: 'T4', min: 50, labelKey: 'tier.T4.label', color: '#94a3b8', range: '50 – 64' },
  { id: 'T5', min: 0, labelKey: 'tier.T5.label', color: '#64748b', range: '< 50' },
];

export const VALUE_TIERS: TierDefinition[] = [
  { id: 'S', min: 95, labelKey: 'tier.S.label', color: '#fbbf24', range: '≥ 95' },
  { id: 'A', min: 85, labelKey: 'tier.A.label', color: '#a78bfa', range: '85 – 95' },
  { id: 'B', min: 70, labelKey: 'tier.B.label', color: '#38bdf8', range: '70 – 85' },
  { id: 'C', min: 50, labelKey: 'tier.C.label', color: '#34d399', range: '50 – 70' },
  { id: 'D', min: 0, labelKey: 'tier.D.label', color: '#64748b', range: '< 50' },
];

export function tierForScore(score: number): TierDefinition {
  return SCORE_TIERS.find((tier) => score >= tier.min) ?? SCORE_TIERS[SCORE_TIERS.length - 1];
}

export function tierForValue(value: number): TierDefinition {
  return VALUE_TIERS.find((tier) => value >= tier.min) ?? VALUE_TIERS[VALUE_TIERS.length - 1];
}

export function tierForMetric(metric: MetricKey, model: Model): TierDefinition | null {
  if (metric === 'score') return tierForScore(model.score);
  if (metric === 'value') return tierForValue(model.value);
  return null;
}

export interface CapDefinition {
  key: 'reasoning' | 'tool' | 'structured' | 'vision';
  icon: string;
  labelKey: MessageKey;
  shortKey: MessageKey;
  color: string;
}

export const CAPS: CapDefinition[] = [
  {
    key: 'reasoning',
    icon: 'brain',
    labelKey: 'cap.reasoning.label',
    shortKey: 'cap.reasoning.short',
    color: '#a78bfa',
  },
  {
    key: 'tool',
    icon: 'wrench',
    labelKey: 'cap.tool.label',
    shortKey: 'cap.tool.short',
    color: '#67e8f9',
  },
  {
    key: 'structured',
    icon: 'braces',
    labelKey: 'cap.structured.label',
    shortKey: 'cap.structured.short',
    color: '#34d399',
  },
  {
    key: 'vision',
    icon: 'eye',
    labelKey: 'cap.vision.label',
    shortKey: 'cap.vision.short',
    color: '#fbbf24',
  },
];

export const PRICE_BANDS: Record<string, MessageKey> = {
  all: 'price.all',
  free: 'price.free',
  low: 'price.low',
  mid: 'price.mid',
  high: 'price.high',
  ultra: 'price.ultra',
};

export const COMPARE_COLORS = ['#38bdf8', '#a78bfa', '#fb7185', '#34d399'];

export interface BenchmarkCategory {
  id: string;
  labelKey: MessageKey;
}

export const BENCHMARK_CATEGORIES: Record<string, BenchmarkCategory[]> = {
  'lmarena-elo': [
    { id: 'coding', labelKey: 'bench.lmarena.cat.coding' },
    { id: 'math', labelKey: 'bench.lmarena.cat.math' },
    { id: 'hard_prompts', labelKey: 'bench.lmarena.cat.hard' },
    { id: 'instruction_following', labelKey: 'bench.lmarena.cat.if' },
    { id: 'creative_writing', labelKey: 'bench.lmarena.cat.creative' },
    { id: 'chinese', labelKey: 'bench.lmarena.cat.chinese' },
  ],
  livebench: [
    { id: 'long_agentic', labelKey: 'bench.livebench.cat.long_agentic' },
    { id: 'reasoning', labelKey: 'bench.livebench.cat.reasoning' },
    { id: 'coding', labelKey: 'bench.livebench.cat.coding' },
    { id: 'browser', labelKey: 'bench.livebench.cat.browser' },
    { id: 'data_analysis', labelKey: 'bench.livebench.cat.data_analysis' },
    { id: 'research', labelKey: 'bench.livebench.cat.research' },
    { id: 'design', labelKey: 'bench.livebench.cat.design' },
  ],
  bfcl: [
    { id: 'non_live', labelKey: 'bench.bfcl.cat.non_live' },
    { id: 'live', labelKey: 'bench.bfcl.cat.live' },
    { id: 'multi_turn', labelKey: 'bench.bfcl.cat.multi_turn' },
    { id: 'web_search', labelKey: 'bench.bfcl.cat.web_search' },
    { id: 'memory', labelKey: 'bench.bfcl.cat.memory' },
  ],
};

export const WEIGHTS: ReadonlyArray<readonly [MessageKey, number]> = [
  ['weight.ctx', 24],
  ['weight.out', 12],
  ['weight.price', 22],
  ['weight.recency', 10],
  ['weight.caps', 24],
  ['weight.knowledge', 4],
  ['weight.ecosystem', 4],
];
