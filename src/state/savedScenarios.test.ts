import { describe, expect, it } from 'vitest';
import { simulateA, simulateB } from '../engine/simulate.js';
import { defaultScenario } from './scenario.js';
import {
  LIMIT_MESSAGE,
  STORAGE_KEY,
  deleteScenario,
  loadScenarios,
  renameScenario,
  saveScenario,
} from './savedScenarios.js';

function fakeStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

const resA = simulateA({ sample: [3, 4, 5, 2], startDate: '2026-06-01', seed: 1, remaining: 30, runs: 500 });
const resB = simulateB({ sample: [3, 4, 5, 2], startDate: '2026-06-01', targetDate: '2026-09-01', seed: 1, runs: 500 });

describe('savedScenarios', () => {
  it('saves a scenario with its settings and percentiles, and reloads it', () => {
    const s = fakeStorage();
    const sc = { ...defaultScenario(), seed: 99, scopeLow: 5, scopeHigh: 10 };
    const out = saveScenario('Base', sc, resA, s);
    expect(out.ok).toBe(true);
    const list = loadScenarios(s);
    expect(list).toHaveLength(1);
    expect(list[0]!.name).toBe('Base');
    expect(list[0]!.scenario.seed).toBe(99);
    expect(list[0]!.scenario.scopeHigh).toBe(10);
    expect(list[0]!.percentiles.map((p) => p.percentile)).toEqual([50, 70, 85, 95]);
    expect(list[0]!.question).toBe('A');
  });

  it('refuses a fourth scenario with a message and keeps the first three', () => {
    const s = fakeStorage();
    for (let i = 0; i < 3; i++) expect(saveScenario(`S${i}`, defaultScenario(), resA, s).ok).toBe(true);
    const out = saveScenario('S3', defaultScenario(), resA, s);
    expect(out).toEqual({ ok: false, message: LIMIT_MESSAGE });
    expect(loadScenarios(s).map((x) => x.name)).toEqual(['S0', 'S1', 'S2']);
  });

  it('renames and deletes, and a deleted slot can be reused', () => {
    const s = fakeStorage();
    saveScenario('One', defaultScenario(), resA, s);
    saveScenario('Two', defaultScenario(), resA, s);
    const [one] = loadScenarios(s);
    expect(renameScenario(one!.id, '  Renamed ', s)[0]!.name).toBe('Renamed');
    expect(renameScenario(one!.id, '   ', s)[0]!.name).toBe('Renamed');
    expect(deleteScenario(one!.id, s).map((x) => x.name)).toEqual(['Two']);
    expect(loadScenarios(s).map((x) => x.name)).toEqual(['Two']);
    expect(saveScenario('Three', defaultScenario(), resA, s).ok).toBe(true);
  });

  it('keeps ids unique and can mix A and B', () => {
    const s = fakeStorage();
    saveScenario('A', defaultScenario(), resA, s);
    saveScenario('B', { ...defaultScenario(), question: 'B' }, resB, s);
    const list = loadScenarios(s);
    expect(new Set(list.map((x) => x.id)).size).toBe(2);
    expect(list.map((x) => x.question)).toEqual(['A', 'B']);
  });

  it('refuses to save without a forecast', () => {
    const s = fakeStorage();
    expect(saveScenario('x', defaultScenario(), null, s).ok).toBe(false);
    expect(loadScenarios(s)).toEqual([]);
  });

  it('ignores corrupt storage', () => {
    const s = fakeStorage();
    s.setItem(STORAGE_KEY, '{not json');
    expect(loadScenarios(s)).toEqual([]);
    s.setItem(STORAGE_KEY, JSON.stringify([{ nope: 1 }]));
    expect(loadScenarios(s)).toEqual([]);
  });

  it('stores each scenario with the percentile values of its own result (AC-26)', () => {
    const s = fakeStorage();
    saveScenario('Plan', defaultScenario(), resA, s);
    saveScenario('Plan B', { ...defaultScenario(), question: 'B' }, resB, s);
    const [a, b] = loadScenarios(s);
    const expectedA = [50, 70, 85, 95].map((p) => (resA.rows.find((r) => r.percentile === p)!.value as { weeks: number }).weeks);
    const expectedB = [50, 70, 85, 95].map((p) => resB.rows.find((r) => r.percentile === p)!.value as number);
    expect(a!.percentiles.map((p) => p.value)).toEqual(expectedA);
    expect(b!.percentiles.map((p) => p.value)).toEqual(expectedB);
    expect(a!.percentiles.find((p) => p.percentile === 85)!.date).toBe(
      (resA.rows.find((r) => r.percentile === 85)!.value as { date: string | null }).date,
    );
  });

  it('never loads more than 3 scenarios, even if storage holds more', () => {
    const s = fakeStorage();
    saveScenario('X', defaultScenario(), resA, s);
    const [one] = loadScenarios(s);
    s.setItem(STORAGE_KEY, JSON.stringify([one, one, one, one]));
    expect(loadScenarios(s)).toHaveLength(3);
  });
});
