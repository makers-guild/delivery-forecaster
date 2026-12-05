import { DataTable } from './DataTable.js';
import styles from './Histogram.module.css';

export interface HistogramProps {
  /** One value per run: weeks (A) or items (B). */
  values: ArrayLike<number>;
  kind: 'A' | 'B';
  /** The value of the highlighted (85%) marker. */
  markerValue: number;
  /** Turns a bin's start value into a label (A: a date; B: a count). */
  label: (value: number) => string;
  title: string;
  maxBins?: number;
}

export interface Bin {
  from: number;
  to: number;
  count: number;
}

export function makeBins(values: ArrayLike<number>, maxBins: number): Bin[] {
  if (values.length === 0) return [];
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const width = Math.max(1, Math.ceil((max - min + 1) / maxBins));
  const n = Math.ceil((max - min + 1) / width);
  const bins: Bin[] = Array.from({ length: n }, (_, i) => ({ from: min + i * width, to: min + (i + 1) * width - 1, count: 0 }));
  for (let i = 0; i < values.length; i++) bins[Math.floor((values[i]! - min) / width)]!.count++;
  return bins;
}

const W = 640;
const H = 240;
const PAD = { l: 40, r: 10, t: 12, b: 30 };

/** SVG histogram: the bar holding the 85% marker is highlighted, the rest muted (AC-30), with a data table (AC-28). */
export function Histogram({ values, kind, markerValue, label, title, maxBins = 40 }: HistogramProps) {
  const bins = makeBins(values, maxBins);
  const maxCount = Math.max(1, ...bins.map((b) => b.count));
  const bw = (W - PAD.l - PAD.r) / Math.max(1, bins.length);
  const total = values.length;
  const isMarker = (b: Bin) => markerValue >= b.from && markerValue <= b.to;
  const range = (b: Bin) => (b.from === b.to ? label(b.from) : `${label(b.from)} to ${label(b.to)}`);
  const tickEvery = Math.max(1, Math.ceil(bins.length / 6));
  return (
    <figure className={styles.figure}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className={styles.svg}>
        <title>{title}</title>
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className={styles.axis} />
        <text x={PAD.l - 4} y={PAD.t + 8} textAnchor="end" className={styles.tick}>
          {maxCount}
        </text>
        <text x={PAD.l - 4} y={H - PAD.b} textAnchor="end" className={styles.tick}>
          0
        </text>
        {bins.map((b, i) => {
          const h = ((H - PAD.t - PAD.b) * b.count) / maxCount;
          const marker = isMarker(b);
          return (
            <g key={b.from}>
              <rect
                data-testid={marker ? 'bar-marker' : 'bar'}
                x={PAD.l + i * bw + 0.5}
                y={H - PAD.b - h}
                width={Math.max(1, bw - 1)}
                height={h}
                className={marker ? styles.barMarker : styles.bar}
              >
                <title>{`${range(b)}: ${b.count} runs`}</title>
              </rect>
              {i % tickEvery === 0 && (
                <text x={PAD.l + i * bw + bw / 2} y={H - PAD.b + 14} textAnchor="middle" className={styles.tick}>
                  {label(b.from)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className={styles.legend}>
        <span className={styles.swatch} aria-hidden="true" /> 85% marker: {label(markerValue)}
      </figcaption>
      <DataTable
        caption={`${title}: data`}
        columns={[kind === 'A' ? 'Completion date' : 'Items completed', 'Runs', 'Share of runs']}
        rows={bins.map((b) => [range(b), b.count, `${((100 * b.count) / total).toFixed(1)}%`])}
      />
    </figure>
  );
}
