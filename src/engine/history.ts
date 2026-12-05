import type { SampleResult, WeekCount } from './types.js';

const DAY_MS = 86_400_000;

/** Parse YYYY-MM-DD to a UTC day number (days since epoch). No time zones involved. */
function toDayNumber(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Invalid date: ${iso}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    throw new Error(`Invalid date: ${iso}`);
  }
  return Math.round(ms / DAY_MS);
}

function fromDayNumber(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

/** Monday on or before the given ISO date. */
export function weekStart(iso: string): string {
  const n = toDayNumber(iso);
  // Day 0 (1970-01-01) was a Thursday; Monday-based index = (n + 3) mod 7.
  const dow = (((n + 3) % 7) + 7) % 7;
  return fromDayNumber(n - dow);
}

/**
 * Bucket completion dates (ISO calendar dates) into Monday-start weeks.
 * Weeks between the first and last completion with nothing finished are 0.
 * The week containing `today` is dropped. Each date is one completed item.
 */
export function bucketDates(dates: string[], today: string): WeekCount[] {
  if (dates.length === 0) return [];
  const counts = new Map<number, number>();
  for (const d of dates) {
    const w = toDayNumber(weekStart(d));
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const keys = [...counts.keys()];
  const first = Math.min(...keys);
  const last = Math.max(...keys);
  const todayWeek = toDayNumber(weekStart(today));
  const weeks: WeekCount[] = [];
  for (let w = first; w <= last; w += 7) {
    if (w === todayWeek) continue;
    weeks.push({ start: fromDayNumber(w), count: counts.get(w) ?? 0 });
  }
  return weeks;
}

/** Build a history from typed weekly counts, oldest first, ending at `firstWeekStart` + n weeks. */
export function historyFromCounts(counts: number[], firstWeekStart: string): WeekCount[] {
  const first = toDayNumber(weekStart(firstWeekStart));
  return counts.map((count, i) => ({ start: fromDayNumber(first + i * 7), count }));
}

/**
 * Apply a window [start, end] (inclusive indexes into history) and a set of
 * excluded week indexes (into history) to produce the sample.
 */
export function selectSample(
  history: WeekCount[],
  window: { start: number; end: number },
  excluded: ReadonlySet<number> | number[] = new Set<number>(),
): SampleResult {
  const ex = excluded instanceof Set ? excluded : new Set(excluded);
  const lo = Math.max(0, window.start);
  const hi = Math.min(history.length - 1, window.end);
  const sample: number[] = [];
  for (let i = lo; i <= hi; i++) {
    if (!ex.has(i)) sample.push(history[i]!.count);
  }
  if (sample.length === 0) {
    return {
      sample,
      emptyReason: 'empty',
      message: 'No weeks are selected, so there is nothing to forecast from. Widen the window or include some weeks.',
    };
  }
  if (sample.every((c) => c === 0)) {
    return {
      sample,
      emptyReason: 'all-zero',
      message: 'Every selected week finished 0 items, so no forecast is possible. Choose weeks with completed work.',
    };
  }
  return { sample, emptyReason: null, message: null };
}
