import { shiftDay } from '@/aerobic/core/days';
import { applyLog, buildPlan, evening, type Input, replay } from '@/progression/core/engine';
import { aerobicGain, repsWith, strengthGain } from '@/progression/core/models';
import type { AerobicTrack, PgChange, PgDaily, PgLog, PgSettings, Scale5, StrengthTrack, Track } from '@/progression/core/types';
import { emptyCalendar } from '@/strength/calendar';
import { seeded } from '@/utils/rng';

export const START = '2026-12-28';
export const settings = (p: Partial<PgSettings> = {}): PgSettings => ({ id: 'me', start: START, weeks: 12, days: [1, 2, 3, 4, 5, 6, 0], double: false, priority: 'both', bodyMass: 75, youth: false, hrRest: null, hrMax: null, hrThreshold: null, updatedAt: 1, ...p });
export const lift = (p: Partial<StrengthTrack> = {}): StrengthTrack => ({ id: 'squat', kind: 'strength', createdAt: evening(START) - 8 * 3_600_000, exerciseId: 'backsquat', name: '', region: 'legs', load: 'bar', level: 'some', goal: 'strength', perWeek: 2, step: 2.5, result: { load: 80, reps: 6, rir: 2, sets: 3 }, max: null, ...p });
export const run = (p: Partial<AerobicTrack> = {}): AerobicTrack => ({ id: 'run', kind: 'aerobic', createdAt: evening(START) - 8 * 3_600_000, activity: 'run', level: 'some', goal: 'base', perWeek: 3, efforts: [{ seconds: 1500, metres: 5000 }], mas: null, vo2max: null, weekMinutes: 120, longest: 50, raceMetres: null, ...p });
export const input = (tracks: Track[], p: Partial<Input> = {}): Input => ({ settings: settings(), tracks, logs: [], changes: [], daily: [], outside: { calendar: { ...emptyCalendar(), days: [], teamDays: [] }, strPlan: null, aeroPlan: null, strLogs: [], aeroLogs: [] }, now: evening(START) - 7 * 3_600_000, today: START, ...p });

export interface Athlete {
  /** Growth against the usual one for the level. */
  response?: number;
  /** Random error of the reported reserve, repetitions. */
  noise?: number;
  /** Share of sessions that are skipped. */
  skip?: number;
  /** Capacity lost from week to week, share. Imitates a decline. */
  loss?: (week: number) => number;
  /** Days without any training. */
  away?: (day: number) => boolean;
  daily?: (day: number) => Partial<PgDaily> | null;
  seed?: number;
}
/** Plays the plan day by day with a person whose true capacity is known only to the test. */
export function live(start: Input, days: number, a: Athlete = {}) {
  const rng = seeded(a.seed ?? 7);
  const { response = 1, noise = 0, skip = 0 } = a;
  let x = start;
  const world0 = replay(x);
  const trace: { day: number; id: string; load?: number; reps?: number; sets?: number; minutes?: number; type?: string; action: string; reasons: string[]; true: number; estimate: number }[] = [];
  for (let n = 0; n < days; n++) {
    const today = shiftDay(start.today, n);
    const now = evening(today) - 2 * 3_600_000;
    const d = a.daily?.(n);
    if (d) x = { ...x, daily: [...x.daily, { id: today, sleep: null, energy: null, legs: null, upper: null, hrRest: null, hrv: null, ...d }] };
    x = { ...x, today, now };
    const plan = buildPlan(x);
    for (const s of plan.days.filter((y) => y.day === today)) {
      if (a.away?.(n) || rng() < skip) {
        x = { ...x, changes: [...x.changes, { id: `m${n}${s.kind}`, at: now, day: today, type: 'missed', kind: s.kind } as PgChange] };
        continue;
      }
      const week = n / 7;
      const lost = 1 - (a.loss?.(week) ?? 0);
      const strength = s.strength.map(({ trackId, dose }) => {
        const t = x.tracks.find((y) => y.id === trackId) as StrengthTrack;
        const own = t.load === 'belt' ? x.settings.bodyMass! : 0;
        const max = world0.strength[trackId]!.max.value * (1 + strengthGain(t.level, week) * response) * lost;
        const can = repsWith(max, dose.load + own);
        const reps = Math.min(dose.reps, Math.floor(can));
        const rir = Math.max(0, Math.round(can - reps + (rng() * 2 - 1) * noise));
        return { trackId, planned: dose, sets: Array.from({ length: dose.sets }, () => ({ load: dose.load, reps, rir })), pain: 0 as const, decision: null as never, max };
      });
      const dose = s.aerobic?.dose;
      let rpe = strength.length ? 7 : 5;
      let done = 1;
      let truth = 0;
      if (dose) {
        const t = x.tracks.find((y) => y.id === s.aerobic!.trackId) as AerobicTrack;
        truth = (world0.aerobic[t.id]!.anchor?.value ?? 1) * (1 + aerobicGain(t.level, week) * response) * lost;
        const ask = dose.target ? (dose.target[0] + dose.target[1]) / 2 : 0;
        const planned = plan.world.aerobic[t.id]!.anchor?.value ?? truth;
        const hard = ask && planned / truth;
        rpe = Math.max(1, Math.min(10, Math.round((dose.rpe[0] + dose.rpe[1]) / 2 + (hard ? (hard - 1) * 40 : 0) + (rng() * 2 - 1) * noise)));
        done = hard > 1.06 ? 0.7 : 1;
      }
      const log: PgLog = { id: `${n}${s.kind}`, kind: s.kind, at: now, day: today, rpe, minutes: dose?.minutes ?? 50, fatigue: 3 as Scale5, symptoms: [], strength, aerobic: dose ? { trackId: s.aerobic!.trackId, planned: dose, minutes: Math.round(dose.minutes * done), done, pain: 0, decision: null as never } : null, algorithm: 't' };
      const r = applyLog(plan.world, x, log);
      log.strength.forEach((e) => { e.decision = r.decisions[e.trackId]!; });
      if (log.aerobic) log.aerobic.decision = r.decisions[log.aerobic.trackId]!;
      x = { ...x, logs: [...x.logs, log] };
      for (const e of strength) trace.push({ day: n, id: e.trackId, load: e.planned.load, reps: e.planned.reps, sets: e.planned.sets, type: e.planned.variant, action: r.decisions[e.trackId]!.action, reasons: r.decisions[e.trackId]!.reasons, true: e.max, estimate: r.world.strength[e.trackId]!.max.value });
      if (dose) trace.push({ day: n, id: s.aerobic!.trackId, minutes: dose.minutes, type: dose.type, action: r.decisions[s.aerobic!.trackId]!.action, reasons: r.decisions[s.aerobic!.trackId]!.reasons, true: truth, estimate: r.world.aerobic[s.aerobic!.trackId]!.anchor?.value ?? 0 });
    }
  }
  return { x, trace };
}
