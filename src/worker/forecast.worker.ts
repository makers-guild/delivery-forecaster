import { simulateA, simulateB } from '../engine/simulate.js';
import type { QuestionAInput, QuestionBInput, ResultA, ResultB } from '../engine/simulate.js';

export type ForecastRequest =
  | { id: number; question: 'A'; input: QuestionAInput }
  | { id: number; question: 'B'; input: QuestionBInput };

export type ForecastResult = ResultA | ResultB;

export type ForecastResponse =
  | { id: number; ok: true; result: ForecastResult }
  | { id: number; ok: false; error: string };

/** Pure request handler, shared by the worker and by tests. */
export function handleRequest(req: ForecastRequest): ForecastResponse {
  try {
    const result = req.question === 'A' ? simulateA(req.input) : simulateB(req.input);
    return { id: req.id, ok: true, result };
  } catch (e) {
    return { id: req.id, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const scope = globalThis as unknown as {
  postMessage?: (m: ForecastResponse) => void;
  onmessage: ((e: MessageEvent<ForecastRequest>) => void) | null;
};

// Only attach inside a worker (no `document`).
if (typeof (globalThis as { document?: unknown }).document === 'undefined') {
  scope.onmessage = (e) => scope.postMessage?.(handleRequest(e.data));
}
