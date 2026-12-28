import { EXERCISES, type ExerciseId, exerciseFor, optionsFor } from './exercises';
import { roundLoad } from './formulas';
import type { Item, Phase, Slot, StrengthProfile, Template } from './types';

export interface Scheme { sets: number; reps: number; pct: number; rir: [number, number]; rest: number }
/** The main lifts. Loads of 80% and more for strength, 2–3 sets: ACSM 2026. Exact numbers inside the ranges are our own. */
export const MAIN: Record<Phase, Scheme> = {
  tech: { sets: 2, reps: 10, pct: 0.65, rir: [4, 5], rest: 90 },
  base: { sets: 3, reps: 8, pct: 0.75, rir: [3, 4], rest: 120 },
  strength: { sets: 3, reps: 5, pct: 0.825, rir: [2, 3], rest: 180 },
  heavy: { sets: 3, reps: 3, pct: 0.875, rir: [2, 3], rest: 180 },
  power: { sets: 3, reps: 3, pct: 0.85, rir: [3, 4], rest: 180 },
  maintain: { sets: 2, reps: 4, pct: 0.85, rir: [2, 3], rest: 180 },
};
/** Lighter lifts around the main ones. */
export const ASSIST: Record<Phase, Scheme> = {
  tech: { sets: 2, reps: 10, pct: 0.65, rir: [4, 5], rest: 90 },
  base: { sets: 2, reps: 8, pct: 0.75, rir: [3, 4], rest: 90 },
  strength: { sets: 2, reps: 6, pct: 0.8, rir: [2, 3], rest: 120 },
  heavy: { sets: 2, reps: 6, pct: 0.8, rir: [2, 3], rest: 120 },
  power: { sets: 2, reps: 6, pct: 0.8, rir: [2, 3], rest: 120 },
  maintain: { sets: 1, reps: 6, pct: 0.8, rir: [2, 3], rest: 120 },
};
/** Jumps: sets, repetitions. All of them fresh and with full rest. At most 24 per exercise (power volume of ACSM 2026). */
const JUMPS: Record<Phase, [number, number]> = { tech: [2, 4], base: [3, 4], strength: [3, 4], heavy: [3, 3], power: [4, 4], maintain: [2, 4] };
const LOADED_PCT = 0.3;

/** Order of work, and priority: when time is short, the highest numbers go first. */
const TEMPLATES: Record<Template, [Slot, number][]> = {
  A: [['jumpV', 3], ['squat', 1], ['push', 4], ['single', 3], ['ham', 2], ['calf', 5], ['trunk', 6]],
  B: [['jumpH', 3], ['hinge', 1], ['pull', 4], ['single', 3], ['add', 2], ['calf', 5], ['trunk', 6]],
  C: [['reactive', 3], ['thrust', 1], ['iso', 5], ['pull', 4], ['add', 2], ['calf', 5], ['trunk', 6]],
  F: [['jumpV', 4], ['squat', 1], ['hinge', 2], ['ham', 2], ['add', 3], ['push', 5], ['pull', 5], ['calf', 6]],
};
const MAIN_SLOTS: Slot[] = ['squat', 'hinge', 'thrust'];
/** Small muscles and trunk recover quickly and need less rest. */
const SMALL: Slot[] = ['ham', 'add', 'calf', 'trunk', 'iso'];

export const GENERAL_WARMUP = 480;
const RAMP_SEC = 240;
export const itemSeconds = (i: Item) => {
  const { sided } = EXERCISES[i.exerciseId];
  const work = i.reps * (i.unit === 'sec' ? 1 : 4) * (sided ? 2 : 1);
  return i.sets * work + (i.sets - 1) * i.rest + 60 + (i.main && EXERCISES[i.exerciseId].load !== 'none' ? RAMP_SEC : 0);
};
export const sessionMinutes = (items: Item[]) => Math.round((GENERAL_WARMUP + items.reduce((s, i) => s + itemSeconds(i), 0)) / 60);

export interface SessionOptions {
  light?: boolean;
  noEccentric?: boolean;
  /** Share of the usual load on a bad day or after a break. */
  cut?: number;
}
type Profile = Pick<StrengthProfile, 'equipment' | 'experience' | 'choice' | 'lifts' | 'volume' | 'minutes' | 'bodyMass' | 'step'>;

/** Kilograms for the exercise, or null when there is nothing to calculate from. */
export function loadFor(id: ExerciseId, pct: number, p: Pick<Profile, 'lifts' | 'bodyMass' | 'step'>, cut = 1): number | null {
  const { load } = EXERCISES[id];
  const max = p.lifts[id]?.max;
  if (load === 'none' || !max) return null;
  if (load === 'belt') return Math.max(0, roundLoad(max * pct * cut - p.bodyMass, p.step));
  // Dumbbells come in kilograms, not in plates
  const step = load === 'hand' ? 1 : p.step;
  return Math.max(step, roundLoad(max * pct * cut, step));
}

const half = (n: number) => Math.max(1, Math.ceil(n / 2));

export function buildItem(slot: Slot, id: ExerciseId, phase: Phase, p: Profile, o: SessionOptions = {}): Item {
  const x = EXERCISES[id];
  const main = MAIN_SLOTS.includes(slot);
  const sets = (n: number) => {
    const planned = Math.max(1, n + (p.volume === 0 ? -1 : main && p.volume === 2 && p.experience === 'trained' ? 1 : 0));
    return o.light ? half(planned) : planned;
  };
  if (x.jump) {
    const [n, reps] = JUMPS[phase];
    const loaded = slot === 'loaded';
    const max = p.lifts.backsquat?.max;
    return { slot, exerciseId: id, sets: sets(n), reps: slot === 'reactive' && id === 'pogo' ? 10 : reps, unit: 'reps', rir: null, pct: loaded ? LOADED_PCT : null, load: loaded && max ? Math.max(20, roundLoad(max * LOADED_PCT * (o.cut ?? 1), p.step)) : null, rest: 120, main: false };
  }
  const scheme = (main ? MAIN : ASSIST)[phase];
  if (x.load === 'none') {
    const g = x.grow!;
    const amount = Math.min(g.to, Math.max(g.from, p.lifts[id]?.amount ?? g.from));
    return { slot, exerciseId: id, sets: sets(main ? scheme.sets : slot === 'add' ? 1 : 2), reps: amount, unit: g.unit, rir: g.unit === 'reps' ? [2, 3] : null, pct: null, load: null, rest: SMALL.includes(slot) ? 60 : 90, main };
  }
  return { slot, exerciseId: id, sets: sets(scheme.sets), reps: scheme.reps, unit: 'reps', rir: scheme.rir, pct: scheme.pct, load: loadFor(id, scheme.pct, p, o.cut), rest: scheme.rest, main };
}

/** The whole session, already cut to the time the player has. */
export function buildSession(template: Template, phase: Phase, p: Profile, o: SessionOptions = {}): { items: Item[]; dropped: Slot[] } {
  const slots = TEMPLATES[template].map(([slot, priority]) => {
    // Weighted jumps only for the trained, in the power phase and with a known squat
    const loaded = slot === 'jumpV' && phase === 'power' && p.lifts.backsquat?.max && optionsFor('loaded', p).length > 0;
    return { slot: loaded ? ('loaded' as const) : slot, priority };
  });
  let list = slots.flatMap(({ slot, priority }) => {
    let id = exerciseFor(slot, p);
    if (id === 'nordic' && o.noEccentric) id = optionsFor('ham', p).find((x) => x === 'singlebridge' && !p.lifts[x]?.blocked) ?? null;
    return id ? [{ priority, item: buildItem(slot, id, phase, p, o) }] : [];
  });
  const dropped: Slot[] = [];
  while (list.length > 2 && sessionMinutes(list.map((x) => x.item)) > p.minutes) {
    const worst = list.reduce((a, b) => (b.priority >= a.priority ? b : a));
    dropped.push(worst.item.slot);
    list = list.filter((x) => x !== worst);
  }
  return { items: list.map((x) => x.item), dropped };
}

/** Lighter sets before the first heavy one: share of the working load, repetitions. */
export const rampFor = (load: number, step: number): [number, number][] =>
  ([[0.5, 8], [0.7, 5], [0.85, 2]] as const).map(([share, reps]): [number, number] => [roundLoad(load * share, step), reps]).filter(([kg]) => kg >= 20 && kg < load);
