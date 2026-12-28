import type { ResultSummary, RoundResult, ScoreSource, TrialResult } from '@/types';

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
export const median = (xs: number[]) => {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Responses faster than this are guesses, not reactions. */
export const MIN_REACTION_MS = 100;

/** Percent of points earned. False taps each cost one point, never below zero. */
export function accuracyOf(trials: TrialResult[]): number | null {
  const max = trials.reduce((s, t) => s + t.max, 0);
  if (!max) return null;
  const falseTaps = trials.filter((t) => t.kind === 'falseTap').length;
  const score = trials.reduce((s, t) => s + t.score, 0);
  return Math.round((100 * score) / (max + falseTaps));
}

export function summarise(rounds: RoundResult[]): ResultSummary & { source: ScoreSource; roundAccuracies: number[]; durationMs: number } {
  const scored = rounds.filter((r) => r.source !== 'none');
  const trials = scored.flatMap((r) => r.trials);
  const count = (...kinds: TrialResult['kind'][]) => trials.filter((t) => kinds.includes(t.kind)).length;
  const rts = trials.filter((t) => t.kind === 'correct' && t.rt !== undefined && t.rt >= MIN_REACTION_MS).map((t) => t.rt!);
  const round = (n: number | undefined) => (n === undefined ? undefined : Math.round(n));
  return {
    tasks: rounds.reduce((s, r) => s + (r.signals || r.trials.filter((t) => t.kind !== 'falseTap').length), 0),
    correct: count('correct', 'rejected'),
    errors: count('wrong', 'commission'),
    missed: count('missed', 'omission'),
    accuracy: accuracyOf(trials),
    rtMean: round(mean(rts)),
    rtMedian: round(median(rts)),
    rtBest: rts.length ? Math.round(Math.min(...rts)) : undefined,
    commissions: count('commission'),
    omissions: count('omission'),
    falseTaps: count('falseTap'),
    source: scored.length ? scored[0]!.source : 'none',
    roundAccuracies: scored.map((r) => accuracyOf(r.trials)).filter((a): a is number => a !== null),
    durationMs: Math.round(rounds.reduce((s, r) => s + r.durationMs, 0)),
  };
}
