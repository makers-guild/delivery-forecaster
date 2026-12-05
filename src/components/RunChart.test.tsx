// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { useReducer } from 'react';
import { expect, it } from 'vitest';
import { RunChart } from './RunChart.js';
import { defaultScenario, scenarioReducer } from '../state/scenario.js';
import type { Scenario } from '../state/scenario.js';

const weeks = Array.from({ length: 6 }, (_, i) => ({ start: `2026-01-0${i + 1}`, label: `W${i + 1}`, count: i + 1 }));
let latest: Scenario;

function Harness() {
  const [s, dispatch] = useReducer(scenarioReducer, undefined, () => {
    const d = defaultScenario();
    return scenarioReducer(d, { type: 'setHistory', history: weeks });
  });
  latest = s;
  return (
    <RunChart
      weeks={s.history}
      window={s.window}
      excluded={s.excluded}
      onWindowChange={(start, end) => dispatch({ type: 'setWindow', start, end })}
      onToggleExclude={(index) => dispatch({ type: 'toggleExclude', index })}
    />
  );
}

it('moves the window start with arrow keys and exposes aria-valuetext', () => {
  render(<Harness />);
  const start = screen.getByRole('slider', { name: 'Window start' });
  fireEvent.keyDown(start, { key: 'ArrowRight' });
  fireEvent.keyDown(start, { key: 'ArrowRight' });
  expect(latest.window).toEqual({ start: 2, end: 5 });
  expect(start.getAttribute('aria-valuetext')).toContain('W3');
  expect(start.getAttribute('aria-valuenow')).toBe('2');
});

it('moves the window end and never crosses the start', () => {
  render(<Harness />);
  const end = screen.getByRole('slider', { name: 'Window end' });
  fireEvent.keyDown(end, { key: 'ArrowLeft' });
  expect(latest.window.end).toBe(4);
  fireEvent.keyDown(end, { key: 'Home' });
  expect(latest.window).toEqual({ start: 0, end: 0 });
});

it('toggles exclusion by click and keyboard, and greys excluded and out-of-window weeks', () => {
  render(<Harness />);
  const w2 = screen.getByTestId('week-2');
  expect(w2.getAttribute('tabindex')).toBe('0');
  fireEvent.keyDown(w2, { key: 'Enter' });
  expect(latest.excluded).toEqual([2]);
  expect(screen.getByTestId('week-2').getAttribute('data-state')).toBe('excluded');
  fireEvent.keyDown(screen.getByTestId('week-2'), { key: ' ' });
  expect(latest.excluded).toEqual([]);
  fireEvent.click(screen.getByTestId('week-4'));
  expect(latest.excluded).toEqual([4]);
  fireEvent.keyDown(screen.getByRole('slider', { name: 'Window start' }), { key: 'ArrowRight' });
  expect(screen.getByTestId('week-0').getAttribute('data-state')).toBe('outside window');
});

it('provides the data as a table', () => {
  render(<Harness />);
  expect(screen.getByRole('table', { name: 'Weekly throughput' })).toBeTruthy();
});
