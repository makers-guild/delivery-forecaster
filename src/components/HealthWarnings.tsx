import type { HealthWarning } from '../engine/health.js';
import styles from './HealthWarnings.module.css';

/** Gentle, non-blocking warnings. */
export function HealthWarnings({ warnings }: { warnings: HealthWarning[] }) {
  if (warnings.length === 0) return null;
  return (
    <section aria-label="Things to keep in mind" className={styles.box}>
      <h3 className={styles.heading}>Things to keep in mind</h3>
      <ul className={styles.list}>
        {warnings.map((w) => (
          <li key={w.code} data-code={w.code}>
            {w.message}
          </li>
        ))}
      </ul>
      <p className={styles.note}>The forecast still ran. These are only heads-ups.</p>
    </section>
  );
}
