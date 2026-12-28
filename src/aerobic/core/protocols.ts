import type { SourceId } from './sources';
import type { Dose, Evidence, Experience, Family, Fitness, ProtocolId, Reference } from './types';

/** Work and rest intensity as a share of the reference speed. */
interface Speeds { work: number; rest: number | null; evidence: Evidence; sources: SourceId[] }

export interface Protocol {
  id: ProtocolId;
  family: Family;
  /** Order matters: the first available reference is used. */
  speeds: Partial<Record<'mas' | 'vift', Speeds>>;
  prefer: ('mas' | 'vift')[];
  /** False when the protocol makes no sense without a tested speed. */
  rpeAllowed: boolean;
  work: number;
  rest: number;
  restMode: 'passive' | 'walk' | 'jog';
  setRest: number;
  /** [sets, reps, work seconds when they differ]. Every next step adds volume, never speed. */
  steps: [number, number, number?][];
  /** Target share of maximum heart rate. Null for short intervals, where pulse lags behind. */
  hr: [number, number] | null;
  /** Expected effort of the whole session, CR10. */
  rpe: [number, number];
  /** Always run as a shuttle of this length. */
  shuttle?: number;
  sources: SourceId[];
  evidence: Evidence;
}

export const PROTOCOLS: Record<ProtocolId, Protocol> = {
  long: {
    id: 'long', family: 'long', prefer: ['mas', 'vift'], rpeAllowed: true, work: 180, rest: 120, restMode: 'walk', setRest: 0,
    speeds: { mas: { work: 0.95, rest: null, evidence: 'review', sources: ['laursen2013b'] }, vift: { work: 0.85, rest: null, evidence: 'manual', sources: ['nsca2011'] } },
    steps: [[1, 3], [1, 4], [1, 5], [1, 6], [1, 7]], hr: [0.9, 0.95], rpe: [6, 8], sources: ['laursen2013a', 'laursen2013b', 'nsca2011'], evidence: 'review',
  },
  four: {
    id: 'four', family: 'long', prefer: ['mas', 'vift'], rpeAllowed: true, work: 240, rest: 180, restMode: 'jog', setRest: 0,
    // The studies set heart rate only. The speeds are a starting point of our own.
    speeds: { mas: { work: 0.9, rest: 0.6, evidence: 'own', sources: [] }, vift: { work: 0.8, rest: 0.5, evidence: 'own', sources: [] } },
    steps: [[1, 2], [1, 3], [1, 4], [1, 5]], hr: [0.9, 0.95], rpe: [6, 8], sources: ['helgerud2001', 'impellizzeri2006', 'rabbani2014'], evidence: 'study',
  },
  masref: {
    id: 'masref', family: 'long', prefer: ['mas'], rpeAllowed: false, work: 120, rest: 120, restMode: 'walk', setRest: 0,
    speeds: { mas: { work: 1, rest: null, evidence: 'review', sources: ['laursen2013b', 'bok2021'] } },
    steps: [[1, 4], [1, 5], [1, 6], [1, 7], [1, 8]], hr: [0.9, 0.95], rpe: [6, 8], sources: ['laursen2013b', 'bok2021'], evidence: 'review',
  },
  short: {
    id: 'short', family: 'short', prefer: ['vift', 'mas'], rpeAllowed: true, work: 20, rest: 20, restMode: 'jog', setRest: 180,
    speeds: { mas: { work: 1.1, rest: 0.6, evidence: 'review', sources: ['laursen2013b'] }, vift: { work: 0.95, rest: 0.45, evidence: 'review', sources: ['laursen2013b'] } },
    steps: [[2, 6], [2, 8], [2, 10], [2, 12], [3, 10]], hr: null, rpe: [6, 8], sources: ['laursen2013a', 'laursen2013b'], evidence: 'review',
  },
  s15: {
    id: 's15', family: 'short', prefer: ['vift', 'mas'], rpeAllowed: false, work: 15, rest: 15, restMode: 'passive', setRest: 180,
    speeds: { mas: { work: 1.2, rest: null, evidence: 'study', sources: ['dupont2004', 'dai2023'] }, vift: { work: 0.95, rest: null, evidence: 'study', sources: ['buchheit2009b', 'dai2023'] } },
    steps: [[2, 8], [2, 10], [2, 12], [2, 14], [2, 16]], hr: null, rpe: [6, 8], sources: ['dupont2004', 'buchheit2009b', 'dai2023', 'dellal2012'], evidence: 'study',
  },
  s3015: {
    id: 's3015', family: 'short', prefer: ['vift', 'mas'], rpeAllowed: true, work: 30, rest: 15, restMode: 'passive', setRest: 180,
    speeds: { vift: { work: 0.9, rest: null, evidence: 'manual', sources: ['nsca2011'] }, mas: { work: 1, rest: null, evidence: 'review', sources: ['laursen2013b'] } },
    steps: [[2, 6], [2, 8], [2, 10], [3, 8], [3, 10]], hr: null, rpe: [6, 8], sources: ['nsca2011', 'laursen2013b'], evidence: 'manual',
  },
  s3030: {
    id: 's3030', family: 'short', prefer: ['mas', 'vift'], rpeAllowed: true, work: 30, rest: 30, restMode: 'jog', setRest: 180,
    speeds: { mas: { work: 1, rest: 0.5, evidence: 'study', sources: ['billat2000'] }, vift: { work: 0.9, rest: 0.4, evidence: 'manual', sources: ['nsca2011'] } },
    steps: [[2, 5], [2, 6], [2, 8], [2, 10], [2, 12]], hr: null, rpe: [6, 8], sources: ['billat2000', 'dellal2012', 'nsca2011'], evidence: 'study',
  },
  viftref: {
    id: 'viftref', family: 'short', prefer: ['vift'], rpeAllowed: false, work: 45, rest: 15, restMode: 'passive', setRest: 180,
    speeds: { vift: { work: 0.9, rest: null, evidence: 'manual', sources: ['nsca2011'] } },
    steps: [[2, 5], [2, 6], [2, 7], [2, 8], [3, 7]], hr: null, rpe: [6, 8], sources: ['nsca2011', 'buchheit2008'], evidence: 'manual',
  },
  football: {
    id: 'football', family: 'short', prefer: ['vift'], rpeAllowed: true, work: 30, rest: 30, restMode: 'passive', setRest: 180, shuttle: 40,
    speeds: { vift: { work: 0.93, rest: null, evidence: 'manual', sources: ['nsca2011'] } },
    steps: [[2, 6], [2, 8], [2, 10], [2, 12], [3, 10]], hr: null, rpe: [6, 8], sources: ['nsca2011', 'dellal2012'], evidence: 'manual',
  },
  easy: {
    id: 'easy', family: 'easy', prefer: ['mas'], rpeAllowed: true, work: 1200, rest: 0, restMode: 'walk', setRest: 0,
    speeds: { mas: { work: 0.6, rest: null, evidence: 'own', sources: ['laursen2013b'] } },
    steps: [[1, 1, 1200], [1, 1, 1500], [1, 1, 1800], [1, 1, 2100], [1, 1, 2400]], hr: [0.6, 0.7], rpe: [2, 4], sources: ['rabbani2014', 'laursen2013b'], evidence: 'own',
  },
};

export const isProtocolId = (id: string): id is ProtocolId => id in PROTOCOLS;
export const topLevel = (p: Protocol) => p.steps.length - 1;
/** Highest dose any protocol of the family can offer. */
export const FAMILY_TOP: Record<Family, number> = { long: 4, short: 4, easy: 4 };
export const START_LEVEL: Record<Experience, number> = { new: 0, some: 1, trained: 2 };

export function referenceFor(p: Protocol, f: Fitness): Reference | null {
  for (const r of p.prefer) if (f[r] !== null) return r;
  return p.rpeAllowed ? 'rpe' : null;
}

const volume = (d: Dose) => d.sets * d.reps * d.work;

/** About half of the volume at the same speed (taper studies: minus 41 to 60%). */
export function lightDose(p: Protocol, d: Dose): Dose {
  if (p.family === 'easy') return { ...d, work: Math.max(900, Math.round((d.work * 0.6) / 60) * 60) };
  const total = Math.max(2, Math.round(d.sets * d.reps * 0.5));
  const sets = d.sets > 1 && total >= 8 ? 2 : 1;
  return { ...d, sets, reps: Math.max(1, Math.round(total / sets)) };
}

export function doseAt(p: Protocol, level: number, light = false): Dose {
  const [sets, reps, work] = p.steps[Math.min(topLevel(p), Math.max(0, level))]!;
  const d = { sets, reps, work: work ?? p.work };
  return light ? lightDose(p, d) : d;
}

export const WARMUP = { key: 600, easy: 180 } as const;
export const COOLDOWN = { key: 300, easy: 120 } as const;

export function sessionSeconds(p: Protocol, d: Dose) {
  const kind = p.family === 'easy' ? 'easy' : 'key';
  const main = d.sets * (d.reps * d.work + (d.reps - 1) * p.rest) + (d.sets - 1) * p.setRest;
  return WARMUP[kind] + main + COOLDOWN[kind];
}

/** The largest dose not above `level` that fits the time the player has. */
export function fitDose(p: Protocol, level: number, minutes: number, light = false) {
  for (let l = Math.min(topLevel(p), Math.max(0, level)); l >= 0; l--) {
    const dose = doseAt(p, l, light);
    if (sessionSeconds(p, dose) <= minutes * 60) return { level: l, dose, trimmed: l < Math.min(topLevel(p), level) };
  }
  // Even the smallest dose is too long: fewer repetitions of the smallest one
  let dose = doseAt(p, 0, light);
  while (sessionSeconds(p, dose) > minutes * 60 && dose.sets * dose.reps > 1) dose = dose.sets > 1 ? { ...dose, sets: dose.sets - 1 } : { ...dose, reps: dose.reps - 1 };
  return { level: 0, dose, trimmed: true };
}

export { volume as doseVolume };
