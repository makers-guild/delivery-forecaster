// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WhyPanel } from './WhyPanel.js';

function mockMotion(reduce: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: reduce && q.includes('reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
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

  it('animates 20 runs and replay restarts them', () => {
    render(<WhyPanel />);
    expect(screen.getByText('Showing 0 of 20 runs.')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(400 * 25);
    });
    expect(screen.getByText('Showing 20 of 20 runs.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(screen.getByText('Showing 0 of 20 runs.')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(400 * 3);
    });
    expect(screen.getByText('Showing 3 of 20 runs.')).toBeTruthy();
  });

  it('provides a table of the 20 runs, the same on every render (AC-28)', () => {
    const { unmount } = render(<WhyPanel />);
    const read = () => [...screen.getAllByRole('row', { hidden: true })].map((r) => r.textContent);
    const first = read();
    expect(first).toHaveLength(21);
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
});
