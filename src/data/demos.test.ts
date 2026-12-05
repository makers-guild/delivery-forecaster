import { describe, expect, it } from 'vitest';
import { DEMO_DATASETS } from './demos.js';
import { healthChecks } from '../engine/health.js';

const get = (id: string) => DEMO_DATASETS.find((d) => d.id === id)!;
const codes = (weeks: number[]) => healthChecks({ sample: weeks, remainingHigh: 10 }).map((w) => w.code);

describe('demo datasets (AC-11, AC-20)', () => {
  it('has three named datasets of whole non-negative numbers', () => {
    expect(DEMO_DATASETS.map((d) => d.name)).toEqual(['Steady Squad', 'Rollercoaster Team', 'New Process Team']);
    for (const d of DEMO_DATASETS) {
      expect(d.weeks.every((w) => Number.isInteger(w) && w >= 0)).toBe(true);
    }
  });
  it('Steady Squad: 20 weeks between 3 and 7, no warnings', () => {
    const w = get('steady-squad').weeks;
    expect(w).toHaveLength(20);
    expect(w.every((x) => x >= 3 && x <= 7)).toBe(true);
    expect(codes(w)).toEqual([]);
  });
  it('Rollercoaster Team: at least 25% zero weeks and warns', () => {
    const w = get('rollercoaster-team').weeks;
    expect(w.filter((x) => x === 0).length / w.length).toBeGreaterThanOrEqual(0.25);
    expect(codes(w)).toContain('many-zero-weeks');
  });
  it('volatility: Rollercoaster is far more variable than Steady Squad (coefficient of variation)', () => {
    const cv = (xs: number[]) => {
      const m = xs.reduce((a, b) => a + b, 0) / xs.length;
      const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
      return sd / m;
    };
    expect(cv(get('steady-squad').weeks)).toBeLessThan(0.5);
    expect(cv(get('rollercoaster-team').weeks)).toBeGreaterThanOrEqual(0.5);
  });
  it('New Process Team: higher after week 10 and warns of process change', () => {
    const w = get('new-process-team').weeks;
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(w.slice(10))).toBeGreaterThan(2 * avg(w.slice(0, 10)));
    expect(codes(w)).toContain('process-change');
  });
});
