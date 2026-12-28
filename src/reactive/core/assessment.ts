import { between, type Rng, seeded, shuffle } from '@/utils/rng';
import { everyExercise } from './defaults';
import { defaultReactiveSettings } from './levels';
import { type SelfSummary, summariseSelf } from './progression';
import type { ScenarioSource } from './session';
import type { AssessmentBlockId, Dir, Level, ProgramItem, ReactiveAssessment, ReactiveExerciseId, ReactiveScenario, ReactiveStimulus, ScenarioKind, ScenarioState, ScreenMetrics } from './types';
import { DIRS } from './types';

/** Raised with every change of the protocol, so old and new results are not compared. */
export const ASSESSMENT_VERSION = 1;
export const ASSESSMENT: Record<AssessmentBlockId, ReactiveAssessment> = {
  simple: { id: 'simple', practice: 4, trials: 16 },
  choice: { id: 'choice', practice: 6, trials: 24 },
  gonogo: { id: 'gonogo', practice: 6, trials: 32 },
  switching: { id: 'switching', practice: 8, trials: 41 },
  interference: { id: 'interference', practice: 6, trials: 32 },
  override: { id: 'override', practice: 6, trials: 30 },
};
const WINDOW_MS = 2000;
const FOREPERIOD: Record<AssessmentBlockId, [number, number]> = {
  simple: [1000, 2800], choice: [700, 1500], gonogo: [700, 1500], switching: [600, 1200], interference: [700, 1500], override: [700, 1500],
};
const CHANGE_AT: [number, number] = [250, 450];

interface Trial { states: { scene: ReactiveStimulus; valid: string[]; change?: ScenarioState['change'] }[]; options: string[]; kind: ScenarioKind; switched?: boolean; conflict?: boolean }
const SIDES: Dir[] = ['left', 'right'];

/** The same number of every task for everyone. Only the order is random. */
function listOf<T>(r: Rng, xs: readonly T[], n: number): T[] {
  for (let tries = 0; ; tries++) {
    const out = shuffle(r, Array.from({ length: n }, (_, i) => xs[i % xs.length]!));
    if (tries > 200 || xs.length < 2 || !out.some((x, i) => i > 2 && x === out[i - 1] && x === out[i - 2] && x === out[i - 3])) return out;
  }
}
const arrow = (dir: Dir, style: 'solid' | 'outline' = 'solid') => ({ arrow: { dir, style } });

function trials(id: AssessmentBlockId, r: Rng, n: number): Trial[] {
  switch (id) {
    case 'simple':
      return Array.from({ length: n }, () => ({ states: [{ scene: { dot: true }, valid: ['go'] }], options: ['go'], kind: 'go' }));
    case 'choice':
      return listOf(r, DIRS, n).map((d) => ({ states: [{ scene: arrow(d), valid: [d] }], options: [...DIRS], kind: 'go' }));
    case 'gonogo':
      return listOf(r, [true, true, true, false], n).map((go) => ({ states: [{ scene: arrow('forward', go ? 'solid' : 'outline'), valid: go ? ['go'] : [] }], options: ['go'], kind: go ? 'go' : 'nogo' }));
    case 'switching': {
      // Half of the tasks after the first one switch, and every kind has the same share of disagreeing signals
      const kinds = listOf(r, [0, 1, 2, 3], n - 1);
      let focus: 'arrow' | 'digit' = r() < 0.5 ? 'arrow' : 'digit';
      const sides = listOf(r, SIDES, n);
      return sides.map((d, i) => {
        const k = i ? kinds[i - 1]! : 0;
        const switched = i > 0 && k % 2 === 1;
        if (switched) focus = focus === 'arrow' ? 'digit' : 'arrow';
        const other: Dir = k >= 2 ? (d === 'left' ? 'right' : 'left') : d;
        const [a, b] = focus === 'arrow' ? [d, other] : [other, d];
        return { states: [{ scene: { ...arrow(a), digit: b === 'left' ? 1 : 2, focus: [focus] }, valid: [d] }], options: SIDES, kind: 'go', switched };
      });
    }
    case 'interference':
      return listOf(r, [0, 1, 2, 3], n).map((k) => {
        const d = SIDES[k % 2]!;
        const conflict = k >= 2;
        return { states: [{ scene: { ...arrow(d), flank: conflict ? SIDES[1 - (k % 2)] : d }, valid: [d] }], options: SIDES, kind: 'go', conflict };
      });
    case 'override': {
      const dirs = listOf(r, DIRS, n);
      return listOf(r, [false, false, true], n).map((change, i) => {
        const d = dirs[i]!;
        const next = shuffle(r, DIRS.filter((x) => x !== d))[0]!;
        return { states: [{ scene: arrow(d), valid: [d] }, ...(change ? [{ scene: arrow(next), valid: [next], change: 'command' as const }] : [])], options: [...DIRS], kind: change ? 'change' : 'go' };
      });
    }
  }
}

export function assessmentSource(id: AssessmentBlockId, seed: number, n: number): ScenarioSource {
  const r = seeded(seed);
  const all = trials(id, r, n);
  let i = 0;
  return {
    next(): ReactiveScenario {
      const t = all[i % all.length]!;
      const k = i++;
      return {
        n: k, exercise: id, level: 1, kind: t.kind, foreperiodMs: Math.round(between(r, ...FOREPERIOD[id])), options: t.options, windowMs: WINDOW_MS, exposureMs: null,
        states: t.states.map((s, j) => ({ ...s, at: j ? Math.round(between(r, ...CHANGE_AT)) : 0 })), switched: t.switched ?? false, conflict: t.conflict ?? null, gate: false,
      };
    },
  };
}

/** Starting levels stay in the lower half: the way up belongs to trainings, not to one test. */
const MAX_START = 3;
const tier = (accuracy: number): Level => (accuracy >= 90 ? 3 : accuracy >= 75 ? 2 : 1);
const least = (...xs: Level[]) => Math.min(...xs, MAX_START) as Level;
const chaosFrom = (xs: Record<ReactiveExerciseId, Level>) => {
  const { 'chaos-football': _, ...rest } = xs;
  return Math.max(1, Math.min(...Object.values(rest)) - 1) as Level;
};

export function levelsFromScreen(s: Record<AssessmentBlockId, ScreenMetrics>): Record<ReactiveExerciseId, Level> {
  const t = (id: AssessmentBlockId) => tier(s[id].accuracy);
  const levels = everyExercise<Level>(() => 1);
  levels['dynamic-space'] = t('choice');
  levels['decision-override'] = least(t('choice'), t('override'));
  levels['priority-reaction'] = least(t('switching'), t('interference'));
  levels['late-decision'] = least(t('simple'), t('choice'));
  levels['rule-shift'] = t('switching');
  levels['fake-signal'] = least(t('gonogo'), t('choice'));
  levels['chaos-football'] = chaosFrom(levels);
  return levels;
}

export const BALL_TASKS: { exercise: ReactiveExerciseId; level: Level }[] = [
  { exercise: 'dynamic-space', level: 2 }, { exercise: 'decision-override', level: 2 }, { exercise: 'rule-shift', level: 1 }, { exercise: 'fake-signal', level: 2 },
];
export const BALL_ROUND_SEC = 45;
export const ballTestItems = (): ProgramItem[] =>
  BALL_TASKS.map(({ exercise, level }) => ({ exercise, level, auto: false, settings: { ...defaultReactiveSettings('ball'), roundSec: BALL_ROUND_SEC, rounds: 1, restSec: 45 } }));

const ballTier = (s: SelfSummary | null): Level => {
  if (!s || s.decisions < 2 || s.technique < 3 || s.losses > 3) return 1;
  return s.decisions >= 3 && s.technique >= 4 && s.losses <= 1 && (s.cognitive ?? 0) <= 6 ? 3 : 2;
};
/** Only the player's own rating is used here, and only for the levels with the ball. */
export function levelsFromBall(ball: { exercise: ReactiveExerciseId; self: Parameters<typeof summariseSelf>[0][number]['self'] }[]): Record<ReactiveExerciseId, Level> {
  const t = (id: ReactiveExerciseId) => ballTier(summariseSelf(ball.filter((b) => b.exercise === id)));
  const levels = everyExercise<Level>(() => 1);
  levels['dynamic-space'] = t('dynamic-space');
  levels['decision-override'] = t('decision-override');
  levels['late-decision'] = least(t('dynamic-space'), t('decision-override'));
  levels['rule-shift'] = t('rule-shift');
  levels['priority-reaction'] = t('rule-shift');
  levels['fake-signal'] = t('fake-signal');
  levels['chaos-football'] = chaosFrom(levels);
  return levels;
}
