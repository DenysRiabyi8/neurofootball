import { paceLabel } from '@/aerobic/core/formulas';
import { useFormat } from '@/aerobic/ui/useAero';
import { roundLoad } from '@/strength/core/formulas';
import { restLabel } from '@/strength/ui/parts';
import { mmss } from '@/utils/date';
import type { Activity, AerobicDose, Decision, StrengthDose, StrengthTrack, Track } from '../core/types';
import { useP } from './useProgression';

/** Metres that the pace of each sport is counted for. */
const PER: Partial<Record<Activity, number>> = { run: 1000, row: 500, swim: 100 };
export const HALF = 21_098;
export const MARATHON = 42_195;
export const paceToSpeed = (activity: Activity, seconds: number) => ((PER[activity] ?? 1000) / 1000 / seconds) * 3600;
export const clock = (sec: number) => (sec >= 3600 ? `${Math.floor(sec / 3600)}:${mmss((sec % 3600) * 1000).padStart(5, '0')}` : mmss(sec * 1000));

/** Every number of the plan in words of the person. */
export function useShow() {
  const p = useP();
  const f = useFormat();
  const kg = (n: number) => f.num(n);
  const unit = (a: Activity) => p.pace[a as keyof typeof p.pace];
  const rate = (a: Activity, v: number) => (a === 'bike' ? `${Math.round(v)} ${p.units.w}` : PER[a] ? `${paceLabel(v * (1000 / PER[a]))} ${unit(a)}` : `${f.speed(v)} ${p.units.kmh}`);
  // Slow to fast: pace labels go down, watts go up
  const range = (a: Activity, [slow, fast]: [number, number]) => {
    if (a === 'bike') return `${Math.round(slow)}–${Math.round(fast)} ${p.units.w}`;
    const k = 1000 / (PER[a] ?? 1000);
    return `${paceLabel(fast * k)}–${paceLabel(slow * k)} ${unit(a) ?? ''}`;
  };
  const load = (t: Pick<StrengthTrack, 'load'>, n: number) => `${t.load === 'belt' ? '+' : ''}${kg(n)} ${p.units.kg}`;
  const work = (w: NonNullable<AerobicDose['work']>) => `${w.reps} × ${w.seconds % 60 === 0 ? `${w.seconds / 60} ${p.units.min}` : mmss(w.seconds * 1000)}`;
  const lift = (t: Pick<StrengthTrack, 'load'>, d: StrengthDose) => `${d.sets} × ${d.reps}, ${load(t, d.load)}`;
  const sets = (d: StrengthDose) => p.setsOf(d.sets, d.reps);
  const run = (d: AerobicDose) => (d.work ? work(d.work) : `${d.minutes} ${p.units.min}`);
  const distance = (m: number) => (m >= 1000 ? `${f.num(m / 1000)} ${p.units.km}` : `${m} ${p.units.m}`);
  /** Two distances are known by their names. */
  const race = (m: number) => (m === HALF ? p.races.half : m === MARATHON ? p.races.marathon : distance(m));
  const changed = (d: Decision, t: Track | undefined) => {
    if (d.from === null || d.to === null || d.what === 'none') return null;
    if (d.what === 'level') return p.changed.level(d.to > d.from);
    if (d.what === 'speed') return p.changed.speed(`${d.to > d.from ? '+' : '−'}${f.num(Math.round(Math.abs(d.to / d.from - 1) * 100))}%`);
    return p.changed[d.what](t?.kind === 'strength' && d.what === 'load' ? kg(d.from) : f.num(d.from), f.num(d.to));
  };
  const warm = (t: StrengthTrack, d: StrengthDose) => ([[0.5, 5], [0.7, 3], [0.85, 2]] as const).map(([k, n]) => [roundLoad(d.load * k, t.step), n] as const).filter(([l], i, all) => l > 0 && l !== all[i - 1]?.[0]).map(([l, n]) => `${kg(l)} × ${n}`).join(', ');
  return { rate, range, load, work, lift, sets, run, distance, race, changed, warm, rest: restLabel, kg };
}
