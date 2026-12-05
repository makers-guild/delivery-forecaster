// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WeeklyTable } from './WeeklyTable.js';

afterEach(cleanup);

describe('WeeklyTable', () => {
  // AC-10: typing counts into the table feeds the forecast.
  it('labels every input and applies typed counts', () => {
    const onApply = vi.fn();
    render(<WeeklyTable weeks={[1, 2]} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText('Items finished in week 2'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply counts' }));
    expect(onApply).toHaveBeenCalledWith([1, 9]);
  });

  it('applies zero as a valid count', () => {
    const onApply = vi.fn();
    render(<WeeklyTable weeks={[3]} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText('Items finished in week 1'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply counts' }));
    expect(onApply).toHaveBeenCalledWith([0]);
  });

  it('trims surrounding spaces and applies the number as a number', () => {
    const onApply = vi.fn();
    render(<WeeklyTable weeks={[1]} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText('Items finished in week 1'), { target: { value: '  7 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply counts' }));
    expect(onApply).toHaveBeenCalledWith([7]);
  });

  it('adds and removes weeks', () => {
    const onApply = vi.fn();
    render(<WeeklyTable weeks={[1, 2]} onApply={onApply} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add week' }));
    fireEvent.change(screen.getByLabelText('Items finished in week 3'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove week 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply counts' }));
    expect(onApply).toHaveBeenCalledWith([2, 4]);
  });

  it('disables applying when every week has been removed', () => {
    render(<WeeklyTable weeks={[1]} onApply={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove week 1' }));
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect((screen.getByRole('button', { name: 'Apply counts' }) as HTMLButtonElement).disabled).toBe(true);
  });

  // AC-10 / AC-29: only whole numbers >= 0 are valid; invalid cells are flagged and block applying.
  it.each(['-1', '2.5', 'abc', '', '+3', '3.0', '1e3', '3 items'])(
    'flags %j and blocks applying',
    (bad) => {
      const onApply = vi.fn();
      render(<WeeklyTable weeks={[1, 2]} onApply={onApply} />);
      const input = screen.getByLabelText('Items finished in week 1');
      fireEvent.change(input, { target: { value: bad } });
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      const apply = screen.getByRole('button', { name: 'Apply counts' }) as HTMLButtonElement;
      expect(apply.disabled).toBe(true);
      fireEvent.submit(apply.closest('form')!);
      expect(onApply).not.toHaveBeenCalled();
      fireEvent.change(input, { target: { value: '0' } });
      expect(input.getAttribute('aria-invalid')).toBe('false');
      expect(apply.disabled).toBe(false);
    },
  );

  it('links the flag message to its input with aria-describedby', () => {
    render(<WeeklyTable weeks={[1, 2]} onApply={vi.fn()} />);
    const input = screen.getByLabelText('Items finished in week 2');
    fireEvent.change(input, { target: { value: '-4' } });
    const describedBy = input.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    const message = document.getElementById(describedBy!);
    expect(message).not.toBeNull();
    expect(message!.textContent).toContain('whole number');
    expect(message!.getAttribute('role')).toBe('alert');
  });

  it('shows a flag only on the invalid cell and keeps the other valid cells unflagged', () => {
    render(<WeeklyTable weeks={[1, 2, 3]} onApply={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Items finished in week 2'), { target: { value: 'x' } });
    expect(screen.getByLabelText('Items finished in week 1').getAttribute('aria-invalid')).toBe('false');
    expect(screen.getByLabelText('Items finished in week 2').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Items finished in week 3').getAttribute('aria-invalid')).toBe('false');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('keeps applying blocked while any one of several invalid cells remains', () => {
    const onApply = vi.fn();
    render(<WeeklyTable weeks={[1, 2]} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText('Items finished in week 1'), { target: { value: '-1' } });
    fireEvent.change(screen.getByLabelText('Items finished in week 2'), { target: { value: '1.5' } });
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Items finished in week 1'), { target: { value: '4' } });
    const apply = screen.getByRole('button', { name: 'Apply counts' }) as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    fireEvent.submit(apply.closest('form')!);
    expect(onApply).not.toHaveBeenCalled();
  });

  // AC-29: every input is labelled and every control is a native, keyboard-reachable element.
  it('gives every count input an accessible name and makes every control a native button or input', () => {
    render(<WeeklyTable weeks={[5, 6, 7]} onApply={vi.fn()} />);
    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(3);
    inputs.forEach((input, i) => {
      expect(input.getAttribute('aria-label')).toBe(`Items finished in week ${i + 1}`);
      expect(input.tagName).toBe('INPUT');
    });
    for (const button of screen.getAllByRole('button')) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.textContent || button.getAttribute('aria-label')).toBeTruthy();
    }
  });

  it('is labelled by a table caption', () => {
    render(<WeeklyTable weeks={[1]} onApply={vi.fn()} />);
    expect(screen.getByRole('table', { name: 'Items finished per week' })).toBeTruthy();
  });

  // AC-29: the table can be edited and applied with the keyboard alone.
  it('edits a count, adds a week and applies using only the keyboard', async () => {
    const onApply = vi.fn();
    const user = userEvent.setup();
    render(<WeeklyTable weeks={[1, 2]} onApply={onApply} />);
    const first = screen.getByLabelText('Items finished in week 1');
    first.focus();
    await user.keyboard('{Backspace}8');
    expect((first as HTMLInputElement).value).toBe('8');
    const add = screen.getByRole('button', { name: 'Add week' });
    add.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('Items finished in week 3')).toBeTruthy();
    const apply = screen.getByRole('button', { name: 'Apply counts' });
    apply.focus();
    await user.keyboard('{Enter}');
    expect(onApply).toHaveBeenCalledWith([8, 2, 0]);
  });

  // AC-11 / AC-10: a dataset arriving from outside (a demo) replaces the table contents.
  it('shows new weeks when a new dataset is passed in', () => {
    const { rerender } = render(<WeeklyTable weeks={[1, 2]} onApply={vi.fn()} />);
    rerender(<WeeklyTable weeks={[8, 9, 10]} onApply={vi.fn()} />);
    expect(screen.getAllByRole('textbox').map((i) => (i as HTMLInputElement).value)).toEqual(['8', '9', '10']);
  });
});
