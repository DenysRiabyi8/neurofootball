import { defaultReactiveSettings } from '../core/levels';
import { ballTestItems } from '../core/assessment';
import { buildSession, exercisesFor, READY, READY_IDS, type ReadyId, REST_BETWEEN } from '../core/programs';
import { type CycleSession, GOALS, type ProgramItem, REACTIVE_IDS, type ReactiveExerciseId, type ReactiveGoal, type ReactiveMode, type ReactiveProfile, type SessionMinutes, type SessionSource } from '../core/types';
import type { ReactiveData } from './useReactive';

/** Everything that is needed to start and to save a training. */
export interface Plan {
  items: ProgramItem[];
  between: number;
  mode: ReactiveMode;
  source: SessionSource;
  kind: 'training' | 'practice' | 'demo' | 'ball-test';
  title: { exercise: ReactiveExerciseId } | { ready: ReadyId } | { goal: ReactiveGoal } | { name: string } | { test: true };
  programId?: string;
  planId?: string;
  plannedId?: string;
  back: string;
}
export const isExercise = (x: string): x is ReactiveExerciseId => (REACTIVE_IDS as readonly string[]).includes(x);
export const isGoal = (x: string): x is ReactiveGoal => (GOALS as readonly string[]).includes(x);
const isReady = (x: string): x is ReadyId => (READY_IDS as readonly string[]).includes(x);
export const MINUTES: SessionMinutes[] = [5, 10, 15, 20];

export const exerciseSettings = (p: ReactiveProfile, id: ReactiveExerciseId) => p.settings[id] ?? defaultReactiveSettings('screen');
export const goalItems = (d: Pick<ReactiveData, 'profile' | 'rows'>, goal: ReactiveGoal, minutes: SessionMinutes, mode: ReactiveMode, light: boolean) => {
  const levels = d.profile.levels[mode];
  const turn = new Set(d.rows.map((r) => r.sessionId)).size;
  return buildSession({ exercises: exercisesFor(goal, levels, turn), minutes, mode, levels, light });
};
export const readyItems = (p: ReactiveProfile, id: ReadyId) => {
  const { exercises, minutes, mode, light } = READY[id];
  return buildSession({ exercises, minutes, mode, levels: p.levels[mode], light });
};
/** Learning sessions stay easy. The day itself may ask for an even shorter one. */
export const cycleItems = (d: Pick<ReactiveData, 'profile' | 'rows'>, s: CycleSession, minutes: SessionMinutes) =>
  s.notes.includes('matchNear') ? readyItems(d.profile, 'prematch') : goalItems(d, s.goal, minutes, s.mode, s.kind === 'light');

export function planFor(d: ReactiveData, kind: string, id: string, q: URLSearchParams): Plan | null {
  const { profile } = d;
  if ((kind === 'exercise' || kind === 'practice' || kind === 'demo') && isExercise(id)) {
    const saved = exerciseSettings(profile, id);
    const own = profile.levels[saved.mode][id].level;
    const level = kind === 'demo' ? Math.min(5, Math.max(1, Number(q.get('level')) || own)) as ProgramItem['level'] : own;
    const short = kind === 'demo' ? { rounds: 1, roundSec: 30, tempo: 0.8 } : kind === 'practice' ? { rounds: 1, roundSec: 40 } : {};
    return { items: [{ exercise: id, level, auto: true, settings: { ...saved, ...short } }], between: 0, mode: saved.mode, source: 'exercise', kind: kind === 'exercise' ? 'training' : kind, title: { exercise: id }, back: `/reactive/exercise/${id}` };
  }
  if (kind === 'ready' && isReady(id)) return { items: readyItems(profile, id), between: REST_BETWEEN[READY[id].mode], mode: READY[id].mode, source: 'program', kind: 'training', title: { ready: id }, programId: id, back: '/reactive/programs' };
  if (kind === 'goal' && isGoal(id)) {
    const minutes = MINUTES.find((m) => m === Number(q.get('min'))) ?? 10;
    const mode: ReactiveMode = q.get('mode') === 'ball' ? 'ball' : 'screen';
    return { items: goalItems(d, id, minutes, mode, q.get('light') === '1'), between: REST_BETWEEN[mode], mode, source: 'personal', kind: 'training', title: { goal: id }, back: '/reactive/programs' };
  }
  if (kind === 'custom') {
    const p = d.programs.find((x) => x.id === id);
    return p?.items.length ? { items: p.items, between: p.restBetweenSec, mode: p.items[0]!.settings.mode, source: 'custom', kind: 'training', title: { name: p.name }, programId: id, back: '/reactive/programs' } : null;
  }
  if (kind === 'cycle') {
    const s = d.cycle?.sessions.find((x) => x.id === id);
    return s && s.kind !== 'test' ? { items: cycleItems(d, s, d.cycle!.minutes), between: REST_BETWEEN[s.mode], mode: s.mode, source: 'cycle', kind: 'training', title: { goal: s.goal }, planId: d.cycle!.id, plannedId: s.id, back: '/reactive/plan' } : null;
  }
  if (kind === 'test' && id === 'ball') return { items: ballTestItems(), between: 45, mode: 'ball', source: 'program', kind: 'ball-test', title: { test: true }, back: '/reactive/test' };
  return null;
}
