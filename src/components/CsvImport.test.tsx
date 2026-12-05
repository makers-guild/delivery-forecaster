// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CsvImport } from './CsvImport.js';

afterEach(cleanup);

const CSV = [
  'id,title,done',
  '1,a,02/03/2026',
  '2,b,03/03/2026',
  '3,c,06/03/2026',
  '4,d,09/03/2026',
  '5,e,',
  '6,f,31/02/2026',
  '7,g,23/03/2026',
].join('\n');

function paste(text: string) {
  fireEvent.change(screen.getByLabelText('Paste CSV text'), { target: { value: text } });
}

it('maps the date column and shows weekly counts and skipped rows', () => {
  const onApply = vi.fn();
  render(<CsvImport today="2026-12-05" onApply={onApply} />);
  paste(CSV);
  fireEvent.change(screen.getByLabelText('Date column'), { target: { value: '2' } });
  expect((screen.getByLabelText('Date format') as HTMLSelectElement).value).toBe('DD/MM/YYYY');

  const weekly = within(screen.getByRole('table', { name: 'Weekly counts' }));
  const cells = weekly.getAllByRole('row').slice(1).map((r) => r.textContent);
  expect(cells.slice(0, 4)).toEqual(['2026-03-023', '2026-03-091', '2026-03-160', '2026-03-231']);

  expect(screen.getByRole('status').textContent).toContain('5 rows read, 2 skipped');
  const skipped = within(screen.getByRole('list', { name: 'Skipped rows' })).getAllByRole('listitem');
  expect(skipped.map((l) => l.textContent)).toEqual([
    'Row 6: empty date',
    'Row 7: unreadable date "31/02/2026"',
  ]);

  fireEvent.click(screen.getByRole('button', { name: 'Use this history' }));
  expect(onApply).toHaveBeenCalledTimes(1);
  expect(onApply.mock.calls[0]![0].slice(0, 2)).toEqual([
    { start: '2026-03-02', count: 3 },
    { start: '2026-03-09', count: 1 },
  ]);
});

it('shows a message and offers no history when no date is valid', () => {
  const onApply = vi.fn();
  render(<CsvImport today="2026-12-05" onApply={onApply} />);
  paste(CSV);
  // column 0 holds ids, not dates
  expect(screen.getByRole('alert').textContent).toContain('No row has a readable date');
  expect(screen.queryByRole('button', { name: 'Use this history' })).toBeNull();
  expect(onApply).not.toHaveBeenCalled();
});

it('labels every control', () => {
  render(<CsvImport today="2026-12-05" onApply={() => {}} />);
  paste(CSV);
  expect(screen.getByLabelText('Upload a CSV file')).toBeTruthy();
  expect(screen.getByLabelText('Date column')).toBeTruthy();
  expect(screen.getByLabelText('Date format')).toBeTruthy();
});
