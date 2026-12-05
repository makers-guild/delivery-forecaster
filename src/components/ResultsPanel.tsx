import type { HealthWarning } from '../engine/health.js';
import { weeksToDate } from '../engine/simulate.js';
import type { ForecastResult } from '../worker/forecastClient.js';
import { CAPPED_TEXT, formatDate } from './format.js';
import { Histogram } from './Histogram.js';
import { HealthWarnings } from './HealthWarnings.js';
import { PercentileTable } from './PercentileTable.js';
import styles from './ResultsPanel.module.css';

export interface ResultsPanelProps {
  result: ForecastResult | null;
  startDate: string;
  /** Question B target date. */
  targetDate?: string;
  /** Why no forecast is possible. */
  message?: string | null;
  warnings: HealthWarning[];
}

export function ResultsPanel({ result, startDate, targetDate, message, warnings }: ResultsPanelProps) {
  const warn = <HealthWarnings warnings={warnings} />;
  if (!result) {
    return (
      <section aria-label="Results" className={styles.panel}>
        {message && (
          <p role="status" className={styles.message}>
            {message}
          </p>
        )}
        {warn}
      </section>
    );
  }
  if (result.kind === 'B' && result.lessThanAWeek) {
    return (
      <section aria-label="Results" className={styles.panel}>
        <p role="status" className={styles.message}>
          That date is less than a week away, so there is nothing to forecast. Pick a later date.
        </p>
        {warn}
      </section>
    );
  }

  if (result.kind === 'A') {
    const at85 = result.rows.find((r) => r.percentile === 85)!.value;
    const weekLabel = (w: number) => (w > 1000 ? CAPPED_TEXT : formatDate(weeksToDate(startDate, w)));
    const dateText = (v: { date: string | null; capped: boolean }) =>
      v.capped || v.date === null ? CAPPED_TEXT : formatDate(v.date);
    return (
      <section aria-label="Results" className={styles.panel}>
        <p className={styles.sentence}>
          {at85.capped ? (
            <>
              We can't give an 85% date: it would take <strong>more than 1,000 weeks</strong>.
            </>
          ) : (
            <>
              We're 85% confident of finishing by <strong>{dateText(at85)}</strong>.
            </>
          )}
        </p>
        <PercentileTable
          kind="A"
          rows={result.rows.map((r) => ({ percentile: r.percentile, text: dateText(r.value) }))}
        />
        <Histogram
          kind="A"
          values={Array.from(result.results)}
          markerValue={at85.weeks}
          label={weekLabel}
          title="Histogram of completion dates"
        />
        {warn}
      </section>
    );
  }

  const at85 = result.rows.find((r) => r.percentile === 85)!.value;
  const by = targetDate ? ` by ${formatDate(targetDate)}` : '';
  return (
    <section aria-label="Results" className={styles.panel}>
      <p className={styles.sentence}>
        We're 85% confident of completing <strong>at least {at85} items</strong>
        {by}.
      </p>
      <PercentileTable
        kind="B"
        rows={result.rows.map((r) => ({ percentile: r.percentile, text: `At least ${r.value} items` }))}
      />
      <Histogram
        kind="B"
        values={Array.from(result.results)}
        markerValue={at85}
        label={(v) => String(v)}
        title="Histogram of items completed"
      />
      {warn}
    </section>
  );
}
