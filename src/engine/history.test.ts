import { describe, expect, it } from 'vitest';
import { bucketDates, historyFromCounts, selectSample, weekStart } from './history.js';

describe('weekStart', () => {
  it('returns the Monday', () => {
    expect(weekStart('2026-03-02')).toBe('2026-03-02'); // Monday
    expect(weekStart('2026-03-08')).toBe('2026-03-02'); // Sunday
    expect(weekStart('2026-03-04')).toBe('2026-03-02');
    expect(weekStart('2026-01-01')).toBe('2025-12-29');
  });
  it('rejects invalid dates', () => {
    expect(() => weekStart('2026-02-30')).toThrow();
  });
});

describe('bucketDates (AC-4)', () => {
  it('counts rows per week and fills gaps with 0', () => {
    const dates = ['2026-03-02', '2026-03-06', '2026-03-08', '2026-03-23'];
    expect(bucketDates(dates, '2026-06-01')).toEqual([
      { start: '2026-03-02', count: 3 },
      { start: '2026-03-09', count: 0 },
      { start: '2026-03-16', count: 0 },
      { start: '2026-03-23', count: 1 },
    ]);
  });
  it('drops the week containing today', () => {
    const dates = ['2026-03-02', '2026-03-10', '2026-03-12'];
    const r = bucketDates(dates, '2026-03-11');
    expect(r).toEqual([{ start: '2026-03-02', count: 1 }]);
  });
  it('handles 300 rows', () => {
    const dates: string[] = [];
    for (let i = 0; i < 300; i++) dates.push(i % 2 ? '2026-01-05' : '2026-01-14');
    expect(bucketDates(dates, '2026-12-01')).toEqual([
      { start: '2026-01-05', count: 150 },
      { start: '2026-01-12', count: 150 },
    ]);
  });
  it('returns empty for no dates', () => {
    expect(bucketDates([], '2026-01-01')).toEqual([]);
  });
});

describe('historyFromCounts', () => {
  it('assigns consecutive Mondays', () => {
    expect(historyFromCounts([1, 2], '2026-03-04')).toEqual([
      { start: '2026-03-02', count: 1 },
      { start: '2026-03-09', count: 2 },
    ]);
  });
});

describe('selectSample (AC-13, AC-14)', () => {
  const h = historyFromCounts([1, 2, 3, 4, 5], '2026-03-02');
  it('samples only weeks in the window', () => {
    expect(selectSample(h, { start: 1, end: 3 }).sample).toEqual([2, 3, 4]);
  });
  it('omits excluded weeks', () => {
    expect(selectSample(h, { start: 0, end: 4 }, new Set([1, 4])).sample).toEqual([1, 3, 4]);
  });
  it('reports empty sample', () => {
    const r = selectSample(h, { start: 2, end: 2 }, new Set([2]));
    expect(r.emptyReason).toBe('empty');
    expect(r.message).toBeTruthy();
    expect(selectSample([], { start: 0, end: 0 }).emptyReason).toBe('empty');
  });
  it('reports all zeros', () => {
    const z = historyFromCounts([0, 0, 4], '2026-03-02');
    const r = selectSample(z, { start: 0, end: 1 });
    expect(r.emptyReason).toBe('all-zero');
    expect(selectSample(z, { start: 0, end: 2 }).emptyReason).toBeNull();
  });
});
