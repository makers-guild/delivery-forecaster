import styles from './DataTable.module.css';

export interface DataTableProps {
  /** Describes the chart whose data is shown. */
  caption: string;
  columns: string[];
  rows: (string | number)[][];
  /** Text of the disclosure control. */
  summary?: string;
}

/** The chart's data as a real table, inside a keyboard-operable disclosure (AC-28). */
export function DataTable({ caption, columns, rows, summary = 'Show data as a table' }: DataTableProps) {
  return (
    <details className={styles.details}>
      <summary className={styles.summary}>{summary}</summary>
      <table className={styles.table}>
        <caption className={styles.caption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
