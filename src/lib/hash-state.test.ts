import { describe, expect, it } from 'vitest';
import { readHashState } from './hash-state';

const parse = (hash: string) => readHashState(new URLSearchParams(hash.replace(/^#/, '')));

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
