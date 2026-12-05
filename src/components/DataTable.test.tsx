// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { DataTable } from './DataTable.js';

it('renders the chart data as a table with headers and rows', () => {
  render(
    <DataTable
      caption="Completion dates"
      columns={['Confidence', 'Date']}
      rows={[
        ['50%', '1 Mar'],
        ['85%', '9 Mar'],
      ]}
    />,
  );
  expect(screen.getByRole('table', { name: 'Completion dates' })).toBeTruthy();
  expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Confidence', 'Date']);
  expect(screen.getAllByRole('row')).toHaveLength(3);
  expect(screen.getByText('9 Mar')).toBeTruthy();
});

it('puts the table inside a native disclosure that a keyboard can operate', () => {
  render(<DataTable caption="Completion dates" columns={['Confidence']} rows={[['85%']]} />);
  const summary = screen.getByText('Show data as a table');
  expect(summary.tagName).toBe('SUMMARY');
  const details = summary.closest('details');
  expect(details).not.toBeNull();
  expect(details!.querySelector('table')).toBe(screen.getByRole('table', { name: 'Completion dates' }));
});

it('uses a custom summary label when given one', () => {
  render(
    <DataTable caption="Histogram" columns={['Items', 'Runs']} rows={[[3, 120]]} summary="Show histogram data" />,
  );
  expect(screen.getByText('Show histogram data').tagName).toBe('SUMMARY');
  expect(screen.queryByText('Show data as a table')).toBeNull();
});

it('marks every column header with scope="col"', () => {
  render(<DataTable caption="Weeks" columns={['Week', 'Items']} rows={[['2026-W01', 4]]} />);
  for (const th of screen.getAllByRole('columnheader')) {
    expect(th.getAttribute('scope')).toBe('col');
  }
});

it('renders numeric cells as their text', () => {
  render(<DataTable caption="Weeks" columns={['Week', 'Items']} rows={[['2026-W01', 0], ['2026-W02', 7]]} />);
  const cells = screen.getAllByRole('cell').map((c) => c.textContent);
  expect(cells).toEqual(['2026-W01', '0', '2026-W02', '7']);
});
