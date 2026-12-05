import styles from './PercentileTable.module.css';

export interface PercentileTableRow {
  percentile: number;
  /** Text shown in the result column. */
  text: string;
}

export interface PercentileTableProps {
  kind: 'A' | 'B';
  rows: PercentileTableRow[];
  highlight?: number;
}

/** 50/70/85/95% table; the 85% row is highlighted. */
export function PercentileTable({ kind, rows, highlight = 85 }: PercentileTableProps) {
  return (
    <table className={styles.table}>
      <caption className={styles.caption}>
        {kind === 'A' ? 'Completion date by confidence' : 'Items completed by confidence'}
      </caption>
      <thead>
        <tr>
          <th scope="col">Confidence</th>
          <th scope="col">{kind === 'A' ? 'Finished by' : 'Completed'}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.percentile} className={r.percentile === highlight ? styles.highlight : undefined} data-highlight={r.percentile === highlight}>
            <th scope="row">{r.percentile}%</th>
            <td>{r.text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
