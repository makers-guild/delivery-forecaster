/** Seedable PRNG (mulberry32). Math.random is used only in newSeed(). */
export type Rng = () => number;

const UINT32_MAX = 4294967295;

export function toUint32(n: number): number {
  return n >>> 0;
}

export function mulberry32(seed: number): Rng {
  let a = toUint32(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mix several uint32 values into one uint32 (murmur3-style finalizer). */
export function mixSeed(...parts: number[]): number {
  let h = 0x9e3779b9;
  for (const p of parts) {
    h ^= toUint32(p);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    h = toUint32(h);
  }
  return h >>> 0;
}

const WEEK_STREAM = 1;
const RANGE_STREAM = 2;

/** Stream for week picks, for one run. */
export function weekPickStream(seed: number, runIndex: number): Rng {
  return mulberry32(mixSeed(seed, runIndex, WEEK_STREAM));
}

/** Stream for item ranges and scope growth, for one run. */
export function rangeStream(seed: number, runIndex: number): Rng {
  return mulberry32(mixSeed(seed, runIndex, RANGE_STREAM));
}

export function runStreams(seed: number, runIndex: number): { weeks: Rng; ranges: Rng } {
  return { weeks: weekPickStream(seed, runIndex), ranges: rangeStream(seed, runIndex) };
}

/** Integer in [min, max] inclusive. */
export function randomInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Float in [min, max). */
export function randomFloat(rng: Rng, min = 0, max = 1): number {
  return min + rng() * (max - min);
}

/** The only place Math.random is allowed. */
export function newSeed(): number {
  return Math.floor(Math.random() * (UINT32_MAX + 1));
}
