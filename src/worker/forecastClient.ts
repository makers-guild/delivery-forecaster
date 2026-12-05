import type { QuestionAInput, QuestionBInput } from '../engine/simulate.js';
import type { ForecastRequest, ForecastResponse, ForecastResult } from './forecast.worker.js';

export type { ForecastResult };

export interface ForecastJob {
  question: 'A' | 'B';
  input: QuestionAInput | QuestionBInput;
}

export interface ForecastRunner {
  /**
   * Run a forecast. Resolves with the result, or with null if a newer run
   * superseded this one (stale results are dropped). Rejects on engine error.
   */
  run(job: ForecastJob): Promise<ForecastResult | null>;
  dispose(): void;
}

function toRequest(id: number, job: ForecastJob): ForecastRequest {
  return { id, question: job.question, input: job.input } as ForecastRequest;
}

export function createWorkerRunner(): ForecastRunner {
  const worker = new Worker(new URL('./forecast.worker.ts', import.meta.url), { type: 'module' });
  let latest = 0;
  const pending = new Map<number, { resolve: (r: ForecastResult | null) => void; reject: (e: Error) => void }>();

  worker.onmessage = (e: MessageEvent<ForecastResponse>) => {
    const msg = e.data;
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.id !== latest) p.resolve(null);
    else if (msg.ok) p.resolve(msg.result);
    else p.reject(new Error(msg.error));
  };
  worker.onerror = (e) => {
    const err = new Error(e.message || 'Worker failed');
    for (const p of pending.values()) p.reject(err);
    pending.clear();
  };

  return {
    run(job) {
      const id = ++latest;
      // Anything still pending is now stale.
      for (const [oldId, p] of pending) {
        pending.delete(oldId);
        p.resolve(null);
      }
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage(toRequest(id, job));
      });
    },
    dispose() {
      worker.terminate();
      for (const p of pending.values()) p.resolve(null);
      pending.clear();
    },
  };
}
