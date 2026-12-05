import { describe, expect, it } from 'vitest';
import { percentileA, percentileB } from './percentiles.js';

const data = Array.from({ length: 100 }, (_, i) => i + 1);
describe('percentiles', () => {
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
  });
});
