export const PERCENTILES = [50, 70, 85, 95] as const;

/** Question A: smallest value v such that at least p% of results are <= v. */
export function percentileA(results: ArrayLike<number>, p: number): number {
  const sorted = Float64Array.from(results).sort();
  const need = Math.ceil((p / 100) * sorted.length - 1e-9);
  return sorted[Math.max(need, 1) - 1]!;
}

/** Question B: largest value v such that at least p% of results are >= v. */
export function percentileB(results: ArrayLike<number>, p: number): number {
  const sorted = Float64Array.from(results).sort();
  const need = Math.ceil((p / 100) * sorted.length - 1e-9);
  return sorted[sorted.length - Math.max(need, 1)]!;
}
