import type { MessageKey } from './i18n';
import type { Model } from './types';
import {
  AGENT_BENCHMARK,
  MODELS,
  TEXT_BENCHMARK,
  breakdownFor,
  scoreFor,
} from '../data';

/**
 * The comparison radar shows where a model stands, not how big its spec sheet
 * is. Every axis is a percentile inside the board's own pool, so different
 * boards can share one six-spoke shape without pretending their scales match.
 */
export type RadarAxisKey = 'agent' | 'code' | 'text' | 'value' | 'price' | 'ctx';

export interface RadarAxis {
  key: RadarAxisKey;
  labelKey: MessageKey;
  /** Values in `pool` are already oriented so that higher is better. */
  get: (model: Model) => number | null;
  pool: number[];
}

export interface RadarReading {
  /** 0–100 percentile, ties sharing the midpoint. Null when the board has no score. */
  pct: number | null;
  /** 1-based board rank, ties sharing the top position. Null when missing. */
  rank: number | null;
  /** Size of the board's canonical pool. */
  total: number;
}

function blendOf(model: Model): number | null {
  return typeof model.blend === 'number' && model.blend > 0 ? model.blend : null;
}

function agentOf(model: Model): number | null {
  return scoreFor(model, AGENT_BENCHMARK);
}

function codeOf(model: Model): number | null {
  return breakdownFor(model, AGENT_BENCHMARK)?.code ?? null;
}

function textOf(model: Model): number | null {
  return scoreFor(model, TEXT_BENCHMARK);
}

/** Agent Arena index per blended dollar, the same ratio the value ladder ranks. */
function valueOf(model: Model): number | null {
  const agent = agentOf(model);
  const blend = blendOf(model);
  return agent == null || blend == null ? null : agent / blend;
}

/** Negated price so the shared "higher is better" maths puts cheap models outside. */
function priceOf(model: Model): number | null {
  // A zero blend is a free listing, not a missing price: it belongs at the
  // outer edge of the price axis. Value still needs a positive price to divide.
  return typeof model.blend === 'number' && model.blend >= 0 ? -model.blend : null;
}

function ctxOf(model: Model): number | null {
  return model.ctx > 0 ? model.ctx : null;
}

function pool(get: (model: Model) => number | null): number[] {
  const values: number[] = [];
  for (const model of MODELS) {
    const value = get(model);
    if (value != null && Number.isFinite(value)) values.push(value);
  }
  return values;
}

const RADAR_POOLS = {
  agent: pool(agentOf),
  code: pool(codeOf),
  text: pool(textOf),
  value: pool(valueOf),
  price: pool(priceOf),
  ctx: pool(ctxOf),
} satisfies Record<RadarAxisKey, number[]>;

export const RADAR_AXES: RadarAxis[] = [
  { key: 'agent', labelKey: 'radar.agent', get: agentOf, pool: RADAR_POOLS.agent },
  { key: 'code', labelKey: 'radar.code', get: codeOf, pool: RADAR_POOLS.code },
  { key: 'text', labelKey: 'radar.text', get: textOf, pool: RADAR_POOLS.text },
  { key: 'value', labelKey: 'radar.value', get: valueOf, pool: RADAR_POOLS.value },
  { key: 'price', labelKey: 'radar.price', get: priceOf, pool: RADAR_POOLS.price },
  { key: 'ctx', labelKey: 'radar.ctx', get: ctxOf, pool: RADAR_POOLS.ctx },
];

/** Percentile rank with ties sharing the midpoint, matching the value ladder. */
export function percentileOf(value: number, values: number[]): number {
  if (!values.length) return 0;
  let below = 0;
  let atOrBelow = 0;
  for (const candidate of values) {
    if (candidate < value) below += 1;
    if (candidate <= value) atOrBelow += 1;
  }
  return Math.round((1000 * ((below + atOrBelow) / 2)) / values.length) / 10;
}

/** Competition rank: 1 + the number of models strictly ahead. */
export function ordinalRankOf(value: number, values: number[]): number {
  let rank = 1;
  for (const candidate of values) {
    if (candidate > value) rank += 1;
  }
  return rank;
}

export function radarReading(model: Model, axis: RadarAxis): RadarReading {
  const value = axis.get(model);
  const total = axis.pool.length;
  if (value == null || !Number.isFinite(value)) {
    return { pct: null, rank: null, total };
  }
  return {
    pct: percentileOf(value, axis.pool),
    rank: ordinalRankOf(value, axis.pool),
    total,
  };
}

const AXIS_BY_KEY = Object.fromEntries(
  RADAR_AXES.map((axis) => [axis.key, axis]),
) as Record<RadarAxisKey, RadarAxis>;

/** Reading for one board when the caller has the key but not the axis object. */
export function radarReadingFor(model: Model, key: RadarAxisKey): RadarReading {
  return radarReading(model, AXIS_BY_KEY[key]);
}
