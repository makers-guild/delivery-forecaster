import { useEffect, useMemo, useState } from 'react';
import { toEngineInput } from '../state/scenario.js';
import type { Scenario } from '../state/scenario.js';
import { createWorkerRunner } from './forecastClient.js';
import type { ForecastResult, ForecastRunner } from './forecastClient.js';

export interface ForecastState {
  status: 'idle' | 'running' | 'done' | 'error';
  result: ForecastResult | null;
  /** Why no forecast is possible (empty history), or an engine error. */
  message: string | null;
}

const IDLE: ForecastState = { status: 'idle', result: null, message: null };

/**
 * Runs the forecast for a scenario whenever it changes.
 * Pass `runner` to inject a stand-in (jsdom has no Web Worker).
 */
export function useForecast(scenario: Scenario, runner?: ForecastRunner): ForecastState {
  const [state, setState] = useState<ForecastState>(IDLE);
  const setup = useMemo(() => toEngineInput(scenario), [scenario]);

  useEffect(() => {
    if (!setup.input) {
      setState({ status: 'idle', result: null, message: setup.message });
      return undefined;
    }
    const input = setup.input;
    let active = true;
    const r = runner ?? getDefaultRunner();
    setState((s) => ({ status: 'running', result: s.result, message: null }));
    r.run({ question: setup.question, input }).then(
      (result) => {
        if (!active || result === null) return;
        setState({ status: 'done', result, message: null });
      },
      (err: unknown) => {
        if (!active) return;
        setState({ status: 'error', result: null, message: err instanceof Error ? err.message : String(err) });
      },
    );
    return () => {
      active = false;
    };
  }, [setup, runner]);

  return state;
}

let defaultRunner: ForecastRunner | null = null;
function getDefaultRunner(): ForecastRunner {
  defaultRunner ??= createWorkerRunner();
  return defaultRunner;
}
