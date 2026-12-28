import type { ReactiveScenario, ScreenMetrics, TaskCounts, TrialRecord } from './types';

/** Special measures need this many comparable answers on each side. */
export const MIN_COMPARE = 8;
const MIN_SPREAD = 5;

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2);
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round = (x: number | null) => (x === null ? null : Math.round(x));
const spread = (xs: number[]) => {
  if (xs.length < MIN_SPREAD) return null;
  const m = mean(xs)!;
  return Math.round(Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)));
};

/** Answered before the cancel came: nothing was left to stop, so the task says nothing about stopping. */
const counts = (t: TrialRecord) => !(t.kind === 'stop' && t.before);

export function summariseTrials(all: TrialRecord[]): ScreenMetrics {
  const ts = all.filter(counts);
  const n = (f: (t: TrialRecord) => boolean) => ts.filter(f).length;
  const rts = (f: (t: TrialRecord) => boolean = () => true) => ts.filter((t) => t.rt !== null && f(t)).map((t) => t.rt!);
  /** Difference of medians, only for plain tasks without a change inside. */
  const cost = (hard: (t: TrialRecord) => boolean, easy: (t: TrialRecord) => boolean) => {
    const a = rts((t) => t.kind === 'go' && hard(t));
    const b = rts((t) => t.kind === 'go' && easy(t));
    return a.length >= MIN_COMPARE && b.length >= MIN_COMPARE ? median(a)! - median(b)! : null;
  };
  const switching = ts.some((t) => t.switched);
  const correct = n((t) => t.correct);
  const missed = n((t) => t.missed);
  return {
    trials: ts.length, correct, missed, incorrect: ts.length - correct - missed, accuracy: ts.length ? Math.round((correct / ts.length) * 100) : 0,
    rtMedian: median(rts()), rtMean: round(mean(rts())), rtSd: spread(rts()),
    go: n((t) => t.kind === 'go' || t.kind === 'change'), omissions: missed,
    nogo: n((t) => t.kind === 'nogo'), commissions: n((t) => t.commission),
    changes: n((t) => t.kind === 'change'), changeErrors: n((t) => t.kind === 'change' && t.changeError),
    stops: n((t) => t.kind === 'stop'), stopErrors: n((t) => t.kind === 'stop' && t.changeError),
    switches: n((t) => t.switched), switchErrors: n((t) => t.switched && !t.correct),
    switchCost: switching ? cost((t) => t.switched, (t) => !t.switched) : null,
    interferenceCost: cost((t) => t.conflict === true, (t) => t.conflict === false),
  };
}

const SUMS = ['trials', 'correct', 'incorrect', 'missed', 'go', 'omissions', 'nogo', 'commissions', 'changes', 'changeErrors', 'stops', 'stopErrors', 'switches', 'switchErrors'] as const;
/** Joins rounds of one exercise. Times are weighted by the number of right answers. */
export function mergeMetrics(xs: ScreenMetrics[]): ScreenMetrics | null {
  if (!xs.length) return null;
  const sums = Object.fromEntries(SUMS.map((k) => [k, xs.reduce((s, x) => s + x[k], 0)])) as Pick<ScreenMetrics, (typeof SUMS)[number]>;
  const weighted = (k: 'rtMedian' | 'rtMean' | 'rtSd' | 'switchCost' | 'interferenceCost') => {
    const known = xs.filter((x) => x[k] !== null && x.correct > 0);
    const n = known.reduce((s, x) => s + x.correct, 0);
    return n ? Math.round(known.reduce((s, x) => s + x[k]! * x.correct, 0) / n) : null;
  };
  return {
    ...sums, accuracy: sums.trials ? Math.round((sums.correct / sums.trials) * 100) : 0,
    rtMedian: weighted('rtMedian'), rtMean: weighted('rtMean'), rtSd: weighted('rtSd'), switchCost: weighted('switchCost'), interferenceCost: weighted('interferenceCost'),
  };
}

export const emptyCounts = (): TaskCounts => ({ tasks: 0, changes: 0, rules: 0, fakes: 0, cancels: 0 });
export function countTask(c: TaskCounts, s: ReactiveScenario): TaskCounts {
  return {
    tasks: c.tasks + 1,
    changes: c.changes + s.states.filter((x) => x.change === 'zones' || x.change === 'command').length,
    rules: c.rules + +s.switched,
    fakes: c.fakes + +(s.kind === 'nogo' || s.states.some((x) => x.scene.zones?.some((z) => z.state === 'trap'))),
    cancels: c.cancels + s.states.filter((x) => x.change === 'cancel').length,
  };
}
