// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { simulateA } from '../engine/simulate.js';
import { defaultScenario } from '../state/scenario.js';
import { ShareBar } from './ShareBar.js';

const scenario = {
  ...defaultScenario(),
  history: [{ start: '2026-01-05', label: '5 Jan', count: 5 }],
  window: { start: 0, end: 0 },
};
const result = simulateA({ sample: [5], startDate: scenario.startDate, seed: scenario.seed, remaining: 30 });

let writeText: ReturnType<typeof vi.fn>;
beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ShareBar (AC-24, AC-25, AC-29)', () => {
  it('Copy summary writes the summary and shows a status', async () => {
    render(<ShareBar scenario={scenario} result={result} warnings={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain("We're 85% confident of finishing by");
    expect(text).toContain('#s=');
    expect(await screen.findByText('Summary copied to the clipboard.')).toBeTruthy();
  });

  it('Copy link writes a link with the scenario', async () => {
    render(<ShareBar scenario={scenario} result={result} warnings={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0]![0]).toContain('#s=');
    expect(await screen.findByText('Link copied to the clipboard.')).toBeTruthy();
  });

  it('reports a failed copy', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    render(<ShareBar scenario={scenario} result={result} warnings={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    expect(await screen.findByText(/Could not copy/)).toBeTruthy();
  });

  it('reports a failed copy when the browser has no clipboard', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    render(<ShareBar scenario={scenario} result={result} warnings={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText(/Could not copy/)).toBeTruthy();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('every share control is a native, labelled button and the status is a live region (AC-29)', () => {
    render(<ShareBar scenario={scenario} result={result} warnings={[]} />);
    const bar = screen.getByRole('group', { name: 'Share' });
    const buttons = within(bar).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Copy summary', 'Copy link', 'Print']);
    for (const b of buttons) {
      expect(b.tagName).toBe('BUTTON');
      expect(b.getAttribute('type')).toBe('button');
    }
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('Print calls window.print', () => {
    const print = vi.fn();
    window.print = print;
    render(<ShareBar scenario={scenario} result={result} warnings={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    expect(print).toHaveBeenCalledTimes(1);
  });
});
