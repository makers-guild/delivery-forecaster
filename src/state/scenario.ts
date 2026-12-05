import { DEFAULT_RUNS } from '../engine/simulate.js';
import type { QuestionAInput, QuestionBInput } from '../engine/simulate.js';
import { selectSample } from '../engine/history.js';
import type { SampleResult } from '../engine/types.js';

export interface ScenarioWeek {
  /** ISO date of the Monday. */
  start: string;
  /** Display label, e.g. "3 Mar". */
  label: string;
  count: number;
}

export type Question = 'A' | 'B';

export interface Scenario {
  history: ScenarioWeek[];
  /** Inclusive indexes into history. */
  window: { start: number; end: number };
  /** Excluded week indexes into history. */
  excluded: number[];
  question: Question;
  remainingLow: number;
  remainingHigh: number;
  /** ISO YYYY-MM-DD. */
  startDate: string;
  targetDate: string;
  /** Scope growth in percent; 0/0 means none. */
  scopeLow: number;
  scopeHigh: number;
  seed: number;
  runs: number;
}

export const DEFAULT_SCENARIO: Scenario = {
  history: [],
  window: { start: 0, end: -1 },
  excluded: [],
  question: 'A',
  remainingLow: 30,
  remainingHigh: 30,
  startDate: '2026-01-05',
  targetDate: '2026-03-02',
  scopeLow: 0,
  scopeHigh: 0,
  seed: 12345,
  runs: DEFAULT_RUNS,
};

const TARGET_DAYS = 56;

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
}

/** With `today` (YYYY-MM-DD) the forecast starts then and targets 8 weeks later. Without it, the dates are fixed. */
export function defaultScenario(today?: string): Scenario {
  const dates = today ? { startDate: today, targetDate: addDays(today, TARGET_DAYS) } : {};
  return { ...DEFAULT_SCENARIO, ...dates, history: [], window: { ...DEFAULT_SCENARIO.window }, excluded: [] };
}

export type ScenarioAction =
  | { type: 'set'; patch: Partial<Scenario> }
  | { type: 'setHistory'; history: ScenarioWeek[] }
  | { type: 'setWindow'; start: number; end: number }
  | { type: 'toggleExclude'; index: number }
  | { type: 'replace'; scenario: Scenario };

export function scenarioReducer(state: Scenario, action: ScenarioAction): Scenario {
  switch (action.type) {
    case 'set':
      return { ...state, ...action.patch };
    case 'setHistory':
      // New data: window covers everything, nothing excluded.
      return {
        ...state,
        history: action.history,
        window: { start: 0, end: action.history.length - 1 },
        excluded: [],
      };
    case 'setWindow': {
      const last = state.history.length - 1;
      const start = Math.max(0, Math.min(action.start, last));
      const end = Math.max(start, Math.min(action.end, last));
      return { ...state, window: { start, end } };
    }
    case 'toggleExclude': {
      const has = state.excluded.includes(action.index);
      const excluded = has
        ? state.excluded.filter((i) => i !== action.index)
        : [...state.excluded, action.index].sort((a, b) => a - b);
      return { ...state, excluded };
    }
    case 'replace':
      return action.scenario;
  }
}

export interface EngineSetup extends SampleResult {
  question: Question;
  /** Null when no forecast is possible (see emptyReason/message). */
  input: QuestionAInput | QuestionBInput | null;
}

/** Convert a scenario to engine input. */
export function toEngineInput(s: Scenario): EngineSetup {
  const sampled = selectSample(s.history, s.window, s.excluded);
  const growth = s.scopeLow !== 0 || s.scopeHigh !== 0 ? { low: s.scopeLow, high: s.scopeHigh } : undefined;
  if (sampled.emptyReason) return { ...sampled, question: s.question, input: null };
  const base = { sample: sampled.sample, startDate: s.startDate, seed: s.seed, runs: s.runs, ...(growth ? { growth } : {}) };
  const input: QuestionAInput | QuestionBInput =
    s.question === 'A'
      ? {
          ...base,
          remaining:
            s.remainingLow === s.remainingHigh ? s.remainingLow : { low: s.remainingLow, high: s.remainingHigh },
        }
      : { ...base, targetDate: s.targetDate };
  return { ...sampled, question: s.question, input };
}
