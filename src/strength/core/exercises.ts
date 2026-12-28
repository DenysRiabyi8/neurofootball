import type { SourceId } from './sources';
import type { Equipment, Experience, Slot, StrengthProfile, StrengthTestId } from './types';

export const EXERCISE_IDS = [
  'backsquat', 'frontsquat', 'goblet', 'bodysquat',
  'trapdead', 'deadlift', 'rdl', 'dbrdl', 'singlerdl',
  'hipthrust', 'dbthrust', 'singlebridge',
  'bulgarian', 'bulgarianbody', 'lunge', 'lungebody',
  'bench', 'dbpress', 'pushup', 'pullup', 'dbrow', 'invertedrow', 'proneraise',
  'nordic', 'slider', 'copenhagen', 'copenhagenshort', 'sideadduction',
  'calfload', 'calfbody', 'plank', 'sideplank', 'deadbug',
  'boxjump', 'squatjump', 'broadjump', 'bound', 'pogo', 'dropjump', 'jumpsquat', 'isosplit',
] as const;
export type ExerciseId = (typeof EXERCISE_IDS)[number];

export interface Exercise {
  slots: Slot[];
  equipment: Equipment[];
  /** 'bar' and 'hand' are kilograms on the bar and in one hand, 'belt' is added to body mass. */
  load: 'bar' | 'hand' | 'belt' | 'none';
  /** How work without added load grows: from, to, step. */
  grow?: { unit: 'reps' | 'sec'; from: number; to: number; step: number };
  /** Each side in turn. */
  sided?: boolean;
  jump?: boolean;
  min?: Experience;
  harder?: ExerciseId;
  /** The test that sets the load. Maximums are never carried over to other exercises. */
  test?: StrengthTestId;
  sources: SourceId[];
}

const ALL: Equipment[] = ['gym', 'dumbbells', 'body'];
const HAND: Equipment[] = ['gym', 'dumbbells'];
const reps = (from: number, to: number, step = 1) => ({ unit: 'reps' as const, from, to, step });
const sec = (from: number, to: number, step = 5) => ({ unit: 'sec' as const, from, to, step });

/** Order matters: the first suitable exercise of a slot is the default one. */
export const EXERCISES: Record<ExerciseId, Exercise> = {
  backsquat: { slots: ['squat'], equipment: ['gym'], load: 'bar', min: 'some', test: 'squat', sources: ['styles2016', 'wisloff2004', 'ronnestad2008'] },
  frontsquat: { slots: ['squat'], equipment: ['gym'], load: 'bar', min: 'some', test: 'front', sources: ['contreras2017', 'suchomel2018'] },
  goblet: { slots: ['squat'], equipment: HAND, load: 'hand', sources: ['acsm2009', 'lloyd2014'] },
  bodysquat: { slots: ['squat'], equipment: ALL, load: 'none', grow: reps(10, 20, 2), sources: ['lloyd2014'] },
  trapdead: { slots: ['hinge'], equipment: ['gym'], load: 'bar', min: 'some', test: 'trap', sources: ['suchomel2018'] },
  deadlift: { slots: ['hinge'], equipment: ['gym'], load: 'bar', min: 'some', test: 'deadlift', sources: ['suchomel2018'] },
  rdl: { slots: ['hinge'], equipment: ['gym'], load: 'bar', min: 'some', sources: ['suchomel2019'] },
  dbrdl: { slots: ['hinge'], equipment: HAND, load: 'hand', sources: ['acsm2009', 'lloyd2014'] },
  singlerdl: { slots: ['hinge'], equipment: ALL, load: 'none', sided: true, grow: reps(6, 12), sources: ['lovell2018'] },
  hipthrust: { slots: ['thrust'], equipment: ['gym'], load: 'bar', min: 'some', test: 'thrust', sources: ['contreras2017'] },
  dbthrust: { slots: ['thrust'], equipment: HAND, load: 'hand', sources: ['contreras2017'] },
  singlebridge: { slots: ['thrust', 'ham'], equipment: ALL, load: 'none', sided: true, grow: reps(8, 20, 2), sources: ['freckleton2014'] },
  bulgarian: { slots: ['single'], equipment: HAND, load: 'hand', sided: true, min: 'some', test: 'bulgarian', sources: ['speirs2016', 'helme2019'] },
  lunge: { slots: ['single'], equipment: HAND, load: 'hand', sided: true, sources: ['speirs2016', 'lovell2018'] },
  bulgarianbody: { slots: ['single'], equipment: ALL, load: 'none', sided: true, grow: reps(8, 15), sources: ['speirs2016'] },
  lungebody: { slots: ['single'], equipment: ALL, load: 'none', sided: true, grow: reps(8, 15), harder: 'bulgarianbody', sources: ['lovell2018'] },
  bench: { slots: ['push'], equipment: ['gym'], load: 'bar', min: 'some', test: 'bench', sources: ['acsm2026'] },
  dbpress: { slots: ['push'], equipment: HAND, load: 'hand', sources: ['acsm2026'] },
  pushup: { slots: ['push'], equipment: ALL, load: 'none', grow: reps(6, 20, 2), sources: ['acsm2026'] },
  pullup: { slots: ['pull'], equipment: ['gym'], load: 'belt', min: 'some', test: 'pullup', sources: ['sanchez2017'] },
  dbrow: { slots: ['pull'], equipment: HAND, load: 'hand', sided: true, sources: ['acsm2026'] },
  invertedrow: { slots: ['pull'], equipment: ['gym'], load: 'none', grow: reps(6, 15), harder: 'pullup', sources: ['acsm2026'] },
  proneraise: { slots: ['pull'], equipment: ALL, load: 'none', grow: reps(8, 15), sources: ['acsm2026'] },
  nordic: { slots: ['ham'], equipment: ALL, load: 'none', min: 'some', grow: reps(4, 8), sources: ['petersen2011', 'horst2015', 'vandyk2019', 'impellizzeri2021', 'cuthbert2020'] },
  slider: { slots: ['ham'], equipment: ALL, load: 'none', grow: reps(5, 10), harder: 'nordic', sources: ['freckleton2014'] },
  copenhagen: { slots: ['add'], equipment: ALL, load: 'none', sided: true, min: 'some', grow: reps(4, 15), sources: ['haroy2019', 'ishoi2016'] },
  copenhagenshort: { slots: ['add'], equipment: ALL, load: 'none', sided: true, grow: reps(4, 15), harder: 'copenhagen', sources: ['haroy2019'] },
  sideadduction: { slots: ['add'], equipment: ALL, load: 'none', sided: true, grow: reps(8, 15), harder: 'copenhagenshort', sources: ['haroy2019'] },
  calfload: { slots: ['calf'], equipment: HAND, load: 'hand', sided: true, min: 'some', sources: ['hebert2025'] },
  calfbody: { slots: ['calf'], equipment: ALL, load: 'none', sided: true, grow: reps(10, 25, 2), sources: ['hebert2025', 'visser2025'] },
  sideplank: { slots: ['trunk'], equipment: ALL, load: 'none', sided: true, grow: sec(20, 45), sources: ['lauersen2018'] },
  plank: { slots: ['trunk'], equipment: ALL, load: 'none', grow: sec(30, 60), sources: ['lauersen2018'] },
  deadbug: { slots: ['trunk'], equipment: ALL, load: 'none', sided: true, grow: reps(6, 12), sources: ['lauersen2018'] },
  boxjump: { slots: ['jumpV'], equipment: ['gym'], load: 'none', jump: true, sources: ['ramirez2020', 'hoef2020'] },
  squatjump: { slots: ['jumpV'], equipment: ALL, load: 'none', jump: true, sources: ['ramirez2020', 'hoef2020'] },
  broadjump: { slots: ['jumpH'], equipment: ALL, load: 'none', jump: true, sources: ['ramirez2020', 'oliver2024'] },
  bound: { slots: ['jumpH'], equipment: ALL, load: 'none', jump: true, sided: true, min: 'trained', sources: ['ramirez2020'] },
  pogo: { slots: ['reactive'], equipment: ALL, load: 'none', jump: true, sources: ['ramirez2020'] },
  dropjump: { slots: ['reactive'], equipment: ['gym'], load: 'none', jump: true, min: 'trained', sources: ['byrne2017', 'flanagan2008'] },
  jumpsquat: { slots: ['loaded'], equipment: ['gym'], load: 'bar', jump: true, min: 'trained', sources: ['loturco2015', 'acsm2026', 'cormie2011'] },
  isosplit: { slots: ['iso'], equipment: ALL, load: 'none', sided: true, grow: sec(20, 45), sources: ['lum2019'] },
};

export const isExerciseId = (x: unknown): x is ExerciseId => typeof x === 'string' && Object.hasOwn(EXERCISES, x);
const RANK: Record<Experience, number> = { new: 0, some: 1, trained: 2 };

export type Chooser = Pick<StrengthProfile, 'equipment' | 'experience' | 'choice' | 'lifts'>;
export const suits = (id: ExerciseId, p: Chooser) => EXERCISES[id].equipment.includes(p.equipment) && RANK[EXERCISES[id].min ?? 'new'] <= RANK[p.experience];
/** Exercises made for the slot come before the ones that only help out there. */
export const optionsFor = (slot: Slot, p: Chooser) =>
  EXERCISE_IDS.filter((id) => EXERCISES[id].slots.includes(slot) && suits(id, p)).sort((a, b) => EXERCISES[a].slots.indexOf(slot) - EXERCISES[b].slots.indexOf(slot));

/** The player's choice, otherwise the first suitable exercise that did not hurt. */
export function exerciseFor(slot: Slot, p: Chooser): ExerciseId | null {
  const chosen = p.choice[slot];
  const free = optionsFor(slot, p).filter((id) => !p.lifts[id]?.blocked);
  return chosen && free.includes(chosen) ? chosen : (free[0] ?? null);
}
