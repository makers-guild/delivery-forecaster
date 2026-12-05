// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QuestionForm, type QuestionFormValues } from './QuestionForm.js';
import { defaultScenario } from '../state/scenario.js';

afterEach(cleanup);

const base = (): QuestionFormValues => {
  const s = defaultScenario();
  return {
    question: 'A',
    remainingLow: s.remainingLow,
    remainingHigh: s.remainingHigh,
    startDate: s.startDate,
    targetDate: s.targetDate,
    scopeLow: 0,
    scopeHigh: 0,
    seed: s.seed,
    runs: s.runs,
  };
};

function Harness({ onChange }: { onChange: (p: Partial<QuestionFormValues>) => void }) {
  const [v, setV] = useState(base());
  return (
    <QuestionForm
      value={v}
      onChange={(p) => {
        onChange(p);
        setV((x) => ({ ...x, ...p }));
      }}
    />
  );
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('QuestionForm', () => {
  it('shows Question A inputs by default and Question B inputs after switching', () => {
    render(<Harness onChange={vi.fn()} />);
    expect(screen.getByLabelText(/Remaining items \(low/)).toBeTruthy();
    expect(screen.queryByLabelText('Target date')).toBeNull();
    fireEvent.click(screen.getByLabelText(/Question B/));
    expect(screen.getByLabelText('Target date')).toBeTruthy();
    expect(screen.getByLabelText('Start date')).toBeTruthy();
    expect(screen.queryByLabelText(/Remaining items/)).toBeNull();
  });

  it('accepts a single number and a range for remaining items', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    type('Remaining items (low, or the single number)', '40');
    expect(onChange).toHaveBeenLastCalledWith({ remainingLow: 40, remainingHigh: 40 });
    type('Remaining items (high, optional)', '60');
    expect(onChange).toHaveBeenLastCalledWith({ remainingLow: 40, remainingHigh: 60 });
  });

  it('rejects bad remaining items', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    type('Remaining items (low, or the single number)', '4.5');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    type('Remaining items (low, or the single number)', '50');
    type('Remaining items (high, optional)', '20');
    expect(screen.getByText('High must not be below low.')).toBeTruthy();
    expect(onChange).toHaveBeenLastCalledWith({ remainingLow: 50, remainingHigh: 50 });
  });

  it('validates dates for Question B', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/Question B/));
    onChange.mockClear();
    type('Target date', '2025-01-01');
    expect(screen.getByText('Target date must be after the start date.')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    type('Target date', '2026-06-01');
    expect(onChange).toHaveBeenLastCalledWith({ targetDate: '2026-06-01' });
    type('Start date', '2026-02-02');
    expect(onChange).toHaveBeenLastCalledWith({ startDate: '2026-02-02' });
  });

  it('takes optional low–high scope change and validates it', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    type('Scope change low (%)', '10');
    type('Scope change high (%)', '30');
    expect(onChange).toHaveBeenLastCalledWith({ scopeLow: 10, scopeHigh: 30 });
    type('Scope change high (%)', '5');
    expect(screen.getByText('High must not be below low.')).toBeTruthy();
    type('Scope change high (%)', 'abc');
    expect(screen.getByText('Enter a percentage, for example 20.')).toBeTruthy();
  });

  it('shows the seed and runs (default 10,000) in Advanced and edits them', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    expect((screen.getByLabelText('Seed') as HTMLInputElement).value).toBe('12345');
    expect((screen.getByLabelText('Number of runs') as HTMLInputElement).value).toBe('10000');
    expect(screen.getByText('Advanced').tagName).toBe('SUMMARY');
    type('Seed', '777');
    expect(onChange).toHaveBeenLastCalledWith({ seed: 777 });
    type('Number of runs', '5000');
    expect(onChange).toHaveBeenLastCalledWith({ runs: 5000 });
    type('Number of runs', '5');
    expect(screen.getByText(/Enter a whole number from 100/)).toBeTruthy();
    type('Seed', '-1');
    expect(onChange).toHaveBeenLastCalledWith({ runs: 5000 });
  });

  it('new seed button sets a different valid seed and updates the field', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'New seed' }));
    const patch = onChange.mock.calls.at(-1)![0] as { seed: number };
    expect(Number.isInteger(patch.seed)).toBe(true);
    expect((screen.getByLabelText('Seed') as HTMLInputElement).value).toBe(String(patch.seed));
  });

  it('labels every input and keeps controls native for keyboard use', () => {
    render(<Harness onChange={vi.fn()} />);
    const controls = [...document.querySelectorAll('input, button')] as HTMLElement[];
    for (const c of controls) {
      if (c.tagName === 'BUTTON') {
        expect(c.textContent?.trim()).toBeTruthy();
      } else {
        expect((c as HTMLInputElement).labels?.length).toBeGreaterThan(0);
      }
      expect(c.tabIndex).toBeGreaterThanOrEqual(0);
    }
  });
});
