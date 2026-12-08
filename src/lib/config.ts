import type { Model } from './types';
import { translate, type Locale, type MessageKey, type Translator } from './i18n';
import {
  AGENT_BENCHMARK,
  ARENA_MODELS_BY_BENCHMARK,
  DATA,
  MODELS,
  arenaEntry,
  benchmarkById,
  breakdownFor,
  isArenaBenchmark,
  scoreFor,
} from '../data';
import {
  clamp01,
  fmtBenchmark,
  fmtPrice,
  fmtRelease,
  fmtTokens,
  fmtX,
  logNorm,
  parseIsoDate,
} from './format';

export type MetricKey =
  | 'agent'
  | 'capability'
  | 'score'
  | 'value'
  | 'blend'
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
  extra?: (model: Model, locale: Locale, t: Translator) => string;
  benchmarkId?: string;
}

/**
 * The home ladder is LMArena's Agent Arena Index. The text arena keeps its own
 * ladder; other benchmarks stay in the detail drawer as supporting evidence.
 */
export const CAPABILITY_BENCHMARK = 'lmarena-elo';
export const AGENT_BENCHMARK_ID = AGENT_BENCHMARK;

function measuredDefinition(
  benchmarkId: string,
  keys: {
    tabKey: MessageKey;
    titleKey: MessageKey;
    subKey: MessageKey;
  },
  options: {
    extra?: MetricDefinition['extra'];
    getScore?: (model: Model) => number | null;
  } = {},
): MetricDefinition {
  const benchmark = benchmarkById(benchmarkId);
  if (!benchmark) {
    throw new Error('benchmark definitions are missing');
  }
  const get = options.getScore ?? ((model: Model) => scoreFor(model, benchmark.id));
  return {
    ...keys,
    get,
    format: (value) => fmtBenchmark(value, benchmark.unit),
    bar: (model) => {
      const value = get(model);
      if (value == null) return 0;
      // Index/Elo scores are compressed around 1100–1500; percentages use 0–100.
      return benchmark.unit === 'Elo'
        ? clamp01((value - 1000) / 550)
        : benchmark.unit === 'Index'
          ? clamp01((value - 800) / 700)
          : clamp01(value / 100);
    },
    dir: -1,
    benchmarkId: benchmark.id,
    ...options,
  };
}

export type AgentView = 'overall' | 'code' | 'work' | 'chat';

export const AGENT_VIEWS: AgentView[] = ['overall', 'code', 'work', 'chat'];

export const AGENT_VIEW_LABEL_KEYS: Record<AgentView, MessageKey> = {
  overall: 'metric.agent.view.overall',
  code: 'metric.agent.view.code',
  work: 'metric.agent.view.work',
  chat: 'metric.agent.view.chat',
};

export const AGENT_VIEW_TITLE_KEYS: Record<AgentView, MessageKey> = {
  overall: 'metric.agent.title',
  code: 'metric.agent.code.title',
  work: 'metric.agent.work.title',
  chat: 'metric.agent.chat.title',
};

const AGENT_VIEW_KEYS: Record<AgentView, { titleKey: MessageKey; subKey: MessageKey }> = {
  overall: { titleKey: 'metric.agent.title', subKey: 'metric.agent.sub' },
  code: { titleKey: 'metric.agent.code.title', subKey: 'metric.agent.code.sub' },
  work: { titleKey: 'metric.agent.work.title', subKey: 'metric.agent.work.sub' },
  chat: { titleKey: 'metric.agent.chat.title', subKey: 'metric.agent.chat.sub' },
};

export function agentDefinition(view: AgentView = 'overall'): MetricDefinition {
  const getScore =
    view === 'overall'
      ? (model: Model) => scoreFor(model, AGENT_BENCHMARK_ID)
      : (model: Model) => breakdownFor(model, AGENT_BENCHMARK_ID)?.[view] ?? null;
  return measuredDefinition(
    AGENT_BENCHMARK_ID,
    {
      tabKey: 'metric.agent.tab',
      ...AGENT_VIEW_KEYS[view],
    },
    {
      getScore,
      extra: (model, locale, t) => {
        const entry = arenaEntry(model, AGENT_BENCHMARK_ID);
        return entry?.cost == null
          ? ''
          : t('metric.agent.costExtra', { cost: fmtPrice(entry.cost, locale) });
      },
    },
  );
}

export const AGENT_VIEW_METRICS: Record<AgentView, MetricDefinition> = {
  overall: agentDefinition('overall'),
  code: agentDefinition('code'),
  work: agentDefinition('work'),
  chat: agentDefinition('chat'),
};

export function capabilityDefinition(): MetricDefinition {
  return measuredDefinition(CAPABILITY_BENCHMARK, {
    tabKey: 'metric.capability.tab',
    titleKey: 'metric.capability.title',
    subKey: 'metric.capability.sub',
  });
}

/** Release dates may come at day or month precision. */
function releaseTime(release: string | null | undefined): number | null {
  if (!release) return null;
  const time = parseIsoDate(release).getTime();
  return Number.isFinite(time) ? time : null;
}

const RELEASE_BASE = Date.parse('2024-06-01T00:00:00');
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Recency window for the release bar: start at the earlier of 2024-06-01 and
 * the oldest release in the snapshot, end at the newest release. The end is
 * always at least one day after the start, so the ratio never divides by zero.
 */
export function releaseWindow(models: Model[]): { start: number; end: number } {
  let start = RELEASE_BASE;
  let latest: number | null = null;
  for (const model of models) {
    const time = releaseTime(model.release);
    if (time == null) continue;
    if (time < start) start = time;
    if (latest == null || time > latest) latest = time;
  }
  return { start, end: Math.max(latest ?? start, start + DAY_MS) };
}

const RELEASE_WINDOW = releaseWindow(DATA.models);

/** Position of a release inside a window, 0 at/below start and 1 at/above end. */
export function releaseRatio(
  release: string | null | undefined,
  window: { start: number; end: number },
): number {
  const timestamp = releaseTime(release);
  if (
    timestamp == null ||
    !Number.isFinite(window.start) ||
    !Number.isFinite(window.end) ||
    window.end <= window.start
  ) {
    return 0;
  }
  return clamp01((timestamp - window.start) / (window.end - window.start));
}

export const METRICS: Record<MetricKey, MetricDefinition> = {
  agent: AGENT_VIEW_METRICS.overall,
  capability: capabilityDefinition(),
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
  value: {
    tabKey: 'metric.value.tab',
    titleKey: 'metric.value.title',
    subKey: 'metric.value.sub',
    get: (model) => model.value,
    format: (value) => (value == null ? '—' : value.toFixed(1)),
    bar: (model) => (model.value == null ? 0 : model.value / 100),
    dir: -1,
    tiered: true,
    extra: (model) => (model.valueX == null ? '' : `×${fmtX(model.valueX)}`),
  },
  blend: {
    tabKey: 'metric.blend.tab',
    titleKey: 'metric.blend.title',
    subKey: 'metric.blend.sub',
    get: (model) => model.blend,
    format: (value, _model, locale) => fmtPrice(value, locale),
    bar: (model) => (model.blend == null ? 0 : logNorm(model.blend, 0.02, 200)),
    dir: -1,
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
    bar: (model) => (model.costIn == null ? 0 : logNorm(model.costIn, 0.02, 200)),
    dir: -1,
  },
  priceOut: {
    tabKey: 'metric.priceOut.tab',
    titleKey: 'metric.priceOut.title',
    subKey: 'metric.priceOut.sub',
    get: (model) => model.costOut,
    format: (value, _model, locale) => fmtPrice(value, locale),
    bar: (model) => (model.costOut == null ? 0 : logNorm(model.costOut, 0.02, 300)),
    dir: -1,
  },
  release: {
    tabKey: 'metric.release.tab',
    titleKey: 'metric.release.title',
    subKey: 'metric.release.sub',
    get: (model) => releaseTime(model.release),
    format: (_value, model) => fmtRelease(model.release),
    bar: (model) => releaseRatio(model.release, RELEASE_WINDOW),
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

export function definitionForMetric(
  metric: MetricKey,
  agentView: AgentView,
): MetricDefinition {
  return metric === 'agent' ? AGENT_VIEW_METRICS[agentView] : METRICS[metric];
}

/** Rows a metric can show before filtering; arena ladders use their entries. */
export function universeForMetric(metric: MetricKey, agentView: AgentView): Model[] {
  const benchmarkId = definitionForMetric(metric, agentView).benchmarkId ?? null;
  if (benchmarkId && isArenaBenchmark(benchmarkId)) {
    return ARENA_MODELS_BY_BENCHMARK[benchmarkId] ?? [];
  }
  return MODELS;
}

export const METRIC_ORDER: MetricKey[] = [
  'agent',
  'capability',
  'value',
  'blend',
  'ctx',
  'out',
  'priceIn',
  'priceOut',
  'release',
  'providers',
  'score',
];

export interface TierDefinition {
  id: string;
  min: number;
  labelKey: MessageKey;
  color: string;
  range: string;
}

export const SCORE_TIERS: TierDefinition[] = [
  { id: 'T0', min: 95, labelKey: 'tier.T0.label', color: '#fbbf24', range: '≥ 95' },
  { id: 'T1', min: 91, labelKey: 'tier.T1.label', color: '#a78bfa', range: '91 – 95' },
  { id: 'T2', min: 84, labelKey: 'tier.T2.label', color: '#38bdf8', range: '84 – 91' },
  { id: 'T3', min: 73, labelKey: 'tier.T3.label', color: '#34d399', range: '73 – 84' },
  { id: 'T4', min: 57, labelKey: 'tier.T4.label', color: '#94a3b8', range: '57 – 73' },
  { id: 'T5', min: 0, labelKey: 'tier.T5.label', color: '#64748b', range: '< 57' },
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

export function tierForValue(value: number | null): TierDefinition | null {
  if (value == null) return null;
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
  'lmarena-agent': [
    { id: 'chat', labelKey: 'bench.agent.cat.chat' },
    { id: 'code', labelKey: 'bench.agent.cat.code' },
    { id: 'work', labelKey: 'bench.agent.cat.work' },
  ],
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
  ['weight.ctx', 30.8],
  ['weight.out', 15.4],
  ['weight.recency', 12.8],
  ['weight.caps', 30.8],
  ['weight.knowledge', 5.1],
  ['weight.ecosystem', 5.1],
];
