import { useId, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  DATE_FORMATS,
  DEFAULT_DATE_FORMAT,
  csvToHistory,
  parseCsv,
  parseDate,
  type DateFormat,
} from '../data/csv.js';
import type { WeekCount } from '../engine/types.js';
import styles from './CsvImport.module.css';

export interface CsvImportProps {
  /** Today as YYYY-MM-DD; the current, unfinished week is left out of the history. */
  today: string;
  /** Called with the weekly history when the user applies it. Never called when no date is valid. */
  onApply: (history: WeekCount[]) => void;
}

const PREVIEW_ROWS = 10;

export function CsvImport({ today, onApply }: CsvImportProps) {
  const id = useId();
  const [text, setText] = useState('');
  const [column, setColumn] = useState(0);
  const [format, setFormat] = useState<DateFormat>(DEFAULT_DATE_FORMAT);

  const csv = useMemo(() => parseCsv(text), [text]);
  const hasData = csv.columns.length > 0 && csv.rows.length > 0;
  const col = column < csv.columns.length ? column : 0;
  const result = useMemo(
    () => (hasData ? csvToHistory(csv, col, format, today) : null),
    [csv, col, format, today, hasData],
  );

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setText(await file.text());
    setColumn(0);
  };

  return (
    <section className={styles.root} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className={styles.heading}>
        Import completed items from CSV
      </h2>
      <div className={styles.field}>
        <label htmlFor={`${id}-paste`}>Paste CSV text</label>
        <textarea
          id={`${id}-paste`}
          className={styles.textarea}
          rows={6}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setColumn(0);
          }}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={`${id}-file`}>Upload a CSV file</label>
        <input id={`${id}-file`} type="file" accept=".csv,text/csv" onChange={onFile} />
      </div>

      {hasData && (
        <>
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor={`${id}-col`}>Date column</label>
              <select id={`${id}-col`} value={col} onChange={(e) => setColumn(Number(e.target.value))}>
                {csv.columns.map((c, i) => (
                  <option key={i} value={i}>
                    {c || `Column ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor={`${id}-fmt`}>Date format</label>
              <select
                id={`${id}-fmt`}
                value={format}
                onChange={(e) => setFormat(e.target.value as DateFormat)}
              >
                {DATE_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <table className={styles.table}>
            <caption>
              Preview of the first {Math.min(PREVIEW_ROWS, csv.rows.length)} of {csv.rows.length} rows
            </caption>
            <thead>
              <tr>
                <th scope="col">Row</th>
                {csv.columns.map((c, i) => (
                  <th key={i} scope="col">
                    {c || `Column ${i + 1}`}
                  </th>
                ))}
                <th scope="col">Parsed date</th>
              </tr>
            </thead>
            <tbody>
              {csv.rows.slice(0, PREVIEW_ROWS).map((r, i) => {
                const iso = parseDate(r[col] ?? '', format);
                return (
                  <tr key={i}>
                    <td>{csv.lines?.[i] ?? i + 2}</td>
                    {csv.columns.map((_, j) => (
                      <td key={j}>{r[j] ?? ''}</td>
                    ))}
                    <td>{iso ?? 'Skipped'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {result && (
            <p role="status" className={styles.summary}>
              {result.validCount} rows read, {result.skipped.length} skipped.
            </p>
          )}
          {result && result.skipped.length > 0 && (
            <div>
              <h3 className={styles.subheading}>Skipped rows</h3>
              <ul className={styles.skipped} aria-label="Skipped rows">
                {result.skipped.map((s) => (
                  <li key={s.row}>
                    Row {s.row}: {s.reason === 'empty' ? 'empty date' : `unreadable date "${s.value}"`}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result?.error && (
            <p role="alert" className={styles.error}>
              {result.error}
            </p>
          )}
          {result && !result.error && (
            <>
              <table className={styles.table}>
                <caption>Weekly counts</caption>
                <thead>
                  <tr>
                    <th scope="col">Week starting</th>
                    <th scope="col">Items finished</th>
                  </tr>
                </thead>
                <tbody>
                  {result.history.map((w) => (
                    <tr key={w.start}>
                      <td>{w.start}</td>
                      <td>{w.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className={styles.button} onClick={() => onApply(result.history)}>
                Use this history
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
