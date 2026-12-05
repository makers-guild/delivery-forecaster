import { useState } from 'react';
import styles from './WeeklyTable.module.css';

export interface WeeklyTableProps {
  /** Items finished per week, oldest first. */
  weeks: number[];
  /** Called with the validated counts when the user applies. */
  onApply: (weeks: number[]) => void;
  /** Change this to force a re-seed from `weeks` (e.g. on every demo load). */
  resetKey?: unknown;
}

/** Only whole numbers of 0 or more are valid. */
export function isValidCount(text: string): boolean {
  return /^\d+$/.test(text.trim());
}

export function WeeklyTable({ weeks, onApply, resetKey }: WeeklyTableProps) {
  const [draft, setDraft] = useState<string[]>(() => weeks.map(String));
  const [synced, setSynced] = useState({ weeks, resetKey });

  // Re-seed the draft when a new dataset arrives from outside (e.g. a demo).
  if (synced.weeks !== weeks || synced.resetKey !== resetKey) {
    setSynced({ weeks, resetKey });
    setDraft(weeks.map(String));
  }

  const invalid = draft.map((t) => !isValidCount(t));
  const hasInvalid = invalid.some(Boolean);
  const canApply = !hasInvalid && draft.length > 0;

  const setCell = (i: number, value: string) =>
    setDraft((d) => d.map((t, j) => (j === i ? value : t)));

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (canApply) onApply(draft.map((t) => Number(t.trim())));
      }}
    >
      <table className={styles.table}>
        <caption>Items finished per week</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col">Items finished</th>
            <th scope="col">Remove</th>
          </tr>
        </thead>
        <tbody>
          {draft.map((text, i) => (
            <tr key={i}>
              <th scope="row">Week {i + 1}</th>
              <td>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Items finished in week ${i + 1}`}
                  aria-invalid={invalid[i] ? 'true' : 'false'}
                  aria-describedby={invalid[i] ? `weekly-error-${i}` : undefined}
                  value={text}
                  onChange={(e) => setCell(i, e.target.value)}
                  className={styles.input}
                />
                {invalid[i] && (
                  <span id={`weekly-error-${i}`} role="alert" className={styles.error}>
                    Enter a whole number, 0 or more.
                  </span>
                )}
              </td>
              <td>
                <button
                  type="button"
                  aria-label={`Remove week ${i + 1}`}
                  onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.actions}>
        <button type="button" onClick={() => setDraft((d) => [...d, '0'])}>
          Add week
        </button>
        <button type="submit" disabled={!canApply}>
          Apply counts
        </button>
        {hasInvalid && (
          <span className={styles.error}>Fix the flagged weeks before applying.</span>
        )}
      </div>
    </form>
  );
}
