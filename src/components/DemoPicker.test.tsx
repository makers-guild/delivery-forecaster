// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { DemoPicker } from './DemoPicker.js';
import { WeeklyTable } from './WeeklyTable.js';
import { DEMO_DATASETS, type DemoDataset } from '../data/demos.js';

afterEach(cleanup);

/** Stand-in for the app: a demo load feeds the weekly table. */
function Harness() {
  const [weeks, setWeeks] = useState<number[]>([]);
  const [loaded, setLoaded] = useState<string>('none');
  const [loads, setLoads] = useState(0);
  return (
    <>
      <DemoPicker
        onLoad={(d: DemoDataset) => {
          setLoaded(d.name);
          setWeeks(d.weeks);
          setLoads((n) => n + 1);
        }}
      />
      <p data-testid="loaded">{loaded}</p>
      <WeeklyTable weeks={weeks} resetKey={loads} onApply={vi.fn()} />
    </>
  );
}

const valuesInTable = () =>
  screen.getAllByRole('textbox').map((i) => (i as HTMLInputElement).value);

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

  it('offers exactly the three named demos, each described as fictional', () => {
    expect(DEMO_DATASETS.map((d) => d.name)).toEqual([
      'Steady Squad',
      'Rollercoaster Team',
      'New Process Team',
    ]);
    for (const d of DEMO_DATASETS) {
      expect(d.description.toLowerCase()).toContain('fictional');
    }
  });

  it('loads each demo into the weekly table, showing its counts', () => {
    render(<Harness />);
    for (const d of DEMO_DATASETS) {
      fireEvent.click(screen.getByRole('button', { name: `Load ${d.name}` }));
      expect(screen.getByTestId('loaded').textContent).toBe(d.name);
      expect(valuesInTable()).toEqual(d.weeks.map(String));
    }
  });

  it('restores a demo over edited counts when the same demo is loaded again', () => {
    render(<Harness />);
    const steady = DEMO_DATASETS[0]!;
    fireEvent.click(screen.getByRole('button', { name: `Load ${steady.name}` }));
    fireEvent.change(screen.getByLabelText('Items finished in week 1'), { target: { value: '99' } });
    expect(valuesInTable()[0]).toBe('99');
    fireEvent.click(screen.getByRole('button', { name: `Load ${steady.name}` }));
    expect(valuesInTable()).toEqual(steady.weeks.map(String));
  });

  it('keeps the demo button labelled by name and linked to its description', () => {
    render(<DemoPicker onLoad={vi.fn()} />);
    for (const d of DEMO_DATASETS) {
      const button = screen.getByRole('button', { name: `Load ${d.name}` });
      expect(button.tagName).toBe('BUTTON');
      const describedBy = button.getAttribute('aria-describedby');
      expect(document.getElementById(describedBy!)?.textContent).toBe(d.description);
    }
  });

  // AC-11: the demos have the shapes the spec describes.
  describe('demo data', () => {
    const steady = DEMO_DATASETS[0]!;
    const rollercoaster = DEMO_DATASETS[1]!;
    const newProcess = DEMO_DATASETS[2]!;

    it('contains only whole, non-negative counts over 20 weeks', () => {
      for (const d of DEMO_DATASETS) {
        expect(d.weeks).toHaveLength(20);
        for (const w of d.weeks) {
          expect(Number.isInteger(w)).toBe(true);
          expect(w).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it('Steady Squad stays between 3 and 7 items a week', () => {
      for (const w of steady.weeks) {
        expect(w).toBeGreaterThanOrEqual(3);
        expect(w).toBeLessThanOrEqual(7);
      }
    });

    it('Rollercoaster Team is volatile with several zero weeks', () => {
      const zeros = rollercoaster.weeks.filter((w) => w === 0).length;
      expect(zeros).toBeGreaterThanOrEqual(3);
      expect(Math.max(...rollercoaster.weeks) - Math.min(...rollercoaster.weeks)).toBeGreaterThanOrEqual(10);
    });

    it('New Process Team is clearly higher after week 10', () => {
      const before = newProcess.weeks.slice(0, 10);
      const after = newProcess.weeks.slice(10);
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      expect(mean(after)).toBeGreaterThanOrEqual(mean(before) * 2);
      expect(Math.min(...after)).toBeGreaterThan(Math.max(...before));
    });
  });
});
