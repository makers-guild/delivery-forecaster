import { useEffect, useId, useState } from 'react';
import type { Question, Scenario } from '../state/scenario.js';
import styles from './QuestionForm.module.css';

export type QuestionFormValues = Pick<
  Scenario,
  'question' | 'remainingLow' | 'remainingHigh' | 'startDate' | 'targetDate' | 'scopeLow' | 'scopeHigh' | 'seed' | 'runs'
>;

export interface QuestionFormProps {
  value: QuestionFormValues;
  /** Called with only valid changes. */
  onChange: (patch: Partial<QuestionFormValues>) => void;
}

export const MIN_RUNS = 100;
export const MAX_RUNS = 100000;
export const MAX_SEED = 4294967295;

const INT = /^\d+$/;
const NUM = /^-?\d+(\.\d+)?$/;

function parseIso(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Random seed: a whole number the generator accepts. */
export function newSeed(): number {
  return Math.floor(Math.random() * (MAX_SEED + 1));
}

interface NumberFieldProps {
  label: string;
  value: string;
  onText: (t: string) => void;
  error: string | null;
  hint?: string;
  inputMode?: 'numeric' | 'decimal';
}

function Field({ label, value, onText, error, hint, inputMode = 'numeric' }: NumberFieldProps) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        value={value}
        title={hint}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        onChange={(e) => onText(e.target.value)}
      />
      {error && (
        <span id={errId} role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}

function DateField({
  label,
  value,
  onText,
  error,
}: {
  label: string;
  value: string;
  onText: (t: string) => void;
  error: string | null;
}) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="date"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        onChange={(e) => onText(e.target.value)}
      />
      {error && (
        <span id={errId} role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}

/** Keeps a text draft that follows the committed number unless the user is mid-edit on something else. */
function useDraft(committed: number): [string, (t: string) => void] {
  const [text, setText] = useState(String(committed));
  useEffect(() => {
    setText((t) => (NUM.test(t.trim()) && Number(t) === committed ? t : String(committed)));
  }, [committed]);
  return [text, setText];
}

function useDateDraft(committed: string): [string, (t: string) => void] {
  const [text, setText] = useState(committed);
  useEffect(() => {
    setText((t) => (parseIso(t) && t === committed ? t : committed));
  }, [committed]);
  return [text, setText];
}

export function QuestionForm({ value, onChange }: QuestionFormProps) {
  const switchId = useId();
  const [remLow, setRemLow] = useDraft(value.remainingLow);
  // High is optional: blank means a single number.
  const [remHigh, setRemHigh] = useState(
    value.remainingHigh === value.remainingLow ? '' : String(value.remainingHigh),
  );
  const [scopeLow, setScopeLow] = useDraft(value.scopeLow);
  const [scopeHigh, setScopeHigh] = useDraft(value.scopeHigh);
  const [seed, setSeed] = useDraft(value.seed);
  const [runs, setRuns] = useDraft(value.runs);
  const [start, setStart] = useDateDraft(value.startDate);
  const [target, setTarget] = useDateDraft(value.targetDate);

  // Follow external changes to the remaining range.
  useEffect(() => {
    setRemHigh((t) => {
      if (value.remainingHigh === value.remainingLow) return INT.test(t.trim()) && Number(t) === value.remainingHigh ? t : '';
      return INT.test(t.trim()) && Number(t) === value.remainingHigh ? t : String(value.remainingHigh);
    });
  }, [value.remainingHigh, value.remainingLow]);

  const isA = value.question === 'A';

  // Validation (derived from the drafts).
  const lowOk = INT.test(remLow.trim());
  const highBlank = remHigh.trim() === '';
  const highOk = highBlank || INT.test(remHigh.trim());
  let remLowErr: string | null = null;
  let remHighErr: string | null = null;
  if (!lowOk) remLowErr = 'Enter a whole number of 0 or more.';
  else if (Number(remLow) < 1 && highBlank) remLowErr = 'Enter at least 1 item.';
  if (!highOk) remHighErr = 'Enter a whole number of 0 or more, or leave blank.';
  else if (lowOk && !highBlank && Number(remHigh) < Number(remLow)) remHighErr = 'High must not be below low.';

  const sLowOk = NUM.test(scopeLow.trim());
  const sHighOk = NUM.test(scopeHigh.trim());
  let scopeLowErr: string | null = null;
  let scopeHighErr: string | null = null;
  if (!sLowOk) scopeLowErr = 'Enter a percentage, for example 10.';
  else if (Number(scopeLow) < -100) scopeLowErr = 'Must be -100 or more.';
  if (!sHighOk) scopeHighErr = 'Enter a percentage, for example 20.';
  else if (sLowOk && Number(scopeHigh) < Number(scopeLow)) scopeHighErr = 'High must not be below low.';

  const startErr = parseIso(start) ? null : 'Enter a valid date.';
  let targetErr: string | null = parseIso(target) ? null : 'Enter a valid date.';
  if (!targetErr && !startErr && target <= start) targetErr = 'Target date must be after the start date.';

  const seedErr =
    INT.test(seed.trim()) && Number(seed) <= MAX_SEED ? null : `Enter a whole number from 0 to ${MAX_SEED}.`;
  const runsErr =
    INT.test(runs.trim()) && Number(runs) >= MIN_RUNS && Number(runs) <= MAX_RUNS
      ? null
      : `Enter a whole number from ${MIN_RUNS} to ${MAX_RUNS}.`;

  const commitRemaining = (lowText: string, highText: string) => {
    const l = lowText.trim();
    const h = highText.trim();
    if (!INT.test(l)) return;
    if (h !== '' && !INT.test(h)) return;
    const lo = Number(l);
    const hi = h === '' ? lo : Number(h);
    if (hi < lo || (h === '' && lo < 1)) return;
    onChange({ remainingLow: lo, remainingHigh: hi });
  };

  const commitScope = (lowText: string, highText: string) => {
    if (!NUM.test(lowText.trim()) || !NUM.test(highText.trim())) return;
    const lo = Number(lowText);
    const hi = Number(highText);
    if (lo < -100 || hi < lo) return;
    onChange({ scopeLow: lo, scopeHigh: hi });
  };

  return (
    <form className={styles.form} onSubmit={(e) => e.preventDefault()} aria-label="Forecast question" noValidate>
      <fieldset className={styles.switch}>
        <legend id={switchId}>Question</legend>
        {(['A', 'B'] as Question[]).map((q) => (
          <label key={q} className={styles.radio}>
            <input
              type="radio"
              name={`${switchId}-q`}
              value={q}
              checked={value.question === q}
              onChange={() => onChange({ question: q })}
            />
            {q === 'A' ? 'Question A: when will it be done?' : 'Question B: how much by a date?'}
          </label>
        ))}
      </fieldset>

      {isA ? (
        <div className={styles.group}>
          <Field
            label="Remaining items (low, or the single number)"
            value={remLow}
            error={remLowErr}
            onText={(t) => {
              setRemLow(t);
              commitRemaining(t, remHigh);
            }}
          />
          <Field
            label="Remaining items (high, optional)"
            value={remHigh}
            error={remHighErr}
            onText={(t) => {
              setRemHigh(t);
              commitRemaining(remLow, t);
            }}
          />
          <DateField
            label="Start date"
            value={start}
            error={startErr}
            onText={(t) => {
              setStart(t);
              if (parseIso(t)) onChange({ startDate: t });
            }}
          />
        </div>
      ) : (
        <div className={styles.group}>
          <DateField
            label="Start date"
            value={start}
            error={startErr}
            onText={(t) => {
              setStart(t);
              if (parseIso(t)) onChange({ startDate: t });
            }}
          />
          <DateField
            label="Target date"
            value={target}
            error={targetErr}
            onText={(t) => {
              setTarget(t);
              if (parseIso(t) && (!parseIso(start) || t > start)) onChange({ targetDate: t });
            }}
          />
        </div>
      )}

      <fieldset className={styles.group}>
        <legend>Scope change (optional)</legend>
        <Field
          label="Scope change low (%)"
          value={scopeLow}
          error={scopeLowErr}
          inputMode="decimal"
          onText={(t) => {
            setScopeLow(t);
            commitScope(t, scopeHigh);
          }}
        />
        <Field
          label="Scope change high (%)"
          value={scopeHigh}
          error={scopeHighErr}
          inputMode="decimal"
          onText={(t) => {
            setScopeHigh(t);
            commitScope(scopeLow, t);
          }}
        />
      </fieldset>

      <details className={styles.advanced}>
        <summary>Advanced</summary>
        <div className={styles.group}>
          <Field
            label="Seed"
            value={seed}
            error={seedErr}
            onText={(t) => {
              setSeed(t);
              if (INT.test(t.trim()) && Number(t) <= MAX_SEED) onChange({ seed: Number(t) });
            }}
          />
          <button type="button" onClick={() => onChange({ seed: newSeed() })}>
            New seed
          </button>
          <Field
            label="Number of runs"
            value={runs}
            error={runsErr}
            onText={(t) => {
              setRuns(t);
              if (INT.test(t.trim()) && Number(t) >= MIN_RUNS && Number(t) <= MAX_RUNS) onChange({ runs: Number(t) });
            }}
          />
        </div>
      </details>
    </form>
  );
}
