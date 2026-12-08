import { describe, expect, it } from 'vitest';
import { readHashState, stateToParams, type HashInput } from './hash-state';

const parse = (hash: string) => readHashState(new URLSearchParams(hash.replace(/^#/, '')));

const emptyState: HashInput = {
  metric: 'agent',
  agentView: 'overall',
  lab: 'all',
  price: 'all',
  query: '',
  caps: new Set(),
  selected: [],
  measured: false,
  refId: null,
  compare: false,
};

describe('readHashState', () => {
  it('ignores prototype-chain keys and falls back to defaults', () => {
    const state = parse('#m=toString&lab=constructor&p=constructor');
    expect(state.metric).toBe('agent');
    expect(state.lab).toBe('all');
    expect(state.price).toBe('all');
  });

  it('keeps the structured capability filter from the URL', () => {
    expect([...parse('#caps=structured,open').caps]).toEqual(['structured', 'open']);
    expect([...parse('#caps= reasoning , tool ,, structured ').caps]).toEqual([
      'reasoning',
      'tool',
      'structured',
    ]);
  });

  it('falls back for unknown labs and price bands', () => {
    expect(parse('#lab=not-a-lab&p=not-a-band').lab).toBe('all');
    expect(parse('#lab=not-a-lab&p=not-a-band').price).toBe('all');
  });

  it('truncates the query to 120 characters', () => {
    expect(parse(`#q=${'a'.repeat(200)}`).query).toHaveLength(120);
    expect(parse('#q=hello').query).toBe('hello');
  });

  it('keeps every existing field', () => {
    const state = parse(
      '#m=value&a=code&lab=openai&p=mid&q=gpt&caps=reasoning&meas=1&sel=openai/gpt-6-luna&ref=openai/gpt-6-luna&cmp=1',
    );
    expect(state.metric).toBe('value');
    expect(state.agentView).toBe('code');
    expect(state.lab).toBe('openai');
    expect(state.price).toBe('mid');
    expect(state.query).toBe('gpt');
    expect(state.caps.has('reasoning')).toBe(true);
    expect(state.measured).toBe(true);
    expect(state.selected).toEqual(['openai/gpt-6-luna']);
    expect(state.refId).toBe('openai/gpt-6-luna');
    expect(state.compare).toBe(true);
  });

  it('maps the legacy deepswe metric to the agent ladder', () => {
    expect(parse('#m=deepswe').metric).toBe('agent');
  });
});

describe('stateToParams', () => {
  it('truncates the query to 120 characters', () => {
    const params = stateToParams({ ...emptyState, query: 'a'.repeat(130) });
    expect(params.get('q')).toHaveLength(120);
  });

  it('round-trips every shareable field', () => {
    const state: HashInput = {
      ...emptyState,
      metric: 'value',
      lab: 'openai',
      price: 'mid',
      query: 'gpt',
      caps: new Set(['reasoning', 'structured']),
      selected: ['openai/gpt-6-luna', 'anthropic/claude-opus-5-5'],
      measured: true,
      refId: 'openai/gpt-6-luna',
      compare: true,
    };
    const parsed = readHashState(stateToParams(state));
    expect(parsed.metric).toBe('value');
    expect(parsed.lab).toBe('openai');
    expect(parsed.price).toBe('mid');
    expect(parsed.query).toBe('gpt');
    expect([...parsed.caps].sort()).toEqual(['reasoning', 'structured']);
    expect(parsed.selected).toEqual(['openai/gpt-6-luna', 'anthropic/claude-opus-5-5']);
    expect(parsed.measured).toBe(true);
    expect(parsed.refId).toBe('openai/gpt-6-luna');
    expect(parsed.compare).toBe(true);
  });

  it('writes the agent view only on the agent ladder', () => {
    const parsed = readHashState(stateToParams({ ...emptyState, agentView: 'code' }));
    expect(parsed.agentView).toBe('code');
    expect(parsed.metric).toBe('agent');
  });

  it('writes no parameters for the default state', () => {
    expect(stateToParams(emptyState).toString()).toBe('');
  });

  it('pins the language only when it differs from the browser', () => {
    expect(
      stateToParams({ ...emptyState, locale: 'zh', browserLocale: 'en' }).get('lang'),
    ).toBe('zh');
    expect(
      stateToParams({ ...emptyState, locale: 'zh', browserLocale: 'zh' }).get('lang'),
    ).toBeNull();
  });
});
