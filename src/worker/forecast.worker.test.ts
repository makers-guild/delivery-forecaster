import { describe, it, expect, afterEach, vi } from 'vitest';
import { handleRequest } from './forecast.worker.js';
import type { ForecastRequest, ForecastResponse } from './forecast.worker.js';
import { DEFAULT_RUNS } from '../engine/simulate.js';
import type { QuestionAInput } from '../engine/simulate.js';
import { defaultScenario, toEngineInput } from '../state/scenario.js';
import type { ScenarioWeek } from '../state/scenario.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

function weeks(n: number): ScenarioWeek[] {
  return Array.from({ length: n }, (_, i) => ({
    start: new Date(Date.UTC(2026, 0, 5 + 7 * i)).toISOString().slice(0, 10),
    label: `w${i}`,
    count: 3 + (i % 5),
  }));
}

describe('forecast worker handleRequest', () => {
  it('AC-18: default settings run 10,000 simulations and return one result per run', () => {
    const setup = toEngineInput({ ...defaultScenario(), history: weeks(20), window: { start: 0, end: 19 } });
    expect(setup.input).not.toBeNull();
    expect(setup.input!.runs).toBe(DEFAULT_RUNS);
    const res = handleRequest({ id: 1, question: 'A', input: setup.input as QuestionAInput });
    expect(res.ok).toBe(true);
    if (!res.ok || res.result.kind !== 'A') throw new Error('expected a Question A result');
    expect(res.result.results.length).toBe(10000);
  });

  it('AC-7: 10,000 runs finish well inside one second in the engine', () => {
    const input: QuestionAInput = {
      sample: weeks(20).map((w) => w.count),
      startDate: '2026-01-05',
      seed: 42,
      remaining: { low: 150, high: 200 },
      growth: { low: 10, high: 20 },
      runs: DEFAULT_RUNS,
    };
    const t0 = performance.now();
    const res = handleRequest({ id: 2, question: 'A', input });
    const elapsed = performance.now() - t0;
    expect(res.ok).toBe(true);
    expect(elapsed).toBeLessThan(1000);
  });

  it('echoes the request id on success', () => {
    const input: QuestionAInput = { sample: [5], startDate: '2026-01-05', seed: 1, remaining: 50, runs: 10 };
    const res = handleRequest({ id: 77, question: 'A', input });
    expect(res.id).toBe(77);
    expect(res.ok).toBe(true);
  });

  it('returns ok:false with the error message for a malformed request', () => {
    const res = handleRequest({ id: 9, question: 'A', input: undefined as unknown as QuestionAInput });
    expect(res.id).toBe(9);
    expect(res.ok).toBe(false);
    if (res.ok) throw new Error('expected an error');
    expect(typeof res.error).toBe('string');
    expect(res.error.length).toBeGreaterThan(0);
  });
});

describe('forecast worker message wiring', () => {
  it('answers a posted request with postMessage', async () => {
    const posted: ForecastResponse[] = [];
    vi.stubGlobal('postMessage', (m: ForecastResponse) => posted.push(m));
    // Importing the module attaches onmessage when there is no `document` (Node, as in a worker).
    await import('./forecast.worker.js');
    const handler = (globalThis as unknown as { onmessage: (e: { data: ForecastRequest }) => void }).onmessage;
    expect(typeof handler).toBe('function');
    handler({ data: { id: 5, question: 'B', input: { sample: [4], startDate: '2026-01-05', targetDate: '2026-01-26', seed: 3, runs: 10 } } });
    expect(posted.length).toBe(1);
    expect(posted[0]!.id).toBe(5);
    expect(posted[0]!.ok).toBe(true);
  });
});
