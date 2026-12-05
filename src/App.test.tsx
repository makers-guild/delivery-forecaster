// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from './App.js';
import { handleRequest } from './worker/forecast.worker.js';
import type { ForecastJob, ForecastRunner } from './worker/forecastClient.js';

const TODAY = '2026-06-10';

/** Stand-in for the Web Worker: runs the engine in-process and records each job. */
function makeRunner() {
  const jobs: ForecastJob[] = [];
  const runner: ForecastRunner = {
    run: (job) => {
      jobs.push(job);
      const res = handleRequest({ id: 1, ...job } as Parameters<typeof handleRequest>[0]);
      return res.ok ? Promise.resolve(res.result) : Promise.reject(new Error(res.error));
    },
    dispose: () => {},
  };
  return { runner, jobs };
}

const lastSample = (jobs: ForecastJob[]) => [...jobs[jobs.length - 1]!.input.sample];
const sentence = () => screen.findByText(/confident of finishing by/);

beforeEach(() => {
  window.history.replaceState(null, '', '#');
});
afterEach(cleanup);

describe('App', () => {
  it('shows the title', () => {
    render(<App runner={makeRunner().runner} today={TODAY} />);
    expect(screen.getByRole('heading', { name: 'When Will It Be Done?' })).toBeTruthy();
  });

  it('forecasts from a demo dataset and shows the run chart (AC-12)', async () => {
    const { runner, jobs } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await sentence();
    expect(screen.getByRole('group', { name: 'Weekly throughput run chart' })).toBeTruthy();
    expect(lastSample(jobs)).toHaveLength(20);
  });

  it('forecasts from typed weekly table counts (AC-10) and warns about 6 weeks (AC-5)', async () => {
    const { runner, jobs } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Weekly table' }));
    for (let i = 0; i < 6; i++) fireEvent.click(screen.getByRole('button', { name: 'Add week' }));
    const counts = [2, 4, 3, 5, 4, 6];
    counts.forEach((c, i) => {
      fireEvent.change(screen.getByLabelText(`Items finished in week ${i + 1}`), { target: { value: String(c) } });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply counts' }));
    await sentence();
    expect(lastSample(jobs)).toEqual(counts);
    expect(screen.getByText(/Not much history/)).toBeTruthy();
  });

  it('window and exclusions change the sample (AC-13, AC-14)', async () => {
    const { runner, jobs } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await sentence();
    expect(lastSample(jobs)).toHaveLength(20);

    // Move the window start right by 2 weeks: 18 weeks sampled.
    const start = screen.getByRole('slider', { name: 'Window start' });
    fireEvent.keyDown(start, { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Window start' }), { key: 'ArrowRight' });
    await waitFor(() => expect(lastSample(jobs)).toHaveLength(18));

    // Exclude a week inside the window: 17 weeks, and it is shown as excluded.
    fireEvent.click(screen.getByTestId('week-10'));
    await waitFor(() => expect(lastSample(jobs)).toHaveLength(17));
    expect(screen.getByTestId('week-10').getAttribute('data-state')).toBe('excluded');
    expect(screen.getByTestId('week-0').getAttribute('data-state')).toBe('outside window');
  });

  it('6 weeks shows the warning and still forecasts (AC-5)', async () => {
    const { runner, jobs } = makeRunner();
    render(<App runner={runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Steady Squad/ }));
    await sentence();
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Window end' }), { key: 'Home' });
    // Window is now week 0 only; widen end to 6 weeks with the arrow key.
    for (let i = 0; i < 5; i++) {
      fireEvent.keyDown(screen.getByRole('slider', { name: 'Window end' }), { key: 'ArrowRight' });
    }
    await waitFor(() => expect(lastSample(jobs)).toHaveLength(6));
    expect(screen.getByText(/Not much history/)).toBeTruthy();
    expect(await sentence()).toBeTruthy();
  });

  it('restores the same scenario and results from the URL hash (AC-6, AC-19)', async () => {
    const first = makeRunner();
    const { unmount } = render(<App runner={first.runner} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: /Load Rollercoaster Team/ }));
    await sentence();
    const before = window.location.hash;
    fireEvent.change(screen.getByLabelText('Seed'), { target: { value: '777' } });
    await waitFor(() => expect(window.location.hash).not.toBe(before));
    await waitFor(() => expect(window.location.hash.startsWith('#s=')).toBe(true));
    const hash = window.location.hash;
    const text1 = (await sentence()).textContent;
    const sample1 = lastSample(first.jobs);
    unmount();

    // A fresh app (like a private window) opens the same link.
    window.history.replaceState(null, '', hash);
    const second = makeRunner();
    render(<App runner={second.runner} today={TODAY} />);
    const text2 = (await sentence()).textContent;
    expect(text2).toBe(text1);
    expect(lastSample(second.jobs)).toEqual(sample1);
    expect((screen.getByLabelText('Seed') as HTMLInputElement).value).toBe('777');
  });
});
