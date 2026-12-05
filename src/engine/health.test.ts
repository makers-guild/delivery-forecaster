import { describe, expect, it } from 'vitest';
import { healthChecks } from './health.js';

const codes = (sample: number[], remainingHigh = 10) =>
  healthChecks({ sample, remainingHigh }).map((w) => w.code);

describe('healthChecks', () => {
  it('warns on 6 weeks (AC-5)', () => {
    expect(codes([5, 5, 5, 5, 5, 5])).toEqual(['little-history']);
  });
  it('no history warning at 8 weeks', () => {
    expect(codes(Array(8).fill(5))).toEqual([]);
  });
  it('detects process change (AC-20)', () => {
    expect(codes([1, 1, 1, 1, 9, 9, 9, 9])).toEqual(['process-change']);
  });
  it('no process change at exactly 40%', () => {
    expect(codes([4, 4, 4, 4, 6, 6, 6, 6])).toEqual([]);
  });
  it('leaves out middle week when odd', () => {
    expect(codes([1, 1, 1, 1, 100, 9, 9, 9, 9])).toContain('process-change');
    expect(codes([5, 5, 5, 5, 0, 5, 5, 5, 5], 1)).toEqual([]);
  });
  it('no process check under 8 weeks', () => {
    expect(codes([1, 1, 9, 9])).toEqual(['little-history']);
  });
  it('warns on many zero weeks (AC-21)', () => {
    expect(codes([0, 5, 5, 5, 0, 5, 5, 5])).toEqual(['many-zero-weeks']);
    expect(codes([0, 5, 5, 5, 5, 5, 5, 5])).toEqual([]);
  });
  it('warns on very large backlog (AC-22)', () => {
    expect(codes(Array(8).fill(5), 121)).toEqual(['large-backlog']);
    expect(codes(Array(8).fill(5), 120)).toEqual([]);
  });
  it('handles empty sample', () => {
    expect(codes([])).toEqual([]);
  });
});
