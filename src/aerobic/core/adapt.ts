import { FAMILY_TOP, PROTOCOLS, topLevel } from './protocols';
import type { AerobicLog, AerobicProfile, Decision, Family, Goal, Reason, Symptom } from './types';
import { daysBetween } from './days';

export interface Outcome {
  day: string;
  protocolId: AerobicLog['protocolId'] & string;
  level: number;
  light: boolean;
  plannedReps: number;
  doneReps: number;
  rpe: number;
  hrAvg?: number;
  /** Upper limit of the target pulse, when the protocol has one. */
  hrTop?: number;
  fatigue: number;
  wellbeing: number;
  recovery: number;
  symptoms: Symptom[];
}
export interface History {
  /** Earlier runs of the same family, newest first. */
  previous: AerobicLog[];
  lastUp?: string;
  goal: Goal;
}

const SEVERE: Reason[] = ['veryIncomplete', 'rpeVeryHigh', 'wellnessLow'];

/** Signs that the session was too much. The thresholds are our own decisions, see SCIENTIFIC_FOUNDATION.md. */
export function warnings(o: Outcome): Reason[] {
  const out: Reason[] = [];
  const done = o.doneReps / o.plannedReps;
  const [, high] = PROTOCOLS[o.protocolId].rpe;
  const wellness = (o.fatigue + o.wellbeing + o.recovery) / 3;
  if (done < 0.75) out.push('veryIncomplete');
  else if (done < 0.95) out.push('incomplete');
  if (o.rpe >= high + 2) out.push('rpeVeryHigh');
  else if (o.rpe > high) out.push('rpeHigh');
  if (wellness <= 2) out.push('wellnessLow');
  else if (wellness < 3) out.push('wellnessMid');
  if (o.hrAvg && o.hrTop && o.hrAvg > o.hrTop) out.push('hrHigh');
  return out;
}

/** Volume moves one step at a time and only on evidence from sessions, never by the calendar. */
export function decide(o: Outcome, h: History): Decision {
  const p = PROTOCOLS[o.protocolId];
  const from = o.level;
  const make = (action: Decision['action'], reasons: Reason[], to = from): Decision => ({ action, reasons, family: p.family, from, to });

  if (o.symptoms.length) return make('pause', ['symptoms'], Math.max(0, from - 1));
  const flags = warnings(o);
  if (flags.length >= 2 || flags.some((f) => SEVERE.includes(f))) {
    if (h.previous[0]?.decision?.action === 'down') return make('easy', [...flags, 'secondDown'], Math.max(0, from - 1));
    return from === 0 ? make('easy', [...flags, 'floorDose']) : make('down', flags, from - 1);
  }
  if (flags.length) return make('keep', flags);
  if (o.light) return make('keep', ['light']);
  if (h.goal === 'maintain') return make('keep', ['maintain']);

  const tooEasy = o.rpe < p.rpe[0];
  const last = h.previous.find((l) => !l.light);
  const confirmed = last?.level === from && last.decision !== undefined && ['keep', 'up'].includes(last.decision.action) && last.decision.reasons.every((r) => ['firstClean', 'rampLimit', 'topDose'].includes(r));
  if (!tooEasy && !confirmed) return make('keep', ['firstClean']);
  if (from >= Math.min(topLevel(p), FAMILY_TOP[p.family])) return make('keep', ['topDose']);
  if (h.lastUp && daysBetween(h.lastUp, o.day) < 7) return make('keep', ['rampLimit']);
  return make('up', [tooEasy ? 'easyRpe' : 'twoClean'], from + 1);
}

/** What the decision changes in the profile. The plan reads the dose from here. */
export function applyDecision(profile: AerobicProfile, d: Decision, day: string): AerobicProfile {
  const dose: Record<Family, number> = { ...profile.dose, [d.family]: d.to };
  return {
    ...profile, dose,
    lastUp: d.action === 'up' ? { ...profile.lastUp, [d.family]: day } : profile.lastUp,
    swapNext: d.action === 'easy' ? true : profile.swapNext,
    hold: d.action === 'pause' ? true : profile.hold,
  };
}

/** After a break of two weeks or more the dose goes one step back for each two weeks. */
export function doseAfterBreak(level: number, lastDay: string | null, today: string) {
  if (!lastDay) return level;
  return Math.max(0, level - Math.floor(daysBetween(lastDay, today) / 14));
}
