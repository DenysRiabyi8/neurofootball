import type { Cue } from '@/engine/views';
import { hrZone, shuttleMetres, straightMetres } from './formulas';
import { COOLDOWN, type Protocol, referenceFor, sessionSeconds, WARMUP } from './protocols';
import type { Dose, Evidence, Fitness, Reference } from './types';

export interface Prescription {
  protocol: Protocol;
  reference: Reference;
  dose: Dose;
  /** km/h, null when the session is led by effort. */
  speed: number | null;
  restSpeed: number | null;
  percent: number | null;
  speedEvidence: Evidence | null;
  /** Metres in one work interval. */
  metres: number | null;
  turns: number;
  /** 0 is straight running. */
  shuttle: number;
  /** Metres of work intervals only. */
  workMetres: number | null;
  workSec: number;
  totalSec: number;
  hr: readonly [number, number] | null;
  hrEstimated: boolean;
  rpe: [number, number];
}

/** Null when the protocol needs a test the player has not done. */
export function prescribe(protocol: Protocol, dose: Dose, f: Fitness, shuttleLength: number): Prescription | null {
  const reference = referenceFor(protocol, f);
  if (!reference) return null;
  const plan = reference === 'rpe' ? undefined : protocol.speeds[reference];
  const base = reference === 'rpe' ? null : f[reference];
  const speed = plan && base ? Number((base * plan.work).toFixed(1)) : null;
  const restSpeed = plan?.rest && base ? Number((base * plan.rest).toFixed(1)) : null;
  // Long and easy runs lose their meaning on a short shuttle, so they are always straight
  const shuttle = protocol.shuttle ?? (protocol.family === 'short' ? shuttleLength : 0);
  const run = speed === null ? null : shuttle ? shuttleMetres(speed, dose.work, shuttle) : { metres: straightMetres(speed, dose.work), turns: 0 };
  const metres = run ? Math.round(run.metres) : null;
  return {
    protocol, reference, dose, speed, restSpeed, percent: plan ? Math.round(plan.work * 100) : null, speedEvidence: plan?.evidence ?? null,
    metres, turns: run?.turns ?? 0, shuttle, workMetres: metres === null ? null : metres * dose.sets * dose.reps,
    workSec: dose.sets * dose.reps * dose.work, totalSec: sessionSeconds(protocol, dose),
    hr: protocol.hr && f.hrMax ? hrZone(f.hrMax, protocol.hr) : null, hrEstimated: f.hrEstimated, rpe: protocol.rpe,
  };
}

export type SegmentKind = 'ready' | 'warmup' | 'work' | 'rest' | 'setRest' | 'cooldown';
export interface Segment { kind: SegmentKind; start: number; sec: number; set: number; rep: number }

/** The whole session as a line of segments. `start` is in seconds. */
export function timeline(p: Prescription, withWarmup = true): Segment[] {
  const { protocol, dose } = p;
  const easy = protocol.family === 'easy';
  const list: Omit<Segment, 'start'>[] = [];
  if (withWarmup) list.push({ kind: 'warmup', sec: easy ? WARMUP.easy : WARMUP.key, set: 0, rep: 0 });
  if (!easy || !withWarmup) list.push({ kind: 'ready', sec: 10, set: 0, rep: 0 });
  for (let set = 1; set <= dose.sets; set++) {
    for (let rep = 1; rep <= dose.reps; rep++) {
      list.push({ kind: 'work', sec: dose.work, set, rep });
      if (rep < dose.reps) list.push({ kind: 'rest', sec: protocol.rest, set, rep });
    }
    if (set < dose.sets) list.push({ kind: 'setRest', sec: protocol.setRest, set, rep: dose.reps });
  }
  list.push({ kind: 'cooldown', sec: easy ? COOLDOWN.easy : COOLDOWN.key, set: 0, rep: 0 });
  let start = 0;
  return list.map((s) => {
    const seg = { ...s, start };
    start += s.sec;
    return seg;
  });
}

export interface SoundEvent { at: number; cue: Cue }
/** 3-2-1 before every change, a different signal for start and stop, one at half of a long interval. */
export function sessionSounds(segments: Segment[]): SoundEvent[] {
  const out: SoundEvent[] = [];
  segments.forEach((s, i) => {
    const at = s.start * 1000;
    if (s.kind === 'work') out.push({ at, cue: 'go' });
    else if (segments[i - 1]?.kind === 'work') out.push({ at, cue: 'double' });
    else if (i) out.push({ at, cue: 'scan' });
    if (s.sec >= 10) for (const n of [3, 2, 1]) out.push({ at: at + (s.sec - n) * 1000, cue: 'count' });
    if (s.kind === 'work' && s.sec >= 120) out.push({ at: at + s.sec * 500, cue: 'approach' });
  });
  const last = segments.at(-1)!;
  out.push({ at: (last.start + last.sec) * 1000, cue: 'finish' });
  return out.sort((a, b) => a.at - b.at);
}
