import { describe, expect, it } from 'vitest';
import { simulateA, simulateB, type QuestionAInput, type QuestionBInput } from '../engine/simulate.js';
import { defaultScenario, scenarioReducer, toEngineInput, type Scenario } from './scenario.js';
import {
  decodeScenario,
  encodeScenario,
  scenarioFromHash,
  scenarioToHash,
  scenarioToUrl,
  validateScenario,
} from './urlCodec.js';

function make(question: 'A' | 'B'): Scenario {
  const history = Array.from({ length: 20 }, (_, i) => ({
    start: new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString().slice(0, 10),
    label: `Week ${i + 1}`,
    count: (i * 7) % 6,
  }));
  let s = scenarioReducer(defaultScenario(), { type: 'setHistory', history });
  s = scenarioReducer(s, { type: 'setWindow', start: 4, end: 19 });
  s = scenarioReducer(s, { type: 'toggleExclude', index: 6 });
  return scenarioReducer(s, {
    type: 'set',
    patch: { question, remainingLow: 40, remainingHigh: 60, scopeLow: 5, scopeHigh: 15, seed: 4242, runs: 2000 },
  });
}

function run(s: Scenario) {
  const e = toEngineInput(s);
  if (!e.input) throw new Error('no input');
  return e.question === 'A' ? simulateA(e.input as QuestionAInput) : simulateB(e.input as QuestionBInput);
}

describe('urlCodec', () => {
  it('round-trips the scenario exactly', async () => {
    const s = make('A');
    expect(await decodeScenario(await encodeScenario(s))).toEqual(s);
  });

  it.each(['A', 'B'] as const)('decoded scenario gives identical engine results (question %s)', async (q) => {
    const s = make(q);
    const d = await decodeScenario(await encodeScenario(s));
    const a = run(s);
    const b = run(d);
    expect(b.rows).toEqual(a.rows);
    expect(Array.from(b.results)).toEqual(Array.from(a.results));
  });

  it('produces url-safe, relative hash output and compresses', async () => {
    const s = make('A');
    const hash = await scenarioToHash(s);
    expect(hash).toMatch(/^#s=[A-Za-z0-9_-]+$/);
    expect(hash.length).toBeLessThan(JSON.stringify(s).length);
    const url = await scenarioToUrl(s, 'https://example.com/sub/folder/index.html?x=1#old');
    expect(url.startsWith('https://example.com/sub/folder/index.html?x=1#s=')).toBe(true);
    expect(await scenarioFromHash(new URL(url).hash)).toEqual(s);
  });

  it('contains only the scenario, no saved scenarios', async () => {
    const s = { ...make('A'), saved: [{ name: 'x' }] } as unknown as Scenario;
    const d = (await decodeScenario(await encodeScenario(s))) as unknown as Record<string, unknown>;
    expect(d.saved).toBeUndefined();
  });

  it('returns null for a hash without scenario', async () => {
    expect(await scenarioFromHash('')).toBeNull();
    expect(await scenarioFromHash('#other=1')).toBeNull();
  });

  it('rejects garbage and invalid data', async () => {
    await expect(decodeScenario('!!!')).rejects.toThrow(/Invalid shared scenario/);
    await expect(decodeScenario('abcdef')).rejects.toThrow(/Invalid shared scenario/);
    const s = make('A');
    expect(() => validateScenario({ v: 1, ...s, seed: -1 })).toThrow();
    expect(() => validateScenario({ v: 1, ...s, question: 'C' })).toThrow();
    expect(() => validateScenario({ v: 1, ...s, startDate: '2026-13-40' })).toThrow();
    expect(() => validateScenario({ v: 1, ...s, window: { start: 5, end: 99 } })).toThrow();
    expect(() => validateScenario({ v: 1, ...s, history: [{ start: 'x', label: '', count: 1 }] })).toThrow();
    expect(() => validateScenario({ v: 2, ...s })).toThrow();
    expect(() => validateScenario(null)).toThrow();
  });
});

describe('urlCodec edge cases (AC-6)', () => {
  it('a default scenario with no history round-trips and gives the same no-forecast message', async () => {
    const s = defaultScenario();
    const d = await decodeScenario(await encodeScenario(s));
    expect(d).toEqual(s);
    expect(toEngineInput(d)).toEqual(toEngineInput(s));
    expect(toEngineInput(d).input).toBeNull();
    expect(toEngineInput(d).message).toBeTruthy();
  });

  it('the same scenario always produces the same hash', async () => {
    const s = make('B');
    expect(await scenarioToHash(s)).toBe(await scenarioToHash(s));
  });

  it('rejects an excluded week that is not in the history', () => {
    const s = make('A');
    expect(() => validateScenario({ v: 1, ...s, excluded: [25] })).toThrow(/Invalid shared scenario/);
  });

  it('rejects a link whose payload is not JSON', async () => {
    const bytes = new TextEncoder().encode('not json');
    const cs = new CompressionStream('deflate');
    const writer = cs.writable.getWriter();
    const done = writer.write(bytes).then(() => writer.close());
    const packed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    await done;
    let b64 = '';
    for (const byte of packed) b64 += String.fromCharCode(byte);
    const encoded = btoa(b64).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    await expect(decodeScenario(encoded)).rejects.toThrow(/Invalid shared scenario/);
  });
});

/** Inflate the raw payload of a hash, without going through validateScenario. */
async function rawPayload(hash: string): Promise<Record<string, unknown>> {
  const b64 = hash.replace(/^#s=/, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  const ds = new DecompressionStream('deflate');
  const writer = ds.writable.getWriter();
  const done = writer.write(bytes as BufferSource).then(() => writer.close());
  const out = new Uint8Array(await new Response(ds.readable).arrayBuffer());
  await done;
  return JSON.parse(new TextDecoder().decode(out)) as Record<string, unknown>;
}

describe('urlCodec payload (AC-6)', () => {
  it('the encoded payload holds only the current scenario, never saved scenarios', async () => {
    const s = { ...make('A'), saved: [{ name: 'cut feature X' }] } as unknown as Scenario;
    const payload = await rawPayload(await scenarioToHash(s));
    expect(payload).not.toHaveProperty('saved');
    expect(Object.keys(payload).sort()).toEqual(
      ['v', 'history', 'window', 'excluded', 'question', 'remainingLow', 'remainingHigh', 'startDate', 'targetDate', 'scopeLow', 'scopeHigh', 'seed', 'runs'].sort(),
    );
  });

  it('a scenario with no scope change decodes to the same engine setup and results', async () => {
    const s = scenarioReducer(make('A'), { type: 'set', patch: { scopeLow: 0, scopeHigh: 0, remainingLow: 25, remainingHigh: 25 } });
    const d = await decodeScenario(await encodeScenario(s));
    expect(toEngineInput(d)).toEqual(toEngineInput(s));
    const a = toEngineInput(s);
    const b = toEngineInput(d);
    expect(Array.from(simulateA(b.input as QuestionAInput).results)).toEqual(
      Array.from(simulateA(a.input as QuestionAInput).results),
    );
  });

  it('the same encoded link gives the same engine setup every time it is opened', async () => {
    const s = make('B');
    const encoded = await encodeScenario(s);
    const first = toEngineInput(await decodeScenario(encoded));
    const second = toEngineInput(await decodeScenario(encoded));
    expect(first).toEqual(second);
    expect(first).toEqual(toEngineInput(s));
  });
});
