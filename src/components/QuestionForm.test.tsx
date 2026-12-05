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

  it('AC-15: shows the start date (default from the scenario) and rejects an empty start date', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    expect((screen.getByLabelText('Start date') as HTMLInputElement).value).toBe('2026-01-05');
    type('Start date', '');
    expect(screen.getByText('Enter a valid date.')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ startDate: '' }));
  });

  it('AC-15: clearing the high end of remaining items gives a single number', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    type('Remaining items (low, or the single number)', '40');
    type('Remaining items (high, optional)', '60');
    type('Remaining items (high, optional)', '');
    expect(onChange).toHaveBeenLastCalledWith({ remainingLow: 40, remainingHigh: 40 });
  });

  it('AC-15: rejects zero remaining items for a single number and blank low', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    type('Remaining items (low, or the single number)', '0');
    expect(screen.getByText('Enter at least 1 item.')).toBeTruthy();
    type('Remaining items (low, or the single number)', '');
    expect(screen.getByText('Enter a whole number of 0 or more.')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('AC-16: Question B target date must be after the start date and is emitted when valid', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/Question B/));
    onChange.mockClear();
    type('Target date', '2026-01-05');
    expect(screen.getByText('Target date must be after the start date.')).toBeTruthy();
    type('Target date', 'not a date');
    expect(screen.getByText('Enter a valid date.')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    type('Target date', '2026-03-30');
    expect(onChange).toHaveBeenLastCalledWith({ targetDate: '2026-03-30' });
  });

  it('AC-17: scope change bounds: -100 is the floor, blank is rejected, equal low and high are accepted', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    type('Scope change low (%)', '-150');
    expect(screen.getByText('Must be -100 or more.')).toBeTruthy();
    type('Scope change low (%)', '');
    expect(screen.getByText('Enter a percentage, for example 10.')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    type('Scope change low (%)', '10');
    type('Scope change high (%)', '10');
    expect(onChange).toHaveBeenLastCalledWith({ scopeLow: 10, scopeHigh: 10 });
  });

  it('AC-19: seed and run count limits are enforced and the default run count is 10,000', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    expect((screen.getByLabelText('Number of runs') as HTMLInputElement).value).toBe('10000');
    type('Seed', '4294967296');
    expect(screen.getByText(/Enter a whole number from 0 to 4294967295/)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    type('Seed', '4294967295');
    expect(onChange).toHaveBeenLastCalledWith({ seed: 4294967295 });
    type('Number of runs', '100000');
    expect(onChange).toHaveBeenLastCalledWith({ runs: 100000 });
    type('Number of runs', '100001');
    expect(screen.getByText(/Enter a whole number from 100 to 100000/)).toBeTruthy();
  });

  it('AC-29: Question switch is a labelled radio group and the New seed button is keyboard reachable', () => {
    render(<Harness onChange={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'Question' })).toBeTruthy();
    const a = screen.getByRole('radio', { name: /Question A/ }) as HTMLInputElement;
    const b = screen.getByRole('radio', { name: /Question B/ }) as HTMLInputElement;
    expect(a.checked).toBe(true);
    expect(b.checked).toBe(false);
    expect(a.tabIndex).toBeGreaterThanOrEqual(0);
    expect(b.tabIndex).toBeGreaterThanOrEqual(0);
    const newSeed = screen.getByRole('button', { name: 'New seed' });
    expect(newSeed.tabIndex).toBeGreaterThanOrEqual(0);
  });
});
