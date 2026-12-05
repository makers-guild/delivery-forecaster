// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { healthChecks } from '../engine/health.js';
import { simulateA, simulateB } from '../engine/simulate.js';
import { ResultsPanel } from './ResultsPanel.js';

const START = '2027-01-04';
const steady = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
const varied = [3, 7, 4, 5, 6, 3, 5, 7, 4, 6];

const resultA = simulateA({ sample: steady, startDate: START, seed: 1, remaining: 50, runs: 500 });
const resultB = simulateB({ sample: varied, startDate: START, seed: 1, targetDate: '2027-02-15', runs: 2000 });

it('shows the A sentence, percentile table, histogram and data table (AC-15, AC-28)', () => {
  render(<ResultsPanel result={resultA} startDate={START} warnings={[]} />);
  expect(screen.getByText(/We're 85% confident of finishing by/).textContent).toBe(
    "We're 85% confident of finishing by 15 March 2027.",
  );
  const table = screen.getByRole('table', { name: 'Completion date by confidence' });
  expect(within(table).getAllByRole('row')).toHaveLength(5);
  expect(within(table).getByText('50%')).toBeTruthy();
  expect(within(table).getByText('95%')).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Histogram of completion dates' })).toBeTruthy();
  expect(screen.getByRole('table', { name: 'Histogram of completion dates: data' })).toBeTruthy();
});

it('highlights only the 85% bar and row (AC-30)', () => {
  render(<ResultsPanel result={resultB} startDate={START} targetDate="2027-02-15" warnings={[]} />);
  expect(screen.getAllByTestId('bar-marker')).toHaveLength(1);
  expect(screen.getAllByTestId('bar').length).toBeGreaterThan(0);
  const rows = screen.getAllByRole('row').filter((r) => r.getAttribute('data-highlight') === 'true');
  expect(rows).toHaveLength(1);
  expect(rows[0]!.textContent).toContain('85%');
});

it('reads B as at least N items (AC-16)', () => {
  render(<ResultsPanel result={resultB} startDate={START} targetDate="2027-02-15" warnings={[]} />);
  const at85 = resultB.rows.find((r) => r.percentile === 85)!.value;
  expect(screen.getByText(`at least ${at85} items`)).toBeTruthy();
  expect(screen.getAllByText(/^At least \d+ items$/)).toHaveLength(4);
  expect(screen.getByRole('img', { name: 'Histogram of items completed' })).toBeTruthy();
  expect(screen.getByRole('table', { name: 'Histogram of items completed: data' })).toBeTruthy();
});

it('shows the more than 1,000 weeks message', () => {
  const capped = simulateA({ sample: [0, 0, 0, 1], startDate: START, seed: 1, remaining: 5000, runs: 50 });
  render(<ResultsPanel result={capped} startDate={START} warnings={[]} />);
  expect(screen.getAllByText(/more than 1,000 weeks/i).length).toBeGreaterThan(0);
});

it('shows the less than a week away message', () => {
  const soon = simulateB({ sample: varied, startDate: START, seed: 1, targetDate: '2027-01-08', runs: 50 });
  render(<ResultsPanel result={soon} startDate={START} warnings={[]} />);
  expect(screen.getByText(/less than a week away/)).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
});

it('shows the no-forecast message', () => {
  render(<ResultsPanel result={null} startDate={START} message="Every week in the sample is 0." warnings={[]} />);
  expect(screen.getByRole('status').textContent).toBe('Every week in the sample is 0.');
});

it('shows the not-much-history warning and still shows the forecast (AC-5)', () => {
  const sample = [4, 5, 6, 5, 4, 6];
  const result = simulateA({ sample, startDate: START, seed: 3, remaining: 20, runs: 200 });
  const warnings = healthChecks({ sample, remainingHigh: 20 });
  render(<ResultsPanel result={result} startDate={START} warnings={warnings} />);
  expect(screen.getByText(/Not much history/)).toBeTruthy();
  expect(screen.getByText(/We're 85% confident of finishing by/)).toBeTruthy();
});

it('shows process change, zero weeks and large backlog warnings (AC-20, AC-21, AC-22)', () => {
  const sample = [1, 0, 1, 0, 0, 1, 8, 9, 10, 9];
  const warnings = healthChecks({ sample, remainingHigh: 500 });
  render(<ResultsPanel result={null} startDate={START} message="x" warnings={warnings} />);
  expect(screen.getByText(/process may have changed/)).toBeTruthy();
  expect(screen.getByText(/Many weeks with nothing finished/)).toBeTruthy();
  expect(screen.getByText(/Very large backlog/)).toBeTruthy();
});
