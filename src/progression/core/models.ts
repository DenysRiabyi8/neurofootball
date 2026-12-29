import type { Activity, Effort, Level } from './types';

/** Negative digits round to tens and hundreds. */
export const round = (x: number, digits = 0) => (digits < 0 ? Math.round(x * 10 ** digits) / 10 ** digits : Number(x.toFixed(digits)));
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Wathan's curve continued to 20 repetitions. Above 10 the spread of the estimate grows, see `observationError`. */
export const TOP_REPS = 20;
export const shareAt = (reps: number) => (reps <= 1 ? 1 : (48.8 + 53.8 * Math.exp(-0.075 * reps)) / 100);
export const maxFrom = (load: number, repsToFailure: number) => load / shareAt(clamp(repsToFailure, 1, TOP_REPS));
/** Whole and part repetitions to failure with this weight. The inverse of `shareAt`. */
export function repsWith(max: number, load: number) {
  const share = load / max;
  if (share > 1) return 0;
  if (share >= shareAt(1.01)) return 1;
  if (share <= shareAt(TOP_REPS)) return TOP_REPS;
  return -Math.log((share * 100 - 48.8) / 53.8) / 0.075;
}

/**
 * Relative error of one estimate of the maximum. 4.2% is the median test-retest variation of a tested
 * maximum (Grgic 2020). People miss their reserve by about a repetition (Halperin 2022), which is near 3% of the weight.
 */
export function observationError(repsToFailure: number, rir: number | null) {
  const reps = 0.01 * Math.max(0, repsToFailure - 5);
  const reserve = rir ? 0.03 + 0.01 * Math.max(0, rir - 3) : 0;
  return Math.hypot(0.042, reps, reserve);
}
export interface Estimate { value: number; error: number; day: string }
/** A one-dimensional Kalman step: the noisier the observation, the less it moves the estimate. */
export function blend(old: Estimate, value: number, error: number, day: string, days: number, drift: number): Estimate {
  const before = old.error ** 2 + drift * Math.max(0, days);
  const gain = before / (before + error ** 2);
  return { value: old.value * (1 + gain * (value / old.value - 1)), error: Math.sqrt((1 - gain) * before), day };
}

/**
 * Strength against training time grows as a logarithm: 30 to 50% in the first year and 50 to 60% after six (Steele 2023).
 * 0.1 reproduces both figures. `BEHIND` says how many weeks of that curve are already used, our own choice.
 */
const STRENGTH_SLOPE = 0.1;
const BEHIND: Record<Level, number> = { new: 0, some: 20, trained: 60, high: 156 };
/** Individual gains differ with a coefficient of variation near 0.57 (Hubal 2005). 1.28 of it on each side holds about 80% of people. */
const SPREAD = 1.28 * 0.57;
export const strengthGain = (level: Level, weeks: number) => {
  const at = (w: number) => 1 + STRENGTH_SLOPE * Math.log(1 + w);
  return at(BEHIND[level] + Math.max(0, weeks)) / at(BEHIND[level]) - 1;
};
/** Endurance gains level off within months. Size is an own estimate, set below the group means of Milanović 2015. */
const AEROBIC_TOP: Record<Level, number> = { new: 0.1, some: 0.05, trained: 0.03, high: 0.015 };
const AEROBIC_WEEKS = 12;
export const aerobicGain = (level: Level, weeks: number) => AEROBIC_TOP[level] * (1 - Math.exp(-Math.max(0, weeks) / AEROBIC_WEEKS));
export const gainRange = (gain: number): [number, number] => [gain * (1 - SPREAD), gain * (1 + SPREAD)];

/** Slope of a line through noisy points that one bad day does not turn: the median of all pairs (Theil and Sen). Share a day. */
export function trend(points: { day: number; value: number }[]) {
  const slopes: number[] = [];
  points.forEach((a, i) => points.slice(i + 1).forEach((b) => b.day > a.day && slopes.push(Math.log(b.value / a.value) / (b.day - a.day))));
  return slopes.length ? median(slopes) : null;
}

/** Riegel 1981. Well calibrated for runners up to a half-marathon, too fast for a marathon (Vickers 2016). */
export const RIEGEL = 1.06;
/** The effort that can be held for about 40 minutes stands for the critical speed when there is only one result. */
export const ANCHOR_SEC = 40 * 60;
const FADE = 1 / RIEGEL - 1;
/** Speed that can be held for `seconds`, from the speed held for the anchor time. */
export const speedFor = (anchor: number, seconds: number) => anchor * (seconds / ANCHOR_SEC) ** FADE;
export const anchorFrom = (speed: number, seconds: number) => speed / (seconds / ANCHOR_SEC) ** FADE;
export const raceSeconds = (anchor: number, metres: number) => {
  // metres = v * t with v = anchor * (t / T) ^ FADE
  const v = anchor / 3.6;
  return (metres / (v * ANCHOR_SEC ** -FADE)) ** (1 / (1 + FADE));
};

/** The anchor a person needs to cover the distance in this time. */
export const anchorForRace = (metres: number, seconds: number) => anchorFrom((metres / seconds) * 3.6, seconds);

/** Two or three efforts of 2 to 20 minutes give a straight line: distance = D' + CS * time. */
export const CRITICAL_RANGE = [120, 1200] as const;
export function critical(efforts: Effort[]) {
  const points = efforts.filter((e) => e.seconds >= CRITICAL_RANGE[0] && e.seconds <= CRITICAL_RANGE[1]).map((e) => ({ t: e.seconds, w: e.watts ? e.watts * e.seconds : e.metres ?? 0 }));
  if (points.length < 2) return null;
  const spread = Math.max(...points.map((p) => p.t)) / Math.min(...points.map((p) => p.t));
  // Efforts of a similar length turn a small mistake into a large one
  if (spread < 2) return null;
  const t = mean(points.map((p) => p.t));
  const w = mean(points.map((p) => p.w));
  const slope = points.reduce((s, p) => s + (p.t - t) * (p.w - w), 0) / points.reduce((s, p) => s + (p.t - t) ** 2, 0);
  const reserve = w - slope * t;
  if (slope <= 0 || reserve <= 0) return null;
  return { rate: slope, reserve };
}

export interface Anchor { value: number; error: number; source: 'critical' | 'effort' | 'mas' | 'vo2' }
/** Speed in km/h or power in watts at the border of steady work. Null when nothing was measured. */
export function aerobicAnchor(activity: Activity, efforts: Effort[], mas: number | null, vo2max: number | null): Anchor | null {
  const unit = activity === 'bike' ? 1 : 3.6;
  const usable = efforts.filter((e) => (activity === 'bike' ? e.watts : e.metres));
  const line = critical(usable);
  if (line) return { value: line.rate * unit, error: 0.03, source: 'critical' };
  // The effort closest to the anchor time needs the shortest jump of the formula
  const best = [...usable].sort((a, b) => Math.abs(Math.log(a.seconds / ANCHOR_SEC)) - Math.abs(Math.log(b.seconds / ANCHOR_SEC)))[0];
  if (best) {
    const speed = activity === 'bike' ? best.watts! : (best.metres! / best.seconds) * 3.6;
    const jump = Math.abs(Math.log(best.seconds / ANCHOR_SEC));
    // The exponent was fitted to running. Other sports get a wider error
    return { value: anchorFrom(speed, best.seconds), error: 0.03 + jump * (activity === 'run' ? 0.01 : 0.02), source: 'effort' };
  }
  if (activity !== 'run') return null;
  // Maximal aerobic speed is held for about six minutes (Billat 1996)
  if (mas) return { value: anchorFrom(mas, 360), error: 0.05, source: 'mas' };
  // Oxygen cost of running is close to 3.5 ml/kg/min for each km/h (Léger 1984)
  if (vo2max) return { value: anchorFrom(vo2max / 3.5, 360), error: 0.08, source: 'vo2' };
  return null;
}
