import { useState } from 'react';
import type { HealthWarning } from '../engine/health.js';
import type { Scenario } from '../state/scenario.js';
import { buildSummary } from '../state/summary.js';
import { scenarioToUrl } from '../state/urlCodec.js';
import type { ForecastResult } from '../worker/forecastClient.js';
import styles from './ShareBar.module.css';

export interface ShareBarProps {
  scenario: Scenario;
  result: ForecastResult;
  warnings: HealthWarning[];
}

async function copy(text: string): Promise<void> {
  if (!navigator.clipboard) throw new Error('Clipboard not available');
  await navigator.clipboard.writeText(text);
}

export function ShareBar({ scenario, result, warnings }: ShareBarProps) {
  const [status, setStatus] = useState('');

  const run = async (build: () => Promise<string>, ok: string) => {
    try {
      await copy(await build());
      setStatus(ok);
    } catch {
      setStatus('Could not copy. Your browser may have blocked clipboard access.');
    }
  };

  const link = () => scenarioToUrl(scenario, window.location.href);

  return (
    <div role="group" aria-label="Share" className={styles.bar} data-no-print>
      <button
        type="button"
        onClick={() =>
          run(async () => buildSummary({ scenario, result, warnings, link: await link() }), 'Summary copied to the clipboard.')
        }
      >
        Copy summary
      </button>
      <button type="button" onClick={() => run(link, 'Link copied to the clipboard.')}>
        Copy link
      </button>
      <button type="button" onClick={() => window.print()}>
        Print
      </button>
      <span role="status" className={styles.status}>
        {status}
      </span>
    </div>
  );
}
