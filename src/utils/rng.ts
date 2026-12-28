export type Rng = () => number;

/** Deterministic generator for tests and the daily challenge. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (r: Rng, min: number, max: number) => min + r() * (max - min);
export const int = (r: Rng, min: number, max: number) => Math.floor(between(r, min, max + 1));
export const pick = <T,>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

export function shuffle<T>(r: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
export const sample = <T,>(r: Rng, xs: readonly T[], n: number) => shuffle(r, xs).slice(0, n);

/** Random choice that never makes three equal signals in a row. */
export function pickVaried<T>(r: Rng, xs: readonly T[], history: readonly T[]): T {
  const a = history.at(-1);
  const b = history.at(-2);
  const pool = xs.length > 1 && a !== undefined && a === b ? xs.filter((x) => x !== a) : xs;
  return pick(r, pool);
}
