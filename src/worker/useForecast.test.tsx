// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useForecast } from './useForecast.js';
import { handleRequest } from './forecast.worker.js';
import type { ForecastResult, ForecastRunner } from './forecastClient.js';
import { defaultScenario, toEngineInput } from '../state/scenario.js';
import type { Scenario, ScenarioWeek } from '../state/scenario.js';
import { DEFAULT_RUNS, simulateA } from '../engine/simulate.js';

/** Synchronous stand-in: runs the engine in-process, as the worker would. */
const standIn: ForecastRunner = {
  run: (job) => {
    const res = handleRequest({ id: 1, ...job } as Parameters<typeof handleRequest>[0]);
    return res.ok ? Promise.resolve(res.result) : Promise.reject(new Error(res.error));
  },
  dispose: () => {},
};

function scenario(patch: Partial<Scenario> = {}): Scenario {
  const history = [3, 5, 4, 6].map((count, i) => ({ start: `2026-01-${String(5 + 7 * i).padStart(2, '0')}`, label: `w${i}`, count }));
  return { ...defaultScenario(), history, window: { start: 0, end: 3 }, runs: 200, ...patch };
}

function weeks(n: number): ScenarioWeek[] {
  return Array.from({ length: n }, (_, i) => ({
    start: new Date(Date.UTC(2026, 0, 5 + 7 * i)).toISOString().slice(0, 10),
    label: `w${i}`,
    count: 3 + (i % 5),
  }));
}

/*
 * Note: each scenario is built once, outside the hook callback, and passed in as a prop.
 * Building it inside the callback gives the hook a new object on every render, which
 * re-runs the effect and loops forever.
 */
function renderForecast(s: Scenario, runner: ForecastRunner) {
  return renderHook(({ s: current }: { s: Scenario }) => useForecast(current, runner), {
    initialProps: { s },
  });
}

describe('useForecast', () => {
  it('runs the stand-in runner and returns a result', async () => {
    const { result } = renderForecast(scenario(), standIn);
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.result?.kind).toBe('A');
  });

  it('is deterministic for a fixed seed', async () => {
    const a = renderForecast(scenario(), standIn);
    const b = renderForecast(scenario(), standIn);
    await waitFor(() => expect(a.result.current.status).toBe('done'));
    await waitFor(() => expect(b.result.current.status).toBe('done'));
    expect(a.result.current.result?.rows).toEqual(b.result.current.result?.rows);
  });

  it('reports a message when there is no usable history', () => {
    const { result } = renderForecast(scenario({ history: [], window: { start: 0, end: -1 } }), standIn);
    expect(result.current.status).toBe('idle');
    expect(result.current.message).toBeTruthy();
  });

  it('ignores a stale result (null) from the runner', async () => {
    const stale: ForecastRunner = { run: () => Promise.resolve(null), dispose: () => {} };
    const { result } = renderForecast(scenario(), stale);
    await new Promise((r) => setTimeout(r, 10));
    expect(result.current.status).toBe('running');
    expect(result.current.result).toBeNull();
  });

  it('surfaces runner errors', async () => {
    const bad: ForecastRunner = { run: () => Promise.reject(new Error('boom')), dispose: () => {} };
    const { result } = renderForecast(scenario(), bad);
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.message).toBe('boom');
  });

  it('recomputes for Question B', async () => {
    const { result } = renderForecast(scenario({ question: 'B' }), standIn);
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.result?.kind).toBe('B');
  });

  it('AC-18: default settings make 10,000 runs, one result per run', async () => {
    const s = scenario({ history: weeks(20), window: { start: 0, end: 19 }, runs: DEFAULT_RUNS });
    const { result } = renderForecast(s, standIn);
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.result?.kind).toBe('A');
    expect(result.current.result?.results.length).toBe(DEFAULT_RUNS);
  });

  it('recomputes when the scenario changes, and shows the new result', async () => {
    const first = scenario({ remainingLow: 30, remainingHigh: 30 });
    const second = scenario({ remainingLow: 90, remainingHigh: 90 });
    const { result, rerender } = renderForecast(first, standIn);
    await waitFor(() => expect(result.current.status).toBe('done'));
    rerender({ s: second });
    await waitFor(() => expect(result.current.status).toBe('done'));
    const setup = toEngineInput(second);
    const expected = simulateA(setup.input as Parameters<typeof simulateA>[0]);
    expect(result.current.result?.rows).toEqual(expected.rows);
  });

  it('drops a stale result that arrives after a newer run has started', async () => {
    // Deferred runner: each call's promise is resolved by hand, so the order is controlled.
    const resolvers: Array<(r: ForecastResult | null) => void> = [];
    const deferred: ForecastRunner = {
      run: () => new Promise<ForecastResult | null>((res) => resolvers.push(res)),
      dispose: () => {},
    };
    const oldS = scenario({ remainingLow: 30, remainingHigh: 30 });
    const newS = scenario({ remainingLow: 90, remainingHigh: 90 });
    const { result, rerender } = renderForecast(oldS, deferred);
    rerender({ s: newS });
    expect(resolvers.length).toBe(2);

    const resultFor = (s: Scenario) =>
      handleRequest({ id: 1, question: 'A', input: toEngineInput(s).input as Parameters<typeof simulateA>[0] });
    const newRes = resultFor(newS);
    const oldRes = resultFor(oldS);
    if (!newRes.ok || !oldRes.ok) throw new Error('engine failed in test setup');

    resolvers[1]!(newRes.result);
    await waitFor(() => expect(result.current.status).toBe('done'));
    // The superseded run finishes last; it must not overwrite the newer result.
    resolvers[0]!(oldRes.result);
    await new Promise((r) => setTimeout(r, 10));
    expect(result.current.result).toBe(newRes.result);
    expect(result.current.result?.rows).toEqual(newRes.result.rows);
  });
});
