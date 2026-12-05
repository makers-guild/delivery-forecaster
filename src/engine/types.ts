/** One week of history. `start` is the Monday, as an ISO calendar date (YYYY-MM-DD). */
export interface WeekCount {
  start: string;
  count: number;
}

export type EmptySampleReason = 'empty' | 'all-zero';

export interface SampleResult {
  /** Counts of the weeks that will be sampled, in order. */
  sample: number[];
  /** Set when no forecast is possible. */
  emptyReason: EmptySampleReason | null;
  /** Human-readable message for emptyReason, or null. */
  message: string | null;
}
