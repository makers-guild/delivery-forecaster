import { useEffect, useMemo, useReducer, useState } from 'react';
import { ComparePanel } from './components/ComparePanel.js';
import { CsvImport } from './components/CsvImport.js';
import { DemoPicker } from './components/DemoPicker.js';
import { QuestionForm } from './components/QuestionForm.js';
import { ResultsPanel } from './components/ResultsPanel.js';
import { RunChart } from './components/RunChart.js';
import { ShareBar } from './components/ShareBar.js';
import { WeeklyTable } from './components/WeeklyTable.js';
import { WhyPanel } from './components/WhyPanel.js';
import { healthChecks } from './engine/health.js';
import { selectSample, weekStart } from './engine/history.js';
import type { WeekCount } from './engine/types.js';
import { defaultScenario, scenarioReducer } from './state/scenario.js';
import type { Scenario, ScenarioWeek } from './state/scenario.js';
import { scenarioFromHash, scenarioToHash } from './state/urlCodec.js';
import { useForecast } from './worker/useForecast.js';
import type { ForecastRunner } from './worker/forecastClient.js';
import styles from './App.module.css';

export interface AppProps {
  /** Stand-in forecast runner for tests. Defaults to the Web Worker runner. */
  runner?: ForecastRunner;
  /** Today as YYYY-MM-DD. Defaults to the current date. */
  today?: string;
}

type Tab = 'csv' | 'table' | 'demo';
const TABS: { id: Tab; label: string }[] = [
  { id: 'csv', label: 'CSV' },
  { id: 'table', label: 'Weekly table' },
  { id: 'demo', label: 'Demo data' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function weekLabel(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m! - 1]}`;
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** The date where the user is, not in UTC. */
function localToday(): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

function toWeeks(history: WeekCount[]): ScenarioWeek[] {
  return history.map((w) => ({ start: w.start, label: weekLabel(w.start), count: w.count }));
}

/** Counts from a table or demo: the last week ends just before the current week. */
function weeksFromCounts(counts: number[], today: string): ScenarioWeek[] {
  const firstStart = addDays(weekStart(today), -7 * counts.length);
  return counts.map((count, i) => {
    const start = addDays(firstStart, 7 * i);
    return { start, label: weekLabel(start), count };
  });
}

export function App({ runner, today }: AppProps = {}) {
  const todayIso = useMemo(() => today ?? localToday(), [today]);
  const [scenario, dispatch] = useReducer(scenarioReducer, todayIso, defaultScenario);
  const [tab, setTab] = useState<Tab>('demo');
  const [hashState, setHashState] = useState<'loading' | 'ready'>(() =>
    typeof window !== 'undefined' && /^#?s=./.test(window.location.hash) ? 'loading' : 'ready',
  );
  const [hashError, setHashError] = useState<string | null>(null);

  // Load the scenario from the URL hash on start.
  useEffect(() => {
    if (hashState !== 'loading') return undefined;
    let active = true;
    scenarioFromHash(window.location.hash).then(
      (s: Scenario | null) => {
        if (!active) return;
        if (s) dispatch({ type: 'replace', scenario: s });
        setHashState('ready');
      },
      (err: unknown) => {
        if (!active) return;
        setHashError(err instanceof Error ? err.message : String(err));
        setHashState('ready');
      },
    );
    return () => {
      active = false;
    };
    // Runs once on start.
  }, []);

  // Keep the hash in step with the scenario.
  useEffect(() => {
    if (hashState !== 'ready') return undefined;
    let active = true;
    scenarioToHash(scenario).then(
      (hash) => {
        if (active) window.history.replaceState(null, '', hash);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [scenario, hashState]);

  const forecast = useForecast(scenario, runner);

  const warnings = useMemo(() => {
    const { sample } = selectSample(scenario.history, scenario.window, scenario.excluded);
    return healthChecks({
      sample,
      remainingHigh: scenario.question === 'A' ? scenario.remainingHigh : 0,
    });
  }, [scenario]);

  const weekCounts = useMemo(() => scenario.history.map((w) => w.count), [scenario.history]);

  return (
    <main className={styles.app}>
      <h1>When Will It Be Done?</h1>

      {hashError && (
        <p role="alert" className={styles.error}>
          {hashError}
        </p>
      )}

      <section aria-label="Throughput input" className={styles.section}>
        <div role="tablist" aria-label="Input method" className={styles.tabs}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="input-panel"
              className={tab === t.id ? styles.tabActive : styles.tab}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id="input-panel" aria-labelledby={`tab-${tab}`} className={styles.panel}>
          {tab === 'csv' && (
            <CsvImport
              today={todayIso}
              onApply={(history) => dispatch({ type: 'setHistory', history: toWeeks(history) })}
            />
          )}
          {tab === 'table' && (
            <WeeklyTable
              weeks={weekCounts}
              onApply={(counts) => {
                const first = scenario.history[0];
                const history = first
                  ? counts.map((count, i) => {
                      const start = addDays(first.start, 7 * i);
                      return { start, label: weekLabel(start), count };
                    })
                  : weeksFromCounts(counts, todayIso);
                dispatch({ type: 'setHistory', history });
              }}
            />
          )}
          {tab === 'demo' && (
            <DemoPicker
              onLoad={(demo) => dispatch({ type: 'setHistory', history: weeksFromCounts(demo.weeks, todayIso) })}
            />
          )}
        </div>
      </section>

      <section aria-label="Throughput history" className={styles.section}>
        <h2>Weekly throughput</h2>
        <RunChart
          weeks={scenario.history}
          window={scenario.window}
          excluded={scenario.excluded}
          onWindowChange={(start, end) => dispatch({ type: 'setWindow', start, end })}
          onToggleExclude={(index) => dispatch({ type: 'toggleExclude', index })}
        />
      </section>

      <section aria-label="Question" className={styles.section}>
        <h2>Your question</h2>
        <QuestionForm value={scenario} onChange={(patch) => dispatch({ type: 'set', patch })} />
      </section>

      <section className={styles.section}>
        <h2>Forecast</h2>
        {forecast.status === 'running' && (
          <p role="status" className={styles.running}>
            Running the forecast…
          </p>
        )}
        <ResultsPanel
          result={forecast.result}
          startDate={scenario.startDate}
          targetDate={scenario.question === 'B' ? scenario.targetDate : undefined}
          message={forecast.message}
          warnings={warnings}
        />
        {forecast.result && <ShareBar scenario={scenario} result={forecast.result} warnings={warnings} />}
      </section>

      <section className={styles.section}>
        <h2>Compare scenarios</h2>
        <ComparePanel scenario={scenario} result={forecast.result} />
      </section>

      <WhyPanel />
    </main>
  );
}
