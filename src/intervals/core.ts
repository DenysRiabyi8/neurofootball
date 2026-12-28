import type { Cue } from '@/engine/views';

/** `open` has no length: it lasts until the button is pressed. */
export type PartKind = 'work' | 'rest' | 'open';
export interface Part { id: string; kind: PartKind; sec: number; label: string }

export interface IntervalPlan {
  id: string;
  /** Empty means a name made from the numbers. */
  name: string;
  mode: 'same' | 'mixed';
  work: number;
  rest: number;
  reps: number;
  parts: Part[];
  sets: number;
  setRest: number;
  /** Seconds to get ready before the first part. */
  ready: number;
  createdAt: number;
}

export interface IntervalLog {
  id: string;
  at: number;
  day: string;
  name: string;
  /** Real time without pauses and skipped parts. */
  seconds: number;
  done: number;
  total: number;
}

export const LIMITS = { work: [1, 3600], rest: [0, 3600], reps: [1, 99], sets: [1, 20], setRest: [0, 3600], ready: [0, 60] } as const;
export const MAX_PARTS = 30;
export const READY = [0, 5, 10, 15, 20, 30, 60];
/** An open part takes this much of the timer's own timeline. After an hour the timer moves on by itself. */
export const OPEN_SEC = 3600;

export const clamp = (v: number, [min, max]: readonly [number, number]) => Math.max(min, Math.min(max, v));

/** "45", "90" and "1:30". Anything else gives NaN. */
export function parseTime(text: string) {
  const s = text.trim();
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return /^\d{1,4}$/.test(s) ? Number(s) : NaN;
}
export const inRange = (v: number, [min, max]: readonly [number, number]) => v >= min && v <= max;

export function clock(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

export interface Step { kind: PartKind | 'ready' | 'setRest'; sec: number; start: number; label: string; set: number; rep: number }

/** The whole session in order. There is no rest after the last work part. */
export function steps(p: IntervalPlan): Step[] {
  const list: Omit<Step, 'start'>[] = [];
  if (p.ready > 0) list.push({ kind: 'ready', sec: p.ready, label: '', set: 0, rep: 0 });
  let rep = 0;
  for (let set = 1; set <= p.sets; set++) {
    if (p.mode === 'same') {
      for (let i = 1; i <= p.reps; i++) {
        list.push({ kind: 'work', sec: p.work, label: '', set, rep: ++rep });
        if (i < p.reps && p.rest > 0) list.push({ kind: 'rest', sec: p.rest, label: '', set, rep });
      }
    } else {
      for (const part of p.parts) {
        if (part.kind !== 'rest') rep++;
        list.push({ kind: part.kind, sec: part.kind === 'open' ? OPEN_SEC : part.sec, label: part.label, set, rep });
      }
    }
    if (set < p.sets && p.setRest > 0) list.push({ kind: 'setRest', sec: p.setRest, label: '', set, rep });
  }
  let start = 0;
  return list.map((s) => {
    const step = { ...s, start };
    start += s.sec;
    return step;
  });
}

export const isWork = (s: Pick<Step, 'kind'>) => s.kind === 'work' || s.kind === 'open';
/** Seconds with a known length, open parts left out. */
export const timed = (list: Pick<Step, 'kind' | 'sec'>[]) => list.reduce((sum, s) => sum + (s.kind === 'open' ? 0 : s.sec), 0);

/** Three short beeps before every change, then a different signal for work and for rest. */
export function signals(list: Step[]) {
  const out: { at: number; cue: Cue }[] = [];
  for (const s of list) {
    if (s.kind !== 'ready') out.push({ at: s.start * 1000, cue: isWork(s) ? 'go' : 'double' });
    if (s.kind === 'open') continue;
    for (const left of [3, 2, 1]) if (s.sec > left) out.push({ at: (s.start + s.sec - left) * 1000, cue: 'count' });
  }
  const last = list.at(-1);
  if (last) out.push({ at: (last.start + last.sec) * 1000 - 1, cue: 'finish' });
  return out;
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown): x is number => Number.isInteger(x);
const within = (x: unknown, r: readonly [number, number]) => isInt(x) && inRange(x, r);

/** Rows from a backup file. A file edited by hand must not break the timer. */
export const validPlan = (p: unknown) =>
  isObject(p) && typeof p.name === 'string' && ['same', 'mixed'].includes(String(p.mode)) && typeof p.createdAt === 'number' &&
  (['work', 'rest', 'reps', 'sets', 'setRest', 'ready'] as const).every((k) => within(p[k], LIMITS[k])) &&
  Array.isArray(p.parts) && p.parts.length >= 1 && p.parts.length <= MAX_PARTS &&
  p.parts.every((x) => isObject(x) && typeof x.id === 'string' && typeof x.label === 'string' && ['work', 'rest', 'open'].includes(String(x.kind)) && within(x.sec, LIMITS.work));
export const validLog = (l: unknown) =>
  isObject(l) && typeof l.name === 'string' && typeof l.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.day) &&
  [l.at, l.seconds, l.done, l.total].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0);
