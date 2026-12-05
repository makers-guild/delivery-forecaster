import { randomInt, runStreams } from './prng.js';
import { PERCENTILES, percentileA, percentileB } from './percentiles.js';

export const DEFAULT_RUNS = 10000;
export const MAX_WEEKS = 1000;
/** Weeks value used for a run that hit the cap ("more than 1,000 weeks"). */
export const CAPPED = MAX_WEEKS + 1;
const EPS = 1e-9;

export interface Range {
  low: number;
  high: number;
}

export interface BaseInput {
  /** Weekly counts in the sample. */
  sample: number[];
  /** Start date, ISO YYYY-MM-DD. */
  startDate: string;
  seed: number;
  runs?: number;
  /** Scope growth in percent, e.g. {low:10, high:20}. */
  growth?: Range;
}

export interface QuestionAInput extends BaseInput {
  remaining: number | Range;
}
export interface QuestionBInput extends BaseInput {
  targetDate: string;
}

export interface PercentileRow<T> {
  percentile: number;
  value: T;
}

export interface ResultA {
  kind: 'A';
  /** Weeks per run (CAPPED if cap reached). */
  results: Int32Array;
  rows: PercentileRow<{ weeks: number; date: string | null; capped: boolean }>[];
}
export interface ResultB {
  kind: 'B';
  weeks: number;
  /** True when the target date is less than a week after the start. */
  lessThanAWeek: boolean;
  results: Int32Array;
  rows: PercentileRow<number>[];
}

function parseIso(s: string): number {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

export function addDays(iso: string, days: number): string {
  return new Date(parseIso(iso) + days * 86400000).toISOString().slice(0, 10);
}

/** start + 7n days. */
export function weeksToDate(start: string, n: number): string {
  return addDays(start, 7 * n);
}

export function wholeWeeksBetween(start: string, target: string): number {
  return Math.max(0, Math.floor((parseIso(target) - parseIso(start)) / 86400000 / 7));
}

function growthFactor(rng: () => number, g?: Range): number {
  // Always draw so the stream stays aligned whether or not growth is set.
  const u = rng();
  if (!g) return 1;
  return 1 + (g.low + u * (g.high - g.low)) / 100;
}

export function simulateA(input: QuestionAInput): ResultA {
  const { sample, seed, startDate } = input;
  const runs = input.runs ?? DEFAULT_RUNS;
  const rem =
    typeof input.remaining === 'number' ? { low: input.remaining, high: input.remaining } : input.remaining;
  const results = new Int32Array(runs);
  const len = sample.length;
  for (let r = 0; r < runs; r++) {
    const { weeks, ranges } = runStreams(seed, r);
    const n = randomInt(ranges, rem.low, rem.high);
    const target = Math.ceil(n * growthFactor(ranges, input.growth) - EPS);
    let done = 0;
    let w = 0;
    while (done < target && w < MAX_WEEKS) {
      done += sample[Math.floor(weeks() * len)]!;
      w++;
    }
    results[r] = done >= target ? w : CAPPED;
  }
  const rows = PERCENTILES.map((p) => {
    const weeks = percentileA(results, p);
    const capped = weeks > MAX_WEEKS;
    return { percentile: p, value: { weeks, capped, date: capped ? null : weeksToDate(startDate, weeks) } };
  });
  return { kind: 'A', results, rows };
}

export function simulateB(input: QuestionBInput): ResultB {
  const { sample, seed } = input;
  const runs = input.runs ?? DEFAULT_RUNS;
  const weeksN = wholeWeeksBetween(input.startDate, input.targetDate);
  const results = new Int32Array(runs);
  const len = sample.length;
  for (let r = 0; r < runs; r++) {
    const { weeks, ranges } = runStreams(seed, r);
    let total = 0;
    for (let w = 0; w < weeksN; w++) total += sample[Math.floor(weeks() * len)]!;
    results[r] = Math.floor(total / growthFactor(ranges, input.growth) + EPS);
  }
  const rows = PERCENTILES.map((p) => ({ percentile: p, value: percentileB(results, p) }));
  return { kind: 'B', weeks: weeksN, lessThanAWeek: weeksN === 0, results, rows };
}
