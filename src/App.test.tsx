// @vitest-environment jsdom
// A smoke test, so that the test setup is known to work.
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from './App.js';

it('shows the title', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'When Will It Be Done?' })).toBeTruthy();
});
