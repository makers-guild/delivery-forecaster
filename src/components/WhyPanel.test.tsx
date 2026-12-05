// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { percentileA } from '../engine/percentiles.js';
import { simulateA } from '../engine/simulate.js';
import { EXAMPLE_RUNS, EXAMPLE_SEED, WhyPanel } from './WhyPanel.js';

// The component keeps its sample and remaining items private, so the test states them here.
const EXAMPLE_SAMPLE = [3, 5, 4, 2, 6, 4, 3, 5];
const EXAMPLE_REMAINING = 20;

function mockMotion(reduce: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: reduce && q.includes('reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

/** The weeks-per-run the engine produces for the example, with the same fixed seed. */
function engineWeeks(): number[] {
  const r = simulateA({
    sample: EXAMPLE_SAMPLE,
    remaining: EXAMPLE_REMAINING,
    startDate: '2026-01-05',
    seed: EXAMPLE_SEED,
    runs: EXAMPLE_RUNS,
  });
  return Array.from(r.results);
}

beforeEach(() => {
  vi.useFakeTimers();
  mockMotion(false);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('WhyPanel', () => {
  it('explains the 85th percentile, story points and the limits (AC-23)', () => {
    render(<WhyPanel />);
    expect(screen.getByRole('heading', { name: 'Why this works' })).toBeTruthy();
    expect(screen.getByText(/85th percentile for commitments/)).toBeTruthy();
    expect(screen.getByText(/story points/i, { selector: 'h3' })).toBeTruthy();
    expect(screen.getByText(/look like the sampled ones/)).toBeTruthy();
  });

  it('animates 20 runs and replay restarts them (AC-23)', () => {
    render(<WhyPanel />);
    expect(screen.getByText('Showing 0 of 20 runs.')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(400 * 25);
    });
    expect(screen.getByText('Showing 20 of 20 runs.')).toBeTruthy();
    expect(screen.getByTestId('why-run-19')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(screen.getByText('Showing 0 of 20 runs.')).toBeTruthy();
    // The bars are removed on replay and drawn again one by one.
    expect(screen.queryByTestId('why-run-0')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(400 * 3);
    });
    expect(screen.getByText('Showing 3 of 20 runs.')).toBeTruthy();
    expect(screen.getByTestId('why-run-2')).toBeTruthy();
    expect(screen.queryByTestId('why-run-3')).toBeNull();
  });

  it('the animated example is driven by the engine with a fixed seed (AC-23)', () => {
    render(<WhyPanel />);
    act(() => {
      vi.advanceTimersByTime(400 * 25);
    });
    const expected = engineWeeks();
    expect(expected).toHaveLength(20);
    // Every bar in the SVG is drawn once per run.
    const svg = screen.getByTestId('why-chart');
    expect(svg.querySelectorAll('rect')).toHaveLength(20);
    // The 85% marker is the 85th percentile of the engine's 20 runs.
    const p85 = percentileA(expected, 85);
    expect(screen.getByText(`85%: ${p85} weeks`)).toBeTruthy();
  });

  it('provides a table of the 20 runs that matches the engine, the same on every render (AC-28)', () => {
    const { unmount } = render(<WhyPanel />);
    const read = () => [...screen.getAllByRole('row', { hidden: true })].map((r) => r.textContent);
    const first = read();
    expect(first).toHaveLength(21);
    // Each data row shows the run number and the weeks the engine computed for it.
    const expected = engineWeeks();
    const rows = screen.getAllByRole('row', { hidden: true }).slice(1);
    rows.forEach((row, i) => {
      const cells = row.querySelectorAll('th, td');
      expect(cells[0]!.textContent).toBe(String(i + 1));
      expect(cells[1]!.textContent).toBe(String(expected[i]));
    });
    unmount();
    render(<WhyPanel />);
    expect(read()).toEqual(first);
  });

  it('shows all runs at once with reduced motion (AC-29)', () => {
    mockMotion(true);
    render(<WhyPanel />);
    expect(screen.getByText('Showing 20 of 20 runs.')).toBeTruthy();
    expect(screen.getByTestId('why-run-19')).toBeTruthy();
    // Replay is a real button, so it works from the keyboard.
    expect(screen.getByRole('button', { name: 'Replay' }).tagName).toBe('BUTTON');
  });

  it('is keyboard operable: Replay can take focus and the runs table opens from its summary (AC-29)', () => {
    render(<WhyPanel />);
    const replay = screen.getByRole('button', { name: 'Replay' }) as HTMLButtonElement;
    expect(replay.disabled).toBe(false);
    expect(replay.tabIndex).not.toBe(-1);
    replay.focus();
    expect(document.activeElement).toBe(replay);

    const summary = screen.getByText('Show the runs as a table', { selector: 'summary' });
    expect(summary.tagName).toBe('SUMMARY');
    expect(summary.closest('details')).not.toBeNull();
    summary.focus();
    expect(document.activeElement).toBe(summary);
  });
});
