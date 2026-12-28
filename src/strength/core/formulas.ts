const G = 9.81;
const round = (x: number, d: number) => Number(x.toFixed(d));

/** More repetitions than this make every formula unreliable (Reynolds 2006, LeSuer 1997). */
export const MAX_REPS = 10;

/** Wathan's equation: the only one of seven that matched the tested squat on average (LeSuer 1997). */
export function wathan(load: number, reps: number) {
  if (load <= 0 || reps < 1 || reps > MAX_REPS) return null;
  return reps === 1 ? load : round((100 * load) / (48.8 + 53.8 * Math.exp(-0.075 * reps)), 1);
}
export const epley = (load: number, reps: number) => (reps === 1 ? load : round(load * (1 + 0.0333 * reps), 1));
export const brzycki = (load: number, reps: number) => (reps === 1 ? load : round((100 * load) / (102.78 - 2.78 * reps), 1));

/** Formulas do not agree with each other. The spread is shown next to the estimate. */
export function estimateMax(load: number, reps: number) {
  const value = wathan(load, reps);
  if (value === null) return null;
  const all = [value, epley(load, reps), brzycki(load, reps)];
  return { value, low: Math.min(...all), high: Math.max(...all) };
}

/** Mean repetitions to failure at a share of 1RM. Nuzzo 2024, main model. */
export const REPS_AT: [number, number][] = [[0.95, 3.28], [0.9, 4.94], [0.85, 7.15], [0.8, 9.75], [0.75, 12.37], [0.7, 14.8], [0.65, 17.11], [0.6, 19.53]];
export function repsAt(pct: number) {
  if (pct >= 0.95) return REPS_AT[0]![1];
  const i = REPS_AT.findIndex(([p]) => p <= pct + 1e-9);
  if (i < 1) return REPS_AT.at(-1)![1];
  const [p1, r1] = REPS_AT[i]!;
  const [p0, r0] = REPS_AT[i - 1]!;
  return r1 + ((pct - p1) / (p0 - p1)) * (r0 - r1);
}

/** Down to the step of the plates: never heavier than prescribed. */
export const roundLoad = (kg: number, step: number) => round(Math.floor(kg / step + 1e-6) * step, 2);

/** Free flight: height in cm from flight time in ms. */
export const flightHeight = (ms: number) => round(((G * (ms / 1000) ** 2) / 8) * 100, 1);
/** Reactive strength index: jump height in metres over contact time in seconds. */
export const reactiveIndex = (flightMs: number, contactMs: number) => round(flightHeight(flightMs) / 100 / (contactMs / 1000), 2);
export const mean = (xs: number[]) => (xs.length ? round(xs.reduce((s, x) => s + x, 0) / xs.length, 1) : 0);
export const asymmetry = (left: number, right: number) => round((Math.abs(left - right) / Math.max(left, right)) * 100, 1);
export const relative = (kg: number, bodyMass: number) => round(kg / bodyMass, 2);
