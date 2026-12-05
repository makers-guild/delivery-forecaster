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
