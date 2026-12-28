import { asymmetry, estimateMax, flightHeight, MAX_REPS, mean, reactiveIndex, relative } from './formulas';
import type { SourceId } from './sources';
import type { Equipment, StrengthProfile, StrengthTest, StrengthTestId, StrengthTestInput } from './types';
import type { Evidence } from '@/aerobic/core/types';

export interface StrengthTestDef {
  group: 'max' | 'jump' | 'iso';
  kind: 'rm' | 'trials' | 'sides' | 'drops';
  /** Ways to enter the result. The first is the default. */
  modes: { id: string; unit: StrengthTest['unit']; min: number; max: number }[];
  /** Best attempt or the mean of attempts. */
  take: 'best' | 'mean';
  equipment: Equipment[];
  /** Needs a force plate or a dynamometer in the default mode. */
  device?: boolean;
  /** Only several repetitions, never a single maximal one. */
  submax?: boolean;
  /** Typical error, percent. Null: not found for this way of testing. */
  error: number | null;
  estimatedError: number | null;
  minutes: number;
  sources: SourceId[];
  evidence: Evidence;
}

const rm = (sources: SourceId[], estimatedError: number | null, more: Partial<StrengthTestDef> = {}): StrengthTestDef => ({
  group: 'max', kind: 'rm', modes: [{ id: 'kg', unit: 'kg', min: 5, max: 400 }], take: 'best', equipment: ['gym'], error: 4.2, estimatedError, minutes: 25,
  sources: ['grgic2020', 'lesuer1997', 'reynolds2006', ...sources], evidence: 'study', ...more,
});
const jump = [{ id: 'cm', unit: 'cm', min: 5, max: 100 }, { id: 'ms', unit: 'cm', min: 200, max: 900 }] satisfies StrengthTestDef['modes'];
const ALL: Equipment[] = ['gym', 'dumbbells', 'body'];

export const STRENGTH_TESTS: Record<StrengthTestId, StrengthTestDef> = {
  squat: rm(['wisloff2004', 'styles2016'], 8),
  front: rm([], null),
  trap: rm([], null),
  deadlift: rm([], null),
  bench: rm([], 6),
  thrust: rm(['contreras2017'], null),
  bulgarian: rm(['helme2019'], null, { equipment: ['gym', 'dumbbells'], submax: true, error: null, modes: [{ id: 'kg', unit: 'kg', min: 1, max: 120 }] }),
  pullup: rm(['sanchez2017'], null, { modes: [{ id: 'kg', unit: 'kg', min: 0, max: 150 }] }),
  cmj: { group: 'jump', kind: 'trials', modes: jump, take: 'mean', equipment: ALL, error: 4.6, estimatedError: null, minutes: 12, sources: ['markovic2004', 'claudino2017', 'balsalobre2015', 'linthorne2001'], evidence: 'study' },
  sj: { group: 'jump', kind: 'trials', modes: jump, take: 'mean', equipment: ALL, error: 4.6, estimatedError: null, minutes: 12, sources: ['markovic2004', 'linthorne2001'], evidence: 'study' },
  drop: { group: 'jump', kind: 'drops', modes: [{ id: 'rsi', unit: 'rsi', min: 0.2, max: 5 }], take: 'best', equipment: ['gym'], error: 4.2, estimatedError: null, minutes: 15, sources: ['flanagan2008', 'byrne2017'], evidence: 'study' },
  rsi: { group: 'jump', kind: 'drops', modes: [{ id: 'rsi', unit: 'rsi', min: 0.2, max: 5 }], take: 'best', equipment: ['gym'], error: 4.2, estimatedError: null, minutes: 25, sources: ['byrne2017', 'flanagan2008'], evidence: 'study' },
  broad: { group: 'jump', kind: 'trials', modes: [{ id: 'cm', unit: 'cm', min: 50, max: 380 }], take: 'best', equipment: ALL, error: 4.6, estimatedError: null, minutes: 12, sources: ['markovic2004', 'cuenca2022'], evidence: 'study' },
  hop: { group: 'jump', kind: 'sides', modes: [{ id: 'cm', unit: 'cm', min: 30, max: 320 }], take: 'best', equipment: ALL, error: 5.6, estimatedError: null, minutes: 15, sources: ['munro2011', 'reid2007', 'bishop2020'], evidence: 'study' },
  imtp: { group: 'iso', kind: 'trials', modes: [{ id: 'N', unit: 'N', min: 500, max: 8000 }], take: 'best', equipment: ['gym'], device: true, error: 4.9, estimatedError: null, minutes: 20, sources: ['comfort2019', 'grgicimtp2022', 'maffiuletti2016'], evidence: 'study' },
  nordic: { group: 'iso', kind: 'sides', modes: [{ id: 'N', unit: 'N', min: 50, max: 900 }, { id: 'deg', unit: 'deg', min: 5, max: 90 }], take: 'best', equipment: ALL, error: 8.5, estimatedError: null, minutes: 15, sources: ['opar2013', 'soga2023'], evidence: 'study' },
  squeeze: { group: 'iso', kind: 'trials', modes: [{ id: 'N', unit: 'N', min: 50, max: 1200 }, { id: 'mmHg', unit: 'mmHg', min: 40, max: 400 }], take: 'best', equipment: ALL, device: true, error: 8.6, estimatedError: null, minutes: 10, sources: ['delahunt2011', 'ishoi2025', 'moreno2019'], evidence: 'study' },
  isosplit: { group: 'iso', kind: 'sides', modes: [{ id: 'N', unit: 'N', min: 300, max: 6000 }, { id: 'sec', unit: 'sec', min: 3, max: 300 }], take: 'best', equipment: ALL, error: null, estimatedError: null, minutes: 15, sources: ['bishopiso2021', 'lum2019'], evidence: 'own' },
  calf: { group: 'iso', kind: 'sides', modes: [{ id: 'reps', unit: 'reps', min: 1, max: 100 }], take: 'best', equipment: ALL, error: 10, estimatedError: null, minutes: 10, sources: ['hebert2025', 'visser2025'], evidence: 'study' },
};

/** A single maximal attempt is only for trained adults. Everyone else does several repetitions. Our own limit. */
export const mayGoMax = (p: Pick<StrengthProfile, 'experience' | 'youth'>, id: StrengthTestId) => p.experience === 'trained' && !p.youth && !STRENGTH_TESTS[id].submax;

const BATTERY: Record<Equipment, StrengthTestId[]> = {
  gym: ['squat', 'cmj', 'hop', 'calf', 'bench'],
  dumbbells: ['bulgarian', 'cmj', 'hop', 'calf'],
  body: ['cmj', 'broad', 'hop', 'calf'],
};
/** Three to five tests. Beginners learn the lifts first, so they only jump and raise. */
export const batteryFor = (p: Pick<StrengthProfile, 'experience' | 'equipment'>): StrengthTestId[] => (p.experience === 'new' ? BATTERY.body : BATTERY[p.equipment]);

const inside = (xs: number[], m: { min: number; max: number }) => xs.length > 0 && xs.every((x) => Number.isFinite(x) && x >= m.min && x <= m.max);

export type Score = Omit<StrengthTest, 'id' | 'testId' | 'at' | 'day' | 'input'>;
const EMPTY = { estimated: false, relative: null, left: null, right: null, asymmetry: null };

/** Null means a typing mistake or an incomplete form. */
export function scoreStrength(id: StrengthTestId, input: StrengthTestInput): Score | null {
  const def = STRENGTH_TESTS[id];
  const mode = def.modes.find((m) => m.id === input.mode) ?? def.modes[0]!;
  const { bodyMass } = input;
  if (def.kind === 'rm') {
    const { load = -1, reps = 0 } = input;
    if (load < mode.min || load > mode.max || reps < 1 || reps > MAX_REPS || !Number.isInteger(reps) || (def.submax && reps < 3)) return null;
    if (id === 'pullup' && !bodyMass) return null;
    // A pull-up lifts the body too
    const est = estimateMax(id === 'pullup' ? load + bodyMass! : load, reps);
    if (!est) return null;
    return { ...EMPTY, value: est.value, unit: 'kg', estimated: reps > 1, relative: bodyMass ? relative(est.value, bodyMass) : null };
  }
  if (def.kind === 'drops') {
    const rows = input.drops ?? [];
    if (!rows.length || rows.some((r) => r.box < 10 || r.box > 80 || r.contact < 100 || r.contact > 600 || r.flight < 200 || r.flight > 900)) return null;
    const scored = rows.map((r) => ({ box: r.box, rsi: reactiveIndex(r.flight, r.contact) }));
    const best = scored.reduce((a, b) => (b.rsi > a.rsi ? b : a));
    return best.rsi < mode.min || best.rsi > mode.max ? null : { ...EMPTY, value: best.rsi, unit: 'rsi', bestBox: best.box };
  }
  if (def.kind === 'sides') {
    if (!inside(input.left ?? [], mode) || !inside(input.right ?? [], mode)) return null;
    const left = Math.max(...input.left!);
    const right = Math.max(...input.right!);
    return { ...EMPTY, value: mean([left, right]), unit: mode.unit, left, right, asymmetry: asymmetry(left, right), relative: mode.unit === 'N' && bodyMass ? relative(mean([left, right]), bodyMass) : null };
  }
  const trials = input.trials ?? [];
  if (!inside(trials, mode)) return null;
  const xs = mode.id === 'ms' ? trials.map(flightHeight) : trials;
  const value = def.take === 'mean' ? mean(xs) : Math.max(...xs);
  return { ...EMPTY, value, unit: mode.unit, relative: mode.unit === 'N' && bodyMass ? relative(value, bodyMass) : null };
}

/** The limit for calling a change real. Null when the two results were not measured in the same way. */
export function changeLimit(now: StrengthTest, before: StrengthTest) {
  if (now.unit !== before.unit || now.estimated !== before.estimated) return null;
  const def = STRENGTH_TESTS[now.testId];
  if (now.unit === 'deg' || now.unit === 'mmHg' || now.unit === 'sec') return null;
  return now.estimated ? def.estimatedError : def.error;
}
export type Verdict = 'better' | 'worse' | 'noise' | 'unknown';
export function compareStrength(now: StrengthTest, before: StrengthTest): { percent: number; verdict: Verdict } {
  const percent = Number((((now.value - before.value) / before.value) * 100).toFixed(1));
  const limit = changeLimit(now, before);
  if (limit === null) return { percent, verdict: 'unknown' };
  if (Math.abs(percent) <= limit) return { percent, verdict: 'noise' };
  return { percent, verdict: percent > 0 ? 'better' : 'worse' };
}

/** Warm-up sets before a maximal or a several-repetition attempt, share of the expected result (ACSM steps). */
export const RAMP: [share: number, reps: number, rest: number][] = [[0.5, 7, 60], [0.7, 4, 120], [0.9, 2, 180]];
