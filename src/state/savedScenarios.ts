import type { ForecastResult } from '../worker/forecastClient.js';
import type { Question, Scenario } from './scenario.js';

export const STORAGE_KEY = 'delivery-forecaster:saved-scenarios';
export const MAX_SAVED = 3;
export const LIMIT_MESSAGE = 'You can save up to 3 scenarios. Delete one to save another.';
export const SHOWN_PERCENTILES = [50, 70, 85, 95] as const;

export interface SavedPercentile {
  percentile: number;
  /** Question A: weeks to finish. Question B: items completed. */
  value: number;
  /** Question A only: the completion date, or null when capped. */
  date?: string | null;
  capped?: boolean;
}

export interface SavedScenario {
  id: string;
  name: string;
  question: Question;
  /** Full settings, including history, window, scope change and seed. */
  scenario: Scenario;
  percentiles: SavedPercentile[];
}

export type SaveOutcome = { ok: true; list: SavedScenario[] } | { ok: false; message: string };

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function isSaved(x: unknown): x is SavedScenario {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.name === 'string' &&
    (o.question === 'A' || o.question === 'B') &&
    !!o.scenario &&
    typeof o.scenario === 'object' &&
    Array.isArray(o.percentiles)
  );
}

export function loadScenarios(storage?: Storage): SavedScenario[] {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSaved).slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

function write(list: SavedScenario[], storage?: Storage): void {
  const s = getStorage(storage);
  if (!s) return;
  try {
    s.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked: the list still works for this session.
  }
}

/** The 50/70/85/95 values of a result, or null if there is nothing to compare. */
export function percentilesFromResult(result: ForecastResult | null): SavedPercentile[] | null {
  if (!result) return null;
  if (result.kind === 'B' && result.lessThanAWeek) return null;
  const out: SavedPercentile[] = [];
  for (const p of SHOWN_PERCENTILES) {
    const row = result.rows.find((r) => r.percentile === p);
    if (!row) return null;
    if (result.kind === 'A') {
      const v = row.value as { weeks: number; date: string | null; capped: boolean };
      out.push({ percentile: p, value: v.weeks, date: v.date, capped: v.capped });
    } else {
      out.push({ percentile: p, value: row.value as number });
    }
  }
  return out;
}

function newId(list: SavedScenario[]): string {
  let n = Date.now();
  while (list.some((x) => x.id === `s${n}`)) n++;
  return `s${n}`;
}

export function saveScenario(
  name: string,
  scenario: Scenario,
  result: ForecastResult | null,
  storage?: Storage,
): SaveOutcome {
  const list = loadScenarios(storage);
  if (list.length >= MAX_SAVED) return { ok: false, message: LIMIT_MESSAGE };
  const percentiles = percentilesFromResult(result);
  if (!percentiles) return { ok: false, message: 'There is no forecast to save yet.' };
  const trimmed = name.trim() || `Scenario ${list.length + 1}`;
  const entry: SavedScenario = {
    id: newId(list),
    name: trimmed,
    question: scenario.question,
    scenario: JSON.parse(JSON.stringify(scenario)) as Scenario,
    percentiles,
  };
  const next = [...list, entry];
  write(next, storage);
  return { ok: true, list: next };
}

export function renameScenario(id: string, name: string, storage?: Storage): SavedScenario[] {
  const trimmed = name.trim();
  const list = loadScenarios(storage);
  if (!trimmed) return list;
  const next = list.map((x) => (x.id === id ? { ...x, name: trimmed } : x));
  write(next, storage);
  return next;
}

export function deleteScenario(id: string, storage?: Storage): SavedScenario[] {
  const next = loadScenarios(storage).filter((x) => x.id !== id);
  write(next, storage);
  return next;
}
