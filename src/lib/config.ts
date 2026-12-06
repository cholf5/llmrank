import type { Model } from './types';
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
  tab: string;
  title: string;
  sub: string;
  get: (model: Model) => number | null;
  format: (value: number | null, model: Model) => string;
  bar: (model: Model) => number;
  dir: 1 | -1;
  tiered?: boolean;
  extra?: (model: Model) => string;
  benchmarkId?: string;
}

export const METRICS: Record<MetricKey, MetricDefinition> = {
  score: {
    tab: '综合',
    title: '综合天梯',
    sub: '综合规格指数：上下文、输出、价格定位、能力与生态的加权结果。',
    get: (model) => model.score,
    format: (value) => (value == null ? '—' : value.toFixed(1)),
    bar: (model) => model.score / 100,
    dir: -1,
    tiered: true,
  },
  deepswe: {
    tab: 'DeepSWE',
    title: 'DeepSWE 能力榜',
    sub: 'DeepSWE v1.1 长链路调试基准；当前为 top-10 快照，仅显示有分数的模型。',
    get: (model) => DEEPSWE_SCORES[model.id] ?? null,
    format: (value) => (value == null ? '—' : `${value.toFixed(1)}%`),
    bar: (model) => (DEEPSWE_SCORES[model.id] ?? 0) / 100,
    dir: -1,
    benchmarkId: 'deepswe-1.1',
  },
  value: {
    tab: '性价比',
    title: '性价比天梯',
    sub: '能力分 ÷ 混合价，按数据集内百分位排名；适合预算敏感的批量调用。',
    get: (model) => model.value,
    format: (value) => (value == null ? '—' : value.toFixed(1)),
    bar: (model) => model.value / 100,
    dir: -1,
    tiered: true,
    extra: (model) => (model.valueX == null ? '' : `×${fmtX(model.valueX)}`),
  },
  ctx: {
    tab: '上下文',
    title: '上下文长度榜',
    sub: '上下文窗口越大，一次能装下的文档、代码与对话越多。',
    get: (model) => model.ctx || null,
    format: (value) => fmtTokens(value),
    bar: (model) => logNorm(model.ctx, 16000, 1050000),
    dir: -1,
  },
  out: {
    tab: '输出',
    title: '输出上限榜',
    sub: '单次最大输出 tokens；长文生成、代码重构更依赖这一项。',
    get: (model) => model.out || null,
    format: (value) => fmtTokens(value),
    bar: (model) => logNorm(model.out, 4000, 131072),
    dir: -1,
  },
  priceIn: {
    tab: '输入价',
    title: '输入价格榜',
    sub: '每 100 万输入 tokens 的价格，越低越靠前；条形越长表示越便宜，免费模型置顶。',
    get: (model) => model.costIn,
    format: (value) => fmtPrice(value),
    bar: (model) => (model.costIn == null ? 0 : 1 - logNorm(model.costIn, 0.02, 200)),
    dir: 1,
  },
  priceOut: {
    tab: '输出价',
    title: '输出价格榜',
    sub: '每 100 万输出 tokens 的价格，越低越靠前；条形越长表示越便宜。',
    get: (model) => model.costOut,
    format: (value) => fmtPrice(value),
    bar: (model) => (model.costOut == null ? 0 : 1 - logNorm(model.costOut, 0.02, 300)),
    dir: 1,
  },
  release: {
    tab: '最新',
    title: '最新发布',
    sub: '按 models.dev 记录的首次发布日期排序，越新越靠前。',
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
    tab: '渠道',
    title: '渠道覆盖榜',
    sub: 'models.dev 中提供该模型的供应商数量，反映可获得性与生态覆盖。',
    get: (model) => model.providers || null,
    format: (value) => (value == null ? '—' : `${value} 家`),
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
  label: string;
  color: string;
  range: string;
}

export const SCORE_TIERS: TierDefinition[] = [
  { id: 'T0', min: 88, label: '超旗舰', color: '#fbbf24', range: '≥ 88' },
  { id: 'T1', min: 82, label: '旗舰', color: '#a78bfa', range: '82 – 88' },
  { id: 'T2', min: 74, label: '高端', color: '#38bdf8', range: '74 – 82' },
  { id: 'T3', min: 64, label: '主流', color: '#34d399', range: '64 – 74' },
  { id: 'T4', min: 50, label: '实用', color: '#94a3b8', range: '50 – 64' },
  { id: 'T5', min: 0, label: '轻量', color: '#64748b', range: '< 50' },
];

export const VALUE_TIERS: TierDefinition[] = [
  { id: 'S', min: 95, label: '极致性价比', color: '#fbbf24', range: '≥ 95' },
  { id: 'A', min: 85, label: '高性价比', color: '#a78bfa', range: '85 – 95' },
  { id: 'B', min: 70, label: '性价比之选', color: '#38bdf8', range: '70 – 85' },
  { id: 'C', min: 50, label: '均衡', color: '#34d399', range: '50 – 70' },
  { id: 'D', min: 0, label: '低性价比', color: '#64748b', range: '< 50' },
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

export const CAPS = [
  { key: 'reasoning' as const, icon: 'brain', label: '推理', short: '推理', color: '#a78bfa' },
  { key: 'tool' as const, icon: 'wrench', label: '工具调用', short: '工具', color: '#67e8f9' },
  { key: 'structured' as const, icon: 'braces', label: '结构化输出', short: '结构化', color: '#34d399' },
  { key: 'vision' as const, icon: 'eye', label: '视觉输入', short: '视觉', color: '#fbbf24' },
];

export const PRICE_LABELS: Record<string, string> = {
  all: '全部价格',
  free: '免费',
  low: '≤ $0.5',
  mid: '$0.5 – $5',
  high: '$5 – $20',
  ultra: '> $20',
};

export const COMPARE_COLORS = ['#38bdf8', '#a78bfa', '#fb7185', '#34d399'];

export const WEIGHTS = [
  ['上下文', 24],
  ['输出上限', 12],
  ['价格定位', 22],
  ['新近度', 10],
  ['能力标记', 24],
  ['知识截止', 4],
  ['渠道生态', 4],
] as const;
