// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { simulateA, simulateB } from '../engine/simulate.js';
import { defaultScenario } from '../state/scenario.js';
import { loadScenarios } from '../state/savedScenarios.js';
import { ComparePanel } from './ComparePanel.js';

const resA = simulateA({ sample: [3, 4, 5, 2], startDate: '2026-06-01', seed: 1, remaining: 30, runs: 500 });
const resB = simulateB({ sample: [3, 4, 5, 2], startDate: '2026-06-01', targetDate: '2026-09-01', seed: 1, runs: 500 });
const scenA = defaultScenario();
const scenB = { ...defaultScenario(), question: 'B' as const };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function save(name: string) {
  fireEvent.change(screen.getByLabelText('Scenario name'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Save current scenario' }));
}

describe('ComparePanel', () => {
  it('disables saving without a forecast', () => {
    render(<ComparePanel scenario={scenA} result={null} />);
    expect((screen.getByRole('button', { name: 'Save current scenario' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('saves, persists across remounts, renames and deletes', () => {
    const { unmount } = render(<ComparePanel scenario={scenA} result={resA} />);
    save('Base');
    expect(loadScenarios()).toHaveLength(1);
    unmount();
    render(<ComparePanel scenario={scenA} result={resA} />);
    const input = screen.getByLabelText('Name of saved scenario Base');
    fireEvent.change(input, { target: { value: 'Plan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rename Base' }));
    expect(loadScenarios()[0]!.name).toBe('Plan');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Plan' }));
    expect(loadScenarios()).toHaveLength(0);
  });

  it('refuses a fourth scenario with a message', () => {
    render(<ComparePanel scenario={scenA} result={resA} />);
    save('One');
    save('Two');
    save('Three');
    expect(screen.queryByRole('alert')).toBeNull();
    save('Four');
    expect(screen.getByRole('alert').textContent).toMatch(/up to 3/);
    expect(loadScenarios()).toHaveLength(3);
  });

  it('draws four percentile lines with 85 highlighted, and a data table', () => {
    render(<ComparePanel scenario={scenA} result={resA} />);
    save('One');
    save('Two');
    expect(screen.getByRole('img', { name: /Completion week/ })).toBeTruthy();
    for (const p of [50, 70, 95]) expect(screen.getByTestId(`line-${p}`)).toBeTruthy();
    expect(screen.getByTestId('line-85')).toBeTruthy();
    const table = screen.getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(3);
  });

  it('shows one question at a time, with a switch only when both are saved', () => {
    const { rerender } = render(<ComparePanel scenario={scenA} result={resA} />);
    save('Alpha');
    expect(screen.queryByRole('group', { name: 'Question to compare' })).toBeNull();
    rerender(<ComparePanel scenario={scenB} result={resB} />);
    save('Beta');
    const sw = screen.getByRole('group', { name: 'Question to compare' });
    const [btnA, btnB] = within(sw).getAllByRole('button');
    expect(btnA!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('img', { name: /Completion week/ })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'Alpha', hidden: true })).toBeTruthy();
    expect(screen.queryByRole('cell', { name: 'Beta', hidden: true })).toBeNull();
    fireEvent.click(btnB!);
    expect(screen.getByRole('img', { name: /Items completed/ })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'Beta', hidden: true })).toBeTruthy();
    expect(screen.queryByRole('cell', { name: 'Alpha', hidden: true })).toBeNull();
  });
});
