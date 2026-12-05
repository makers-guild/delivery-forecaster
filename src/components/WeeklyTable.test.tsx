// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { WeeklyTable } from './WeeklyTable.js';

afterEach(cleanup);

describe('WeeklyTable', () => {
  it('labels every input and applies typed counts', () => {
    const onApply = vi.fn();
    render(<WeeklyTable weeks={[1, 2]} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText('Items finished in week 2'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply counts' }));
    expect(onApply).toHaveBeenCalledWith([1, 9]);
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

  it.each(['-1', '2.5', 'abc', ''])('flags %j and blocks applying', (bad) => {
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
  });
});
