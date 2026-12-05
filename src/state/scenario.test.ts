import { describe, expect, it } from 'vitest';
import { defaultScenario, scenarioReducer, toEngineInput, type Scenario } from './scenario.js';

const hist = [3, 5, 0, 4, 6].map((count, i) => ({ start: `2026-01-${String(5 + i * 7).padStart(2, '0')}`, label: `W${i}`, count }));
function withHistory(): Scenario {
  return scenarioReducer(defaultScenario(), { type: 'setHistory', history: hist });
}

describe('scenario reducer', () => {
  it('has sensible defaults', () => {
    const s = defaultScenario();
    expect(s.runs).toBe(10000);
    expect(s.question).toBe('A');
  });
  it('setHistory resets window and exclusions', () => {
    const s = withHistory();
    expect(s.window).toEqual({ start: 0, end: 4 });
    expect(s.excluded).toEqual([]);
  });
  it('clamps the window', () => {
    const s = scenarioReducer(withHistory(), { type: 'setWindow', start: -3, end: 99 });
    expect(s.window).toEqual({ start: 0, end: 4 });
  });
  it('toggles exclusions', () => {
    let s = scenarioReducer(withHistory(), { type: 'toggleExclude', index: 2 });
    expect(s.excluded).toEqual([2]);
    s = scenarioReducer(s, { type: 'toggleExclude', index: 2 });
    expect(s.excluded).toEqual([]);
  });
  it('set patches fields', () => {
    expect(scenarioReducer(defaultScenario(), { type: 'set', patch: { seed: 9 } }).seed).toBe(9);
  });
});

describe('toEngineInput', () => {
  it('builds question A input with windowed, non-excluded sample', () => {
    let s = withHistory();
    s = scenarioReducer(s, { type: 'setWindow', start: 1, end: 4 });
    s = scenarioReducer(s, { type: 'toggleExclude', index: 2 });
    s = scenarioReducer(s, { type: 'set', patch: { remainingLow: 10, remainingHigh: 20, scopeLow: 10, scopeHigh: 20 } });
    const e = toEngineInput(s);
    expect(e.sample).toEqual([5, 4, 6]);
    expect(e.input).toMatchObject({ remaining: { low: 10, high: 20 }, growth: { low: 10, high: 20 }, seed: s.seed });
  });
  it('uses a single number and no growth when possible', () => {
    const e = toEngineInput(withHistory());
    expect(e.input).toMatchObject({ remaining: 30 });
    expect(e.input).not.toHaveProperty('growth');
  });
  it('builds question B input', () => {
    const e = toEngineInput(scenarioReducer(withHistory(), { type: 'set', patch: { question: 'B' } }));
    expect(e.input).toMatchObject({ targetDate: '2026-03-02' });
  });
  it('returns null input when no forecast is possible', () => {
    const e = toEngineInput(defaultScenario());
    expect(e.input).toBeNull();
    expect(e.message).toBeTruthy();
  });
});
