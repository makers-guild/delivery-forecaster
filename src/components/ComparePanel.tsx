import { useState } from 'react';
import type { Question, Scenario } from '../state/scenario.js';
import {
  MAX_SAVED,
  SHOWN_PERCENTILES,
  deleteScenario,
  loadScenarios,
  percentilesFromResult,
  renameScenario,
  saveScenario,
} from '../state/savedScenarios.js';
import type { SavedPercentile, SavedScenario } from '../state/savedScenarios.js';
import type { ForecastResult } from '../worker/forecastClient.js';
import { DataTable } from './DataTable.js';
import { CAPPED_TEXT, formatDate } from './format.js';
import styles from './ComparePanel.module.css';

export interface ComparePanelProps {
  scenario: Scenario;
  result: ForecastResult | null;
  /** Defaults to localStorage. */
  storage?: Storage;
}

const W = 640;
const H = 280;
const PAD = { l: 48, r: 48, t: 16, b: 40 };

function cellText(kind: Question, p: SavedPercentile): string {
  if (kind === 'B') return `At least ${p.value} items`;
  return p.capped || !p.date ? CAPPED_TEXT : formatDate(p.date);
}

function CompareChart({ kind, items }: { kind: Question; items: SavedScenario[] }) {
  const title =
    kind === 'A'
      ? 'Completion week at each percentile, by saved scenario'
      : 'Items completed at each percentile, by saved scenario';
  const values = items.flatMap((s) => s.percentiles.map((p) => p.value));
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const min = Math.max(0, lo - (hi - lo) * 0.1);
  const max = hi === min ? hi + 1 : hi + (hi - min) * 0.1;
  const x = (i: number) =>
    items.length === 1 ? (PAD.l + W - PAD.r) / 2 : PAD.l + ((W - PAD.l - PAD.r) * i) / (items.length - 1);
  const y = (v: number) => H - PAD.b - ((H - PAD.t - PAD.b) * (v - min)) / (max - min);
  const valueOf = (s: SavedScenario, p: number) => s.percentiles.find((q) => q.percentile === p)?.value ?? 0;
  const ticks = [min, (min + max) / 2, max].map((v) => Math.round(v));
  const unit = kind === 'A' ? 'weeks' : 'items';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className={styles.svg}>
      <title>{title}</title>
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} className={styles.axis} />
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className={styles.axis} />
      {ticks.map((t, i) => (
        <text key={i} x={PAD.l - 6} y={y(t) + 3} textAnchor="end" className={styles.tick}>
          {t}
        </text>
      ))}
      <text x={4} y={PAD.t} className={styles.tick}>
        {unit}
      </text>
      {items.map((s, i) => (
        <text key={s.id} x={x(i)} y={H - PAD.b + 16} textAnchor="middle" className={styles.tick}>
          {s.name}
        </text>
      ))}
      {SHOWN_PERCENTILES.map((p) => {
        const hot = p === 85;
        const pts = items.map((s, i) => `${x(i)},${y(valueOf(s, p))}`);
        return (
          <g key={p} data-testid={hot ? 'line-85' : `line-${p}`} className={hot ? styles.hot : styles.muted}>
            {items.length > 1 && <polyline points={pts.join(' ')} fill="none" className={styles.line} />}
            {items.map((s, i) => (
              <circle key={s.id} cx={x(i)} cy={y(valueOf(s, p))} r={hot ? 4 : 3} className={styles.dot}>
                <title>{`${s.name}, ${p}%: ${valueOf(s, p)} ${unit}`}</title>
              </circle>
            ))}
            <text x={W - PAD.r + 6} y={y(valueOf(items[items.length - 1]!, p)) + 3} className={styles.lineLabel}>
              {p}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function SavedRow({
  item,
  onRename,
  onDelete,
}: {
  item: SavedScenario;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [draft, setDraft] = useState(item.name);
  const commit = () => {
    onRename(item.id, draft);
    if (!draft.trim()) setDraft(item.name);
  };
  return (
    <li className={styles.row}>
      <input
        type="text"
        aria-label={`Name of saved scenario ${item.name}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
      <span className={styles.kind}>Question {item.question}</span>
      <button type="button" aria-label={`Rename ${item.name}`} onClick={commit} disabled={draft.trim() === item.name || !draft.trim()}>
        Rename
      </button>
      <button type="button" aria-label={`Delete ${item.name}`} onClick={() => onDelete(item.id)}>
        Delete
      </button>
    </li>
  );
}

export function ComparePanel({ scenario, result, storage }: ComparePanelProps) {
  const [saved, setSaved] = useState<SavedScenario[]>(() => loadScenarios(storage));
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [view, setView] = useState<Question>('A');

  const hasA = saved.some((s) => s.question === 'A');
  const hasB = saved.some((s) => s.question === 'B');
  const shown: Question | null = hasA && hasB ? view : hasA ? 'A' : hasB ? 'B' : null;
  const items = shown ? saved.filter((s) => s.question === shown) : [];
  const canSave = percentilesFromResult(result) !== null;

  const save = () => {
    const out = saveScenario(name, scenario, result, storage);
    if (out.ok) {
      setSaved(out.list);
      setName('');
      setMessage(null);
    } else {
      setMessage(out.message);
    }
  };

  return (
    <section aria-label="Compare scenarios" className={styles.panel}>
      <p className={styles.hint}>
        Save up to {MAX_SAVED} scenarios in this browser, then compare their percentiles side by side.
      </p>
      <div className={styles.saveRow}>
        <label>
          Scenario name
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="button" onClick={save} disabled={!canSave}>
          Save current scenario
        </button>
      </div>
      {!canSave && <p className={styles.hint}>Run a forecast first, then you can save it.</p>}
      {message && (
        <p role="alert" className={styles.alert}>
          {message}
        </p>
      )}

      {saved.length > 0 && (
        <ul className={styles.list} aria-label="Saved scenarios">
          {saved.map((s) => (
            <SavedRow
              key={s.id}
              item={s}
              onRename={(id, n) => setSaved(renameScenario(id, n, storage))}
              onDelete={(id) => {
                setSaved(deleteScenario(id, storage));
                setMessage(null);
              }}
            />
          ))}
        </ul>
      )}

      {shown && (
        <figure className={styles.figure}>
          {hasA && hasB && (
            <div role="group" aria-label="Question to compare" className={styles.switch}>
              {(['A', 'B'] as const).map((q) => (
                <button key={q} type="button" aria-pressed={shown === q} onClick={() => setView(q)}>
                  {q === 'A' ? 'Question A: when' : 'Question B: how many'}
                </button>
              ))}
            </div>
          )}
          <CompareChart kind={shown} items={items} />
          <figcaption className={styles.legend}>
            Showing Question {shown}. The 85% line is highlighted; 50%, 70% and 95% are muted.
          </figcaption>
          <DataTable
            caption={`Percentiles for saved scenarios, Question ${shown}`}
            columns={['Scenario', ...SHOWN_PERCENTILES.map((p) => `${p}%`)]}
            rows={items.map((s) => [
              s.name,
              ...SHOWN_PERCENTILES.map((p) => {
                const q = s.percentiles.find((x) => x.percentile === p);
                return q ? cellText(shown, q) : '';
              }),
            ])}
          />
        </figure>
      )}
    </section>
  );
}
