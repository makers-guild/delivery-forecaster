import { describe, expect, it } from 'vitest';
import { mulberry32, mixSeed, runStreams, randomInt, randomFloat, newSeed } from './prng.js';

const take = (r: () => number, n: number) => Array.from({ length: n }, r);

describe('prng', () => {
  it('is reproducible for the same seed', () => {
    expect(take(mulberry32(42), 20)).toEqual(take(mulberry32(42), 20));
    expect(take(mulberry32(42), 5)).not.toEqual(take(mulberry32(43), 5));
  });
  it('outputs in [0,1)', () => {
    for (const v of take(mulberry32(1), 1000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('mixSeed returns uint32 and varies', () => {
    const a = mixSeed(1, 2, 3);
    expect(Number.isInteger(a) && a >= 0 && a <= 4294967295).toBe(true);
    expect(mixSeed(1, 2, 3)).toBe(a);
    expect(mixSeed(1, 3, 3)).not.toBe(a);
  });
  it('streams are deterministic, independent and per run', () => {
    expect(take(runStreams(7, 0).weeks, 5)).toEqual(take(runStreams(7, 0).weeks, 5));
    expect(take(runStreams(7, 0).weeks, 5)).not.toEqual(take(runStreams(7, 0).ranges, 5));
    expect(take(runStreams(7, 0).weeks, 5)).not.toEqual(take(runStreams(7, 1).weeks, 5));
    const c = runStreams(7, 3);
    take(c.ranges, 50);
    expect(take(c.weeks, 5)).toEqual(take(runStreams(7, 3).weeks, 5));
  });
  it('randomInt and randomFloat respect bounds', () => {
    const r = mulberry32(5);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const v = randomInt(r, 3, 6);
      seen.add(v);
      expect(v >= 3 && v <= 6).toBe(true);
      const f = randomFloat(r, 2, 4);
      expect(f >= 2 && f < 4).toBe(true);
    }
    expect(seen.size).toBe(4);
  });
  it('newSeed is a uint32', () => {
    for (let i = 0; i < 50; i++) {
      const s = newSeed();
      expect(Number.isInteger(s) && s >= 0 && s <= 4294967295).toBe(true);
    }
  });
});
