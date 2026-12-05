export type HealthWarningCode = 'little-history' | 'process-change' | 'many-zero-weeks' | 'large-backlog';

export interface HealthWarning {
  code: HealthWarningCode;
  severity: 'warning';
  message: string;
}

export interface HealthInput {
  /** Weekly counts of the sampled weeks. */
  sample: number[];
  /** Remaining items; the high end when a range. */
  remainingHigh: number;
}

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Gentle warnings per docs/METHOD.md. Never blocks a forecast. */
export function healthChecks({ sample, remainingHigh }: HealthInput): HealthWarning[] {
  const out: HealthWarning[] = [];
  const n = sample.length;
  if (n === 0) return out;
  if (n < 8) {
    out.push({
      code: 'little-history',
      severity: 'warning',
      message: `Not much history: only ${n} week${n === 1 ? '' : 's'} in the sample. Treat the forecast with extra care.`,
    });
  } else {
    const half = Math.floor(n / 2);
    const first = sample.slice(0, half);
    const second = sample.slice(n - half);
    const overall = mean(sample);
    if (Math.abs(mean(first) - mean(second)) > 0.4 * overall) {
      out.push({
        code: 'process-change',
        severity: 'warning',
        message: 'The process may have changed: the first and second halves of the history differ a lot.',
      });
    }
  }
  const zeros = sample.filter((c) => c === 0).length;
  if (zeros / n >= 0.25) {
    out.push({
      code: 'many-zero-weeks',
      severity: 'warning',
      message: `Many weeks with nothing finished: ${zeros} of ${n} sampled weeks are 0.`,
    });
  }
  const total = sample.reduce((a, b) => a + b, 0);
  if (remainingHigh > 3 * total) {
    out.push({
      code: 'large-backlog',
      severity: 'warning',
      message: 'Very large backlog: the remaining items are more than 3 times everything finished in the sample.',
    });
  }
  return out;
}
