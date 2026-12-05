import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createWorkerRunner } from './forecastClient.js';
import type { ForecastJob, ForecastResult } from './forecastClient.js';
import type { ForecastRequest, ForecastResponse } from './forecast.worker.js';
import type { QuestionAInput } from '../engine/simulate.js';

/** Stand-in for the browser Worker: records posts and lets the test send replies. */
class FakeWorker {
  static instances: FakeWorker[] = [];
  readonly url: string;
  readonly options: unknown;
  posted: ForecastRequest[] = [];
  terminated = false;
  onmessage: ((e: { data: ForecastResponse }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;

  constructor(url: URL | string, options?: unknown) {
    this.url = String(url);
    this.options = options;
    FakeWorker.instances.push(this);
  }
  postMessage(m: ForecastRequest): void {
    this.posted.push(m);
  }
  terminate(): void {
    this.terminated = true;
  }
  reply(msg: ForecastResponse): void {
    this.onmessage?.({ data: msg });
  }
}

const fakeResult = (rows: number): ForecastResult =>
  ({ kind: 'B', weeks: rows, lessThanAWeek: false, results: new Int32Array(0), rows: [] }) as ForecastResult;

const job: ForecastJob = {
  question: 'A',
  input: { sample: [5], startDate: '2026-01-05', seed: 1, remaining: 50 } satisfies QuestionAInput,
};

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createWorkerRunner', () => {
  it('creates a module worker from forecast.worker.ts via new URL(..., import.meta.url)', () => {
    createWorkerRunner();
    expect(FakeWorker.instances.length).toBe(1);
    const w = FakeWorker.instances[0]!;
    expect(w.url).toMatch(/forecast\.worker\.ts$/);
    expect(w.options).toEqual({ type: 'module' });
  });

  it('posts the job with an id and resolves with the worker result', async () => {
    const runner = createWorkerRunner();
    const w = FakeWorker.instances[0]!;
    const p = runner.run(job);
    expect(w.posted).toEqual([{ id: 1, question: 'A', input: job.input }]);
    const res = fakeResult(3);
    w.reply({ id: 1, ok: true, result: res });
    await expect(p).resolves.toBe(res);
  });

  it('drops a stale result: an older run resolves null when a newer run is posted', async () => {
    const runner = createWorkerRunner();
    const w = FakeWorker.instances[0]!;
    const first = runner.run(job);
    const second = runner.run(job);
    expect(w.posted.map((m) => m.id)).toEqual([1, 2]);

    // The first reply arrives after the second run was requested: it must be dropped.
    w.reply({ id: 1, ok: true, result: fakeResult(1) });
    await expect(first).resolves.toBeNull();

    const latest = fakeResult(2);
    w.reply({ id: 2, ok: true, result: latest });
    await expect(second).resolves.toBe(latest);
  });

  it('resolves a superseded run with null even if the worker never answers it', async () => {
    const runner = createWorkerRunner();
    const first = runner.run(job);
    runner.run(job);
    await expect(first).resolves.toBeNull();
  });

  it('rejects with the engine error message', async () => {
    const runner = createWorkerRunner();
    const w = FakeWorker.instances[0]!;
    const p = runner.run(job);
    w.reply({ id: 1, ok: false, error: 'bad sample' });
    await expect(p).rejects.toThrow('bad sample');
  });

  it('rejects pending runs when the worker crashes', async () => {
    const runner = createWorkerRunner();
    const w = FakeWorker.instances[0]!;
    const p = runner.run(job);
    w.onerror?.({ message: 'worker crashed' });
    await expect(p).rejects.toThrow('worker crashed');
  });

  it('dispose terminates the worker and settles pending runs with null', async () => {
    const runner = createWorkerRunner();
    const w = FakeWorker.instances[0]!;
    const p = runner.run(job);
    runner.dispose();
    expect(w.terminated).toBe(true);
    await expect(p).resolves.toBeNull();
  });
});
