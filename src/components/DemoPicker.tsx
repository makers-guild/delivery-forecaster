import { useId } from 'react';
import { DEMO_DATASETS, type DemoDataset } from '../data/demos.js';

export interface DemoPickerProps {
  onLoad: (demo: DemoDataset) => void;
}

/** Lists the three fictional demos; each has its own load button. */
export function DemoPicker({ onLoad }: DemoPickerProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId}>Demo data</h3>
      <ul>
        {DEMO_DATASETS.map((d) => (
          <li key={d.id}>
            <button type="button" onClick={() => onLoad(d)} aria-describedby={`${headingId}-${d.id}`}>
              Load {d.name}
            </button>{' '}
            <span id={`${headingId}-${d.id}`}>{d.description}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
