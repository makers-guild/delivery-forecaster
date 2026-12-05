import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import styles from './RunChart.module.css';
import { DataTable } from './DataTable.js';
import type { ScenarioWeek } from '../state/scenario.js';

export interface RunChartProps {
  weeks: ScenarioWeek[];
  /** Inclusive indexes into weeks. */
  window: { start: number; end: number };
  excluded: number[];
  onWindowChange: (start: number, end: number) => void;
  onToggleExclude: (index: number) => void;
}

const W = 640;
const H = 220;
const PAD = { left: 36, right: 12, top: 12, bottom: 44 };

type Handle = 'start' | 'end';

/** Weekly throughput run chart with draggable window handles and per-week exclusion (AC-12/13/14). */
export function RunChart({ weeks, window: win, excluded, onWindowChange, onToggleExclude }: RunChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<Handle | null>(null);
  const n = weeks.length;
  if (n === 0) return <p className={styles.empty}>No weekly data to chart yet.</p>;

  const last = n - 1;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / n;
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const x = (i: number) => PAD.left + i * slot;
  const barH = (c: number) => (c / max) * plotH;

  const move = (handle: Handle, to: number) => {
    const v = Math.max(0, Math.min(last, to));
    if (handle === 'start') onWindowChange(Math.min(v, win.end), win.end);
    else onWindowChange(win.start, Math.max(v, win.start));
  };

  const indexAt = (clientX: number): number => {
    const rect = svgRef.current!.getBoundingClientRect();
    const px = rect.width > 0 ? ((clientX - rect.left) / rect.width) * W : clientX;
    return Math.floor((px - PAD.left) / slot);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (dragging) move(dragging, indexAt(e.clientX));
  };

  const onHandleKey = (handle: Handle) => (e: KeyboardEvent) => {
    const cur = handle === 'start' ? win.start : win.end;
    let to: number | null = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') to = cur - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') to = cur + 1;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = last;
    if (to === null) return;
    e.preventDefault();
    move(handle, to);
  };

  const isOut = (i: number) => i < win.start || i > win.end;
  const isExcluded = (i: number) => excluded.includes(i);
  const sampled = weeks.filter((_, i) => !isOut(i) && !isExcluded(i)).length;

  const handle = (h: Handle) => {
    const idx = h === 'start' ? win.start : win.end;
    const hx = h === 'start' ? x(idx) : x(idx + 1);
    const label = h === 'start' ? 'Window start' : 'Window end';
    return (
      <g
        key={h}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation="horizontal"
        aria-valuemin={h === 'start' ? 0 : win.start}
        aria-valuemax={h === 'start' ? win.end : last}
        aria-valuenow={idx}
        aria-valuetext={`${label}: week of ${weeks[idx]?.label ?? ''} (week ${idx + 1} of ${n})`}
        className={styles.handle}
        onKeyDown={onHandleKey(h)}
        onPointerDown={(e) => {
          (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
          setDragging(h);
        }}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
      >
        <line x1={hx} x2={hx} y1={PAD.top - 4} y2={PAD.top + plotH} className={styles.handleLine} />
        <rect x={hx - 6} y={PAD.top + plotH / 2 - 12} width={12} height={24} rx={3} className={styles.handleGrip} />
      </g>
    );
  };

  return (
    <figure className={styles.figure}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="group"
        aria-label="Weekly throughput run chart"
        onPointerMove={onPointerMove}
      >
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} className={styles.axis} />
        <text x={PAD.left - 6} y={PAD.top + 8} textAnchor="end" className={styles.tick}>
          {max}
        </text>
        <text x={PAD.left - 6} y={PAD.top + plotH} textAnchor="end" className={styles.tick}>
          0
        </text>
        {weeks.map((w, i) => {
          const grey = isOut(i) || isExcluded(i);
          const bw = Math.max(1, slot * 0.7);
          const bx = x(i) + (slot - bw) / 2;
          const h = barH(w.count);
          const state = isExcluded(i) ? 'excluded' : isOut(i) ? 'outside window' : 'included';
          const toggle = () => onToggleExclude(i);
          return (
            <g
              key={w.start}
              role="button"
              tabIndex={0}
              aria-pressed={isExcluded(i)}
              aria-label={`Week of ${w.label}: ${w.count} items, ${state}. Press to ${isExcluded(i) ? 'include' : 'exclude'}.`}
              data-testid={`week-${i}`}
              data-state={state}
              className={`${styles.week} ${grey ? styles.grey : styles.active}`}
              onClick={toggle}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle();
                }
              }}
            >
              <rect x={x(i)} y={PAD.top} width={slot} height={plotH} className={styles.hit} />
              <rect x={bx} y={PAD.top + plotH - h} width={bw} height={h} className={styles.bar} />
              {isExcluded(i) && (
                <line x1={bx} x2={bx + bw} y1={PAD.top + plotH - h} y2={PAD.top + plotH} className={styles.strike} />
              )}
              {(n <= 16 || i % Math.ceil(n / 12) === 0) && (
                <text x={x(i) + slot / 2} y={H - PAD.bottom + 14} textAnchor="middle" className={styles.tick}>
                  {w.label}
                </text>
              )}
            </g>
          );
        })}
        {handle('start')}
        {handle('end')}
      </svg>
      <figcaption className={styles.caption}>
        {sampled} of {n} weeks will be sampled. Drag the handles or use arrow keys to set the window; select a week to
        exclude it.
      </figcaption>
      <DataTable
        caption="Weekly throughput"
        columns={['Week', 'Items finished', 'Status']}
        rows={weeks.map((w, i) => [
          w.label,
          w.count,
          isExcluded(i) ? 'Excluded' : isOut(i) ? 'Outside window' : 'Sampled',
        ])}
      />
    </figure>
  );
}
