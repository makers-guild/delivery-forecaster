import { useEffect, useMemo, useState } from 'react';
import { percentileA } from '../engine/percentiles.js';
import { simulateA } from '../engine/simulate.js';
import styles from './WhyPanel.module.css';

export const EXAMPLE_SEED = 20240601;
export const EXAMPLE_RUNS = 20;
const EXAMPLE_SAMPLE = [3, 5, 4, 2, 6, 4, 3, 5];
const EXAMPLE_REMAINING = 20;
const STEP_MS = 400;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export function WhyPanel() {
  const weeks = useMemo(() => {
    const r = simulateA({
      sample: EXAMPLE_SAMPLE,
      remaining: EXAMPLE_REMAINING,
      startDate: '2026-01-05',
      seed: EXAMPLE_SEED,
      runs: EXAMPLE_RUNS,
    });
    return { all: Array.from(r.results), p85: percentileA(r.results, 85) };
  }, []);

  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(reduced ? EXAMPLE_RUNS : 0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(EXAMPLE_RUNS);
      return undefined;
    }
    setShown(0);
    const id = setInterval(() => {
      setShown((s) => {
        if (s + 1 >= EXAMPLE_RUNS) clearInterval(id);
        return Math.min(EXAMPLE_RUNS, s + 1);
      });
    }, STEP_MS);
    return () => clearInterval(id);
  }, [round]);

  const max = Math.max(...weeks.all);
  const rowH = 14;
  const left = 28;
  const width = 320;
  const unit = (width - left - 8) / max;
  const height = EXAMPLE_RUNS * rowH + 24;

  return (
    <section aria-labelledby="why-title" className={styles.panel}>
      <h2 id="why-title">Why this works</h2>
      <p>
        We don&apos;t guess. We replay your own history: each simulated week picks one of your real past weeks at
        random, and we keep going until the work is done. Do that thousands of times and you see the whole range
        of what could happen.
      </p>
      <h3>Why the 85th percentile for commitments</h3>
      <p>
        The 85% line is the date that 85 out of 100 simulated futures beat. It leaves room for a bad week or two
        without padding the date so much that it&apos;s useless. The 50% line is a coin flip, so don&apos;t promise it.
      </p>
      <h3>Why story points aren&apos;t needed</h3>
      <p>
        Counting finished items already captures how big the work usually is, because small and large items both
        show up in your history. Estimating each item adds effort, not accuracy.
      </p>
      <h3>What this can&apos;t tell you</h3>
      <p>
        It assumes the coming weeks will look like the sampled ones. It forecasts a team, never a person.
      </p>

      <h3>See it in 20 runs</h3>
      <p>
        Each bar is one run: how many weeks it took to finish {EXAMPLE_REMAINING} items, using weekly counts of{' '}
        {EXAMPLE_SAMPLE.join(', ')}. The marked line is the 85th percentile of these 20 runs.
      </p>
      <svg
        role="img"
        aria-label={`Animated example of ${EXAMPLE_RUNS} simulation runs`}
        viewBox={`0 0 ${width} ${height}`}
        className={styles.svg}
        data-testid="why-chart"
      >
        {weeks.all.slice(0, shown).map((w, i) => (
          <g key={i} data-testid={`why-run-${i}`}>
            <text x={0} y={i * rowH + 11} className={styles.tick}>
              {i + 1}
            </text>
            <rect
              x={left}
              y={i * rowH + 2}
              width={w * unit}
              height={rowH - 4}
              className={w <= weeks.p85 ? styles.bar : styles.barLate}
            />
          </g>
        ))}
        <line
          x1={left + weeks.p85 * unit}
          x2={left + weeks.p85 * unit}
          y1={0}
          y2={EXAMPLE_RUNS * rowH}
          className={styles.marker}
        />
        <text x={left + weeks.p85 * unit} y={EXAMPLE_RUNS * rowH + 14} textAnchor="middle" className={styles.tick}>
          85%: {weeks.p85} weeks
        </text>
      </svg>
      <p role="status" className={styles.status}>
        Showing {shown} of {EXAMPLE_RUNS} runs.
      </p>
      <button type="button" className={styles.button} onClick={() => setRound((r) => r + 1)}>
        Replay
      </button>

      <details className={styles.details}>
        <summary>Show the runs as a table</summary>
        <table className={styles.table}>
          <caption>Weeks taken by each of the {EXAMPLE_RUNS} example runs</caption>
          <thead>
            <tr>
              <th scope="col">Run</th>
              <th scope="col">Weeks</th>
            </tr>
          </thead>
          <tbody>
            {weeks.all.map((w, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                <td>{w}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
