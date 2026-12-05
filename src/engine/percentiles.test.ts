import { describe, expect, it } from 'vitest';
import { PERCENTILES, percentileA, percentileB } from './percentiles.js';
import { mulberry32 } from './prng.js';

const data = Array.from({ length: 100 }, (_, i) => i + 1);

const countWhere = (xs: ArrayLike<number>, pred: (x: number) => boolean) => {
  let c = 0;
  for (let i = 0; i < xs.length; i++) if (pred(xs[i]!)) c++;
  return c;
};

describe('percentiles', () => {
  it('uses the 50 / 70 / 85 / 95 rows from METHOD.md', () => {
    expect([...PERCENTILES]).toEqual([50, 70, 85, 95]);
  });

  it('A: smallest value with at least p% at or below', () => {
    expect(percentileA(data, 50)).toBe(50);
    expect(percentileA(data, 85)).toBe(85);
    expect(percentileA(data, 95)).toBe(95);
  });

  it('B: largest value with at least p% at or above', () => {
    expect(percentileB(data, 50)).toBe(51);
    expect(percentileB(data, 85)).toBe(16);
    expect(percentileB(data, 95)).toBe(6);
  });

  it('handles unsorted input', () => {
    expect(percentileA([3, 1, 2, 5, 4], 70)).toBe(4);
    // 70% of 5 is 3.5, so 4 results must be at or above the value: 2 qualifies (2,3,4,5), 3 does not.
    expect(percentileB([3, 1, 2, 5, 4], 70)).toBe(2);
  });

  it('does not modify the input array', () => {
    const xs = [5, 1, 4];
    percentileA(xs, 50);
    percentileB(xs, 50);
    expect(xs).toEqual([5, 1, 4]);
  });

  it('a single result is every percentile', () => {
    for (const p of PERCENTILES) {
      expect(percentileA([7], p)).toBe(7);
      expect(percentileB([7], p)).toBe(7);
    }
  });

  it('A is non-decreasing and B non-increasing as p rises', () => {
    const rng = mulberry32(17);
    const xs = Array.from({ length: 500 }, () => Math.floor(rng() * 60));
    const a = PERCENTILES.map((p) => percentileA(xs, p));
    const b = PERCENTILES.map((p) => percentileB(xs, p));
    expect(a).toEqual([...a].sort((x, y) => x - y));
    expect(b).toEqual([...b].sort((x, y) => y - x));
  });

  it('definition holds on a seeded sample (ties included)', () => {
    const rng = mulberry32(2026);
    const xs = Array.from({ length: 10000 }, () => Math.floor(rng() * 40));
    const n = xs.length;
    for (const p of PERCENTILES) {
      const threshold = (p / 100) * n;
      const a = percentileA(xs, p);
      expect(countWhere(xs, (x) => x <= a)).toBeGreaterThanOrEqual(threshold - 1e-9);
      expect(countWhere(xs, (x) => x < a)).toBeLessThan(threshold);

      const b = percentileB(xs, p);
      expect(countWhere(xs, (x) => x >= b)).toBeGreaterThanOrEqual(threshold - 1e-9);
      expect(countWhere(xs, (x) => x > b)).toBeLessThan(threshold);
    }
  });
});
