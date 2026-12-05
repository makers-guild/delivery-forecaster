// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from './App.js';
import { DEMO_DATASETS } from './data/demos.js';
import { STORAGE_KEY } from './state/savedScenarios.js';
import { defaultScenario } from './state/scenario.js';
import { scenarioFromHash, scenarioToHash } from './state/urlCodec.js';
import { handleRequest } from './worker/forecast.worker.js';
import type { ForecastJob, ForecastRunner } from './worker/forecastClient.js';

const TODAY = '2026-06-10';

function demo(name: string): number[] {
  const d = DEMO_DATASETS.find((x) => x.name === name);
  if (!d) throw new Error(`No demo named ${name}`);
  return d.weeks;
}
const STEADY = demo('Steady Squad');
const ROLLER = demo('Rollercoaster Team');

/** The weeks the engine should sample: indexes start..end inclusive, minus the excluded ones. */
function expectedSample(weeks: number[], start: number, end: number, excluded: number[] = []): number[] {
  const out: number[] = [];
  for (let i = start; i <= end; i++) if (!excluded.includes(i)) out.push(weeks[i]!);
  return out;
}

/**
 * Stand-in for the Web Worker: runs the engine in-process and records each job.
 * `settle` waits for every forecast started so far and lets React render the results.
 */
function makeRunner() {
  const jobs: ForecastJob[] = [];
  const pending: Promise<unknown>[] = [];
  const runner: ForecastRunner = {
    run: (job) => {
      jobs.push(job);
      const res = handleRequest({ id: 1, ...job } as Parameters<typeof handleRequest>[0]);
      const p = res.ok ? Promise.resolve(res.result) : Promise.reject(new Error(res.error));
      pending.push(p.catch(() => undefined));
      return p;
    },
    dispose: () => {},
  };
  const settle = () =>
    act(async () => {
      await Promise.all(pending);
    });
  return { runner, jobs, settle };
}

const lastJob = (jobs: ForecastJob[]) => jobs[jobs.length - 1]!;
const lastSample = (jobs: ForecastJob[]) => [...lastJob(jobs).input.sample];
const sentence = () => screen.findByText(/confident of finishing by/);
const resultsText = () => screen.getByRole('region', { name: 'Results' }).textContent;
const slider = (name: 'Window start' | 'Window end') => screen.getByRole('slider', { name });

beforeEach(() => {
  window.history.replaceState(null, '', '#');
});
afterEach(cleanup);

describe('App', () => {
  it('shows the title', () => {
    render(<App runner={makeRunner().runner} today={TODAY} />);
    expect(screen.getByRole('heading', { name: 'When Will It Be Done?' })).toBeTruthy();
  });

  it('shows the compare panel and can save the current forecast (AC-26)', async () => {
    localStorage.clear();
    const { runner, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    expect(screen.getByRole('region', { name: 'Compare scenarios' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await settle();
    await sentence();
    fireEvent.change(screen.getByLabelText('Scenario name'), { target: { value: 'Steady' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save current scenario' }));
    expect(screen.getByLabelText('Name of saved scenario Steady')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Completion week/ })).toBeTruthy();
    // Wired to the current scenario and its results: the saved entry holds this demo's history and percentiles.
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as {
      name: string;
      question: string;
      scenario: { history: { count: number }[] };
      percentiles: { percentile: number; value: number }[];
    }[];
    expect(saved).toHaveLength(1);
    expect(saved[0]!.name).toBe('Steady');
    expect(saved[0]!.question).toBe('A');
    expect(saved[0]!.scenario.history.map((w) => w.count)).toEqual(STEADY);
    expect(saved[0]!.percentiles.map((p) => p.percentile)).toEqual([50, 70, 85, 95]);
    localStorage.clear();
  });

  it('shows the Why this works panel (AC-23)', () => {
    render(<App runner={makeRunner().runner} today={TODAY} />);
    expect(screen.getByRole('heading', { name: 'Why this works' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Replay' })).toBeTruthy();
    expect(screen.getByTestId('why-chart')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Animated example of 20 simulation runs/ })).toBeTruthy();
    expect(screen.getByText('Show the runs as a table', { selector: 'summary' })).toBeTruthy();
  });

  it('forecasts from a demo dataset and shows the run chart (AC-12)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));
    await settle();
    await sentence();
    expect(screen.getByRole('group', { name: 'Weekly throughput run chart' })).toBeTruthy();
    expect(screen.getByTestId('week-19').getAttribute('data-state')).toBe('included');
    expect(screen.queryByTestId('week-20')).toBeNull();
  });

  it('forecasts from pasted CSV rows and shows them as a run chart (AC-12)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('tab', { name: 'CSV' }));
    // Week i starts on Monday 5 Jan 2026 + 7i days. One row is one completed item.
    const counts = [3, 0, 2, 5, 1, 4, 2, 0, 6, 3, 2, 4];
    const dayOf = (i: number) =>
      new Date(Date.UTC(2026, 0, 5 + 7 * i)).toISOString().slice(0, 10).split('-').reverse().join('/');
    const rows = counts.flatMap((c, i) => Array.from({ length: c }, () => dayOf(i)));
    fireEvent.change(screen.getByLabelText('Paste CSV text'), {
      target: { value: ['Completed', ...rows].join('\n') },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use this history' }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(counts));
    await settle();
    await sentence();
    expect(screen.getByTestId('week-11').getAttribute('data-state')).toBe('included');
    expect(screen.queryByTestId('week-12')).toBeNull();
  });

  it('forecasts from typed weekly table counts (AC-10) and warns about 6 weeks (AC-5)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Weekly table' }));
    for (let i = 0; i < 6; i++) fireEvent.click(screen.getByRole('button', { name: 'Add week' }));
    const counts = [2, 4, 3, 5, 4, 6];
    counts.forEach((c, i) => {
      fireEvent.change(screen.getByLabelText(`Items finished in week ${i + 1}`), { target: { value: String(c) } });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply counts' }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(counts));
    await settle();
    await sentence();
    expect(screen.getByRole('group', { name: 'Weekly throughput run chart' })).toBeTruthy();
    expect(screen.getByText(/Not much history/)).toBeTruthy();
  });

  it('the window handles choose the weeks sampled (AC-13)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));

    // Move the start handle right by 2 weeks: weeks 2..19 are sampled.
    fireEvent.keyDown(slider('Window start'), { key: 'ArrowRight' });
    fireEvent.keyDown(slider('Window start'), { key: 'ArrowRight' });
    await waitFor(() => expect(lastSample(jobs)).toEqual(expectedSample(STEADY, 2, 19)));

    // Move the end handle left by 1: weeks 2..18 are sampled.
    fireEvent.keyDown(slider('Window end'), { key: 'ArrowLeft' });
    await waitFor(() => expect(lastSample(jobs)).toEqual(expectedSample(STEADY, 2, 18)));
    expect(slider('Window start').getAttribute('aria-valuenow')).toBe('2');
    expect(slider('Window end').getAttribute('aria-valuenow')).toBe('18');
    expect(screen.getByTestId('week-19').getAttribute('data-state')).toBe('outside window');
    await settle();
    await sentence();
  });

  it('an excluded week is greyed out and not sampled, and including it again restores it (AC-14)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));

    fireEvent.click(screen.getByTestId('week-10'));
    await waitFor(() => expect(lastSample(jobs)).toEqual(expectedSample(STEADY, 0, 19, [10])));
    expect(lastSample(jobs)).toHaveLength(19);
    expect(screen.getByTestId('week-10').getAttribute('data-state')).toBe('excluded');
    expect(screen.getByTestId('week-10').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('week-10'));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));
    expect(screen.getByTestId('week-10').getAttribute('data-state')).toBe('included');
    await settle();
    await sentence();
  });

  it('6 weeks of history shows the warning and still forecasts (AC-5)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));
    // Shrink the window to week 0 only, then widen the end handle to 6 weeks.
    fireEvent.keyDown(slider('Window end'), { key: 'Home' });
    for (let i = 0; i < 5; i++) fireEvent.keyDown(slider('Window end'), { key: 'ArrowRight' });
    await waitFor(() => expect(lastSample(jobs)).toEqual(expectedSample(STEADY, 0, 5)));
    await settle();
    expect(screen.getByText(/Not much history/)).toBeTruthy();
    expect(await sentence()).toBeTruthy();
  });

  it('shows the seed under Advanced, and the same seed reproduces the results (AC-19)', async () => {
    const forecastWithSeed = async (seed: string) => {
      window.history.replaceState(null, '', '#');
      const r = makeRunner();
      const { unmount } = render(<App runner={r.runner} today={TODAY} />);
      fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
      const seedInput = screen.getByLabelText('Seed');
      expect(screen.getByText('Advanced', { selector: 'summary' }).closest('details')!.contains(seedInput)).toBe(true);
      fireEvent.change(seedInput, { target: { value: seed } });
      await waitFor(() => expect(lastJob(r.jobs).input.seed).toBe(Number(seed)));
      await r.settle();
      await sentence();
      const out = { text: resultsText(), sample: lastSample(r.jobs), shown: (seedInput as HTMLInputElement).value };
      unmount();
      return out;
    };
    const a = await forecastWithSeed('4242');
    const b = await forecastWithSeed('4242');
    expect(a.shown).toBe('4242');
    expect(b.shown).toBe('4242');
    expect(b.text).toBe(a.text);
    expect(b.sample).toEqual(a.sample);
  });

  it('a scenario encoded in the hash restores the same scenario and results (AC-6)', async () => {
    const first = makeRunner();
    const { unmount } = render(<App runner={first.runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Rollercoaster Team/ }));
    // Move the window start to week 1, exclude week 5, and change the seed.
    fireEvent.keyDown(slider('Window start'), { key: 'ArrowRight' });
    fireEvent.click(screen.getByTestId('week-5'));
    fireEvent.change(screen.getByLabelText('Seed'), { target: { value: '777' } });
    await waitFor(() => expect(lastSample(first.jobs)).toEqual(expectedSample(ROLLER, 1, 19, [5])));
    await first.settle();
    await sentence();
    const text1 = resultsText();
    const sample1 = lastSample(first.jobs);

    // The hash is written asynchronously: wait until it holds the final scenario.
    await waitFor(async () => {
      const s = await scenarioFromHash(window.location.hash);
      expect(s?.seed).toBe(777);
      expect(s?.excluded).toEqual([5]);
      expect(s?.window.start).toBe(1);
    });
    const hash = window.location.hash;
    unmount();

    // A fresh app (like a private window) opens the same link.
    window.history.replaceState(null, '', hash);
    const second = makeRunner();
    render(<App runner={second.runner} today={TODAY} />);
    await sentence();
    await second.settle();
    expect(resultsText()).toBe(text1);
    expect(lastSample(second.jobs)).toEqual(sample1);
    expect((screen.getByLabelText('Seed') as HTMLInputElement).value).toBe('777');
    expect(slider('Window start').getAttribute('aria-valuenow')).toBe('1');
    expect(screen.getByTestId('week-5').getAttribute('data-state')).toBe('excluded');
    expect(screen.getByTestId('week-0').getAttribute('data-state')).toBe('outside window');
  });

  it('shows the share bar with a forecast (AC-24, AC-25)', async () => {
    const { runner, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    expect(screen.queryByRole('group', { name: 'Share' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await settle();
    await sentence();
    const bar = await screen.findByRole('group', { name: 'Share' });
    expect(bar.querySelectorAll('button').length).toBe(3);
    expect(screen.getByRole('button', { name: 'Copy summary' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Print' })).toBeTruthy();
  });
});

/** Accessible name from aria-label, aria-labelledby, a <label>, or (for buttons) text content. */
function nameOf(el: Element): string {
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return aria;
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const t = by
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim();
    if (t) return t;
  }
  const labels = (el as HTMLInputElement).labels;
  if (labels && labels.length > 0) {
    const t = Array.from(labels)
      .map((l) => l.textContent ?? '')
      .join(' ')
      .trim();
    if (t) return t;
  }
  if (el.tagName === 'BUTTON') return (el.textContent ?? '').trim();
  return '';
}

describe('accessibility (AC-29)', () => {
  // Native controls plus the ARIA widgets built from divs and spans (window sliders, run chart weeks, tabs).
  const CONTROL_SELECTOR = 'input, select, textarea, button, [role="slider"], [role="button"], [role="tab"]';
  const audit = () => {
    const controls = Array.from(document.querySelectorAll(CONTROL_SELECTOR));
    expect(controls.length).toBeGreaterThan(5);
    const unnamed = controls.filter((c) => !nameOf(c)).map((c) => c.outerHTML.slice(0, 120));
    expect(unnamed).toEqual([]);
    // Keyboard reachable: no positive or negative tabindex on controls.
    const bad = controls.filter((c) => c.getAttribute('tabindex') !== null && c.getAttribute('tabindex') !== '0');
    expect(bad).toEqual([]);
  };

  it('the run chart sliders and week toggles are included in the audit and are named (AC-29, AC-13, AC-14)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));
    await settle();
    await sentence();
    const widgets = Array.from(document.querySelectorAll('[role="slider"], [role="button"][data-testid^="week-"]'));
    expect(widgets.length).toBe(STEADY.length + 2);
    expect(widgets.filter((w) => !nameOf(w))).toEqual([]);
    audit();
  });

  it('every control has an accessible name, across every input tab', async () => {
    const { runner, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await settle();
    await sentence();
    audit();
    fireEvent.click(screen.getByRole('tab', { name: 'CSV' }));
    fireEvent.change(screen.getByLabelText('Paste CSV text'), { target: { value: 'Completed\n05/01/2026\nbad' } });
    audit();
    for (const t of screen.getAllByRole('tab')) {
      fireEvent.click(t);
      audit();
    }
  });

  it('every control stays named after saving a scenario and opening the weekly table (AC-29, AC-26)', async () => {
    localStorage.clear();
    const { runner, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await settle();
    await sentence();
    fireEvent.change(screen.getByLabelText('Scenario name'), { target: { value: 'Steady' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save current scenario' }));
    audit();
    fireEvent.click(screen.getByRole('tab', { name: 'Weekly table' }));
    audit();
    localStorage.clear();
  });

  it('every input has a visible or visually hidden label that is not empty (AC-29)', async () => {
    const { runner, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await settle();
    await sentence();
    const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
    expect(inputs.length).toBeGreaterThan(3);
    const missing = inputs.filter((el) => !nameOf(el)).map((el) => el.outerHTML.slice(0, 120));
    expect(missing).toEqual([]);
  });

  it('the run chart weeks are keyboard operable: Enter excludes and Space includes (AC-29, AC-14)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));
    await settle();
    await sentence();
    const week = screen.getByTestId('week-3');
    expect(week.getAttribute('role')).toBe('button');
    expect(week.getAttribute('tabindex')).toBe('0');
    fireEvent.keyDown(week, { key: 'Enter' });
    await waitFor(() => expect(lastSample(jobs)).toEqual(expectedSample(STEADY, 0, 19, [3])));
    fireEvent.keyDown(week, { key: ' ' });
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));
    await settle();
  });

  it('the week toggles and tabs are all keyboard reachable (tabindex 0, or a native button) (AC-29)', async () => {
    const { runner, jobs, settle } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await waitFor(() => expect(lastSample(jobs)).toEqual(STEADY));
    await settle();
    await sentence();
    const weeks = Array.from(document.querySelectorAll('[data-testid^="week-"]'));
    expect(weeks.length).toBe(STEADY.length);
    const unreachable = weeks.filter((w) => w.getAttribute('tabindex') !== '0').map((w) => w.getAttribute('data-testid'));
    expect(unreachable).toEqual([]);
    for (const t of screen.getAllByRole('tab')) expect(t.tagName).toBe('BUTTON');
  });
});

describe('responsiveness while the worker runs (AC-7)', () => {
  it('the UI stays usable while a 10,000-run forecast is still pending', async () => {
    // A runner that never answers: the forecast stays "running", like a slow worker.
    const pending: ForecastRunner = { run: () => new Promise(() => {}), dispose: () => {} };
    render(<App runner={pending} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    expect(await screen.findByText('Running the forecast…')).toBeTruthy();
    // Other controls still respond while the run is pending.
    fireEvent.click(screen.getByRole('tab', { name: 'CSV' }));
    expect(screen.getByRole('tab', { name: 'CSV' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.change(screen.getByLabelText('Seed'), { target: { value: '9' } });
    expect((screen.getByLabelText('Seed') as HTMLInputElement).value).toBe('9');
    expect(screen.getByText('Running the forecast…')).toBeTruthy();
  });
});

describe('performance (AC-7)', () => {
  it('10,000 runs finish well under a second in the engine', () => {
    const run = () =>
      handleRequest({
        id: 1,
        question: 'A',
        input: { sample: ROLLER, remaining: 60, startDate: TODAY, seed: 7, runs: 10000 },
      });
    run();
    const t0 = performance.now();
    const res = run();
    const ms = performance.now() - t0;
    expect(res.ok).toBe(true);
    expect(ms).toBeLessThan(1000);
  });
});

describe('default dates', () => {
  const dates = (c: HTMLElement) => [...c.querySelectorAll<HTMLInputElement>('input[type=date]')].map((i) => i.value);

  it('starts today and targets 8 weeks later (AC-15, AC-16)', () => {
    const { container } = render(<App runner={makeRunner().runner} today={TODAY} />);
    expect(dates(container)).toEqual([TODAY]);
    fireEvent.click(screen.getByLabelText(/Question B/));
    expect(dates(container)).toEqual([TODAY, '2026-08-05']);
  });

  it('keeps the dates saved in a shared link (AC-6)', async () => {
    const shared = { ...defaultScenario('2025-03-03'), question: 'B' as const };
    window.history.replaceState(null, '', await scenarioToHash(shared));
    const { container } = render(<App runner={makeRunner().runner} today={TODAY} />);
    await waitFor(() => expect(dates(container)).toEqual(['2025-03-03', '2025-04-28']));
  });
});
