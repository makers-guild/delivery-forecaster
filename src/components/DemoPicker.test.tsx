// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { DemoPicker } from './DemoPicker.js';
import { DEMO_DATASETS } from '../data/demos.js';

afterEach(cleanup);

describe('DemoPicker', () => {
  it('loads each of the three demos', () => {
    const onLoad = vi.fn();
    render(<DemoPicker onLoad={onLoad} />);
    expect(screen.getAllByRole('button')).toHaveLength(3);
    for (const d of DEMO_DATASETS) {
      fireEvent.click(screen.getByRole('button', { name: `Load ${d.name}` }));
      expect(onLoad).toHaveBeenLastCalledWith(d);
    }
    expect(onLoad).toHaveBeenCalledTimes(3);
  });
});
