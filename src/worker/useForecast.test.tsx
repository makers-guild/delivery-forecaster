// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useForecast } from './useForecast.js';
import { handleRequest } from './forecast.worker.js';
import type { ForecastRunner } from './forecastClient.js';
import { defaultScenario } from '../state/scenario.js';
import type { Scenario } from '../state/scenario.js';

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

describe('useForecast', () => {
  it('runs the stand-in runner and returns a result', async () => {
    const { result } = renderHook(() => useForecast(scenario(), standIn));
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.result?.kind).toBe('A');
  });

  it('is deterministic for a fixed seed', async () => {
    const a = renderHook(() => useForecast(scenario(), standIn));
    const b = renderHook(() => useForecast(scenario(), standIn));
    await waitFor(() => expect(a.result.current.status).toBe('done'));
    await waitFor(() => expect(b.result.current.status).toBe('done'));
    expect(a.result.current.result?.rows).toEqual(b.result.current.result?.rows);
  });

  it('reports a message when there is no usable history', () => {
    const { result } = renderHook(() => useForecast(scenario({ history: [], window: { start: 0, end: -1 } }), standIn));
    expect(result.current.status).toBe('idle');
    expect(result.current.message).toBeTruthy();
  });

  it('ignores a stale result (null) from the runner', async () => {
    const stale: ForecastRunner = { run: () => Promise.resolve(null), dispose: () => {} };
    const { result } = renderHook(() => useForecast(scenario(), stale));
    await new Promise((r) => setTimeout(r, 10));
    expect(result.current.status).toBe('running');
    expect(result.current.result).toBeNull();
  });

  it('surfaces runner errors', async () => {
    const bad: ForecastRunner = { run: () => Promise.reject(new Error('boom')), dispose: () => {} };
    const { result } = renderHook(() => useForecast(scenario(), bad));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.message).toBe('boom');
  });

  it('recomputes for Question B', async () => {
    const { result } = renderHook(() => useForecast(scenario({ question: 'B' }), standIn));
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.result?.kind).toBe('B');
  });
});
