import { LABS, MODEL_BY_ID } from '../data';
import {
  AGENT_VIEWS,
  CAPS,
  METRICS,
  PRICE_BANDS,
  type AgentView,
  type MetricKey,
} from './config';
import { dedupeSelection, selectionRef } from './selection';

/** Capability filters accepted from the URL, including `structured` and `open`. */
const CAP_KEYS = [...CAPS.map((cap) => cap.key), 'open'];

const modelById = (id: string) => MODEL_BY_ID.get(id);

export interface HashState {
  metric: MetricKey;
  agentView: AgentView;
  lab: string;
  price: string;
  query: string;
  caps: Set<string>;
  selected: string[];
  measured: boolean;
  refId: string | null;
  compare: boolean;
}

/**
 * Read the shareable view state from the URL hash.
 *
 * Keys are checked with `Object.hasOwn` rather than `in`/property access: a
 * hand-edited or shared hash such as `#m=toString` or `#lab=constructor` would
 * otherwise resolve through the prototype chain and break the whole board.
 */
export function readHashState(params: URLSearchParams): HashState {
  const rawMetric = params.get('m');
  const metric: MetricKey =
    rawMetric === 'deepswe'
      ? 'agent'
      : rawMetric && Object.hasOwn(METRICS, rawMetric)
        ? (rawMetric as MetricKey)
        : 'agent';
  const lab = params.get('lab');
  const price = params.get('p');
  const rawAgentView = params.get('a');
  const agentView: AgentView =
    rawAgentView && (AGENT_VIEWS as string[]).includes(rawAgentView)
      ? (rawAgentView as AgentView)
      : 'overall';
  const selected = dedupeSelection(
    (params.get('sel') || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    modelById,
  );
  const caps = (params.get('caps') || '')
    .split(',')
    .map((key) => key.trim())
    .filter((key) => CAP_KEYS.includes(key));

  return {
    metric,
    agentView,
    lab: lab && Object.hasOwn(LABS, lab) ? lab : 'all',
    price: price && Object.hasOwn(PRICE_BANDS, price) ? price : 'all',
    query: (params.get('q') || '').slice(0, 120),
    caps: new Set(caps),
    selected,
    measured: params.get('meas') === '1',
    refId: selectionRef(selected, params.get('ref'), modelById),
    compare: params.get('cmp') === '1',
  };
}
