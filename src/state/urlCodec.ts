import type { Scenario, ScenarioWeek } from './scenario.js';

const VERSION = 1;
/** Hash key: the URL looks like `#s=<base64url>`. */
export const HASH_KEY = 's';

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('Invalid encoding');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  // Do not await the write: the readable side must be drained at the same time.
  const done = writer.write(bytes as BufferSource).then(() => writer.close());
  // Always observe `done`, so a failure on the write side is never an unhandled rejection.
  const doneResult = done.then(
    () => null,
    (e: unknown) => ({ e }),
  );
  let buf: ArrayBuffer;
  try {
    buf = await new Response(stream.readable).arrayBuffer();
  } catch (e) {
    await doneResult;
    throw e;
  }
  const failed = await doneResult;
  if (failed) throw failed.e;
  return new Uint8Array(buf);
}

/** Only the current scenario is encoded. Saved scenarios are never part of it. */
export async function encodeScenario(s: Scenario): Promise<string> {
  const payload = {
    v: VERSION,
    history: s.history.map((w) => ({ start: w.start, label: w.label, count: w.count })),
    window: { start: s.window.start, end: s.window.end },
    excluded: s.excluded,
    question: s.question,
    remainingLow: s.remainingLow,
    remainingHigh: s.remainingHigh,
    startDate: s.startDate,
    targetDate: s.targetDate,
    scopeLow: s.scopeLow,
    scopeHigh: s.scopeHigh,
    seed: s.seed,
    runs: s.runs,
  };
  const json = JSON.stringify(payload);
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate'));
  return toBase64Url(packed);
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DECODED_BYTES = 5_000_000;

function isIso(v: unknown): v is string {
  if (typeof v !== 'string' || !ISO.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
const isInt = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validate untrusted data. Throws an Error with a readable message. */
export function validateScenario(raw: unknown): Scenario {
  const bad = (what: string): never => {
    throw new Error(`Invalid shared scenario: ${what}`);
  };
  if (typeof raw !== 'object' || raw === null) return bad('not an object');
  const o = raw as Record<string, unknown>;
  if (o.v !== VERSION) bad('unsupported version');
  if (!Array.isArray(o.history) || o.history.length > 2000) bad('history');
  const history: ScenarioWeek[] = (o.history as unknown[]).map((w) => {
    const x = w as Record<string, unknown> | null;
    if (!x || !isIso(x.start) || typeof x.label !== 'string' || x.label.length > 100 || !isInt(x.count, 0, 1e6)) {
      return bad('history week');
    }
    return { start: x.start, label: x.label, count: x.count };
  });
  const win = o.window as Record<string, unknown> | null;
  if (!win || typeof win !== 'object' || !isInt(win.start, 0) || !isInt(win.end, -1)) bad('window');
  const w = win as { start: number; end: number };
  if (history.length > 0 ? w.end >= history.length || w.start > w.end : w.end !== -1) bad('window range');
  if (!Array.isArray(o.excluded) || !o.excluded.every((i) => isInt(i, 0, Math.max(0, history.length - 1)))) {
    bad('excluded');
  }
  if (o.question !== 'A' && o.question !== 'B') bad('question');
  if (!isInt(o.remainingLow, 0, 1e7) || !isInt(o.remainingHigh, 0, 1e7) || o.remainingLow > o.remainingHigh) {
    bad('remaining');
  }
  if (!isIso(o.startDate) || !isIso(o.targetDate)) bad('dates');
  if (!isNum(o.scopeLow) || !isNum(o.scopeHigh) || o.scopeLow > o.scopeHigh || o.scopeLow < -100 || o.scopeHigh > 1000) {
    bad('scope');
  }
  if (!isInt(o.seed, 0, 4294967295)) bad('seed');
  if (!isInt(o.runs, 1, 1_000_000)) bad('runs');
  return {
    history,
    window: { start: w.start, end: w.end },
    excluded: [...(o.excluded as number[])],
    question: o.question as 'A' | 'B',
    remainingLow: o.remainingLow as number,
    remainingHigh: o.remainingHigh as number,
    startDate: o.startDate as string,
    targetDate: o.targetDate as string,
    scopeLow: o.scopeLow as number,
    scopeHigh: o.scopeHigh as number,
    seed: o.seed as number,
    runs: o.runs as number,
  };
}

/** Decode and validate. Throws on bad input. */
export async function decodeScenario(encoded: string): Promise<Scenario> {
  let json: string;
  try {
    const bytes = await pipe(fromBase64Url(encoded), new DecompressionStream('deflate'));
    if (bytes.length > MAX_DECODED_BYTES) throw new Error('too large');
    json = new TextDecoder().decode(bytes);
  } catch {
    throw new Error('Invalid shared scenario: could not read the link data');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid shared scenario: could not read the link data');
  }
  return validateScenario(parsed);
}

/** Relative URL (hash only), so it works when the site is served from a subfolder. */
export async function scenarioToHash(s: Scenario): Promise<string> {
  return `#${HASH_KEY}=${await encodeScenario(s)}`;
}

/** Full shareable link: the current page path with the hash replaced, resolved against `base`. */
export async function scenarioToUrl(s: Scenario, base: string): Promise<string> {
  return new URL(await scenarioToHash(s), base).toString();
}

/** Read a scenario from a location hash. Returns null if the hash has none. Throws if invalid. */
export async function scenarioFromHash(hash: string): Promise<Scenario | null> {
  const m = new RegExp(`^#?${HASH_KEY}=(.*)$`).exec(hash);
  if (!m) return null;
  return decodeScenario(m[1]!);
}
