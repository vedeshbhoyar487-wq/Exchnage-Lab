/**
 * Deterministic Mulberry32 PRNG for reproducible market simulations.
 */
export interface SeededRng {
  next: () => number;
  range: (min: number, max: number) => number;
  int: (min: number, maxInclusive: number) => number;
  normal: (mean?: number, stdDev?: number) => number;
  pick: <T>(items: readonly T[]) => T;
}

export function createRng(seed: number): SeededRng {
  let state = (Math.floor(seed) >>> 0) || 1;

  const next = (): number => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number): number => min + next() * (max - min);

  const int = (min: number, maxInclusive: number): number =>
    Math.floor(range(min, maxInclusive + 1));

  // Box-Muller transform for standard normal samples
  const normal = (mean = 0, stdDev = 1): number => {
    const u1 = Math.max(1e-7, next());
    const u2 = next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * stdDev;
  };

  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];

  return { next, range, int, normal, pick };
}
