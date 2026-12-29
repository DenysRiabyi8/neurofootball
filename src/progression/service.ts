import { shiftDay } from '@/aerobic/core/days';
import type { AerobicProfile, Scale5, Symptom } from '@/aerobic/core/types';
import { saveCalendar } from '@/aerobic/service';
import type { NeuroDB } from '@/database/db';
import { emptyCalendar } from '@/strength/calendar';
import { dayKey, uid } from '@/utils/date';
import { agendaOf, applyLog, buildPlan, evening, type Input, replay, tracksAt } from './core/engine';
import { ALGORITHM, type Decision, type Effort, type Pain, type PgChange, type PgDaily, type PgLog, type PgSettings, type PlannedDay, type SetLog, type StrengthResult, type Track } from './core/types';

const own = (db: NeuroDB) => [db.pgSettings, db.pgTracks, db.pgLogs, db.pgDaily, db.pgChanges, db.pgAgenda];
const tables = (db: NeuroDB) => [...own(db), db.aeroProfile, db.aeroPlans, db.aeroLogs, db.strPlans, db.strLogs, db.strProfile, db.aeroTests];

export const defaultSettings = (today: string, calendar: AerobicProfile, bodyMass: number | null, youth: boolean): PgSettings => ({
  id: 'me', start: today, weeks: 12, days: [1, 2, 3, 4, 5, 6, 0], double: false, priority: 'both', bodyMass, youth, hrRest: null, hrMax: calendar.hrMax, hrThreshold: null, updatedAt: 0,
});

export async function loadRaw(db: NeuroDB) {
  const [settings, tracks, logs, changes, daily, calendar, strPlans, aeroPlans, strLogs, aeroLogs, strProfile, aeroTests] = await Promise.all([
    db.pgSettings.get('me'), db.pgTracks.orderBy('createdAt').toArray(), db.pgLogs.orderBy('at').toArray(), db.pgChanges.orderBy('at').toArray(), db.pgDaily.orderBy('id').toArray(),
    db.aeroProfile.get('me'), db.strPlans.toArray(), db.aeroPlans.toArray(), db.strLogs.orderBy('at').toArray(), db.aeroLogs.orderBy('at').toArray(), db.strProfile.get('me'), db.aeroTests.toArray(),
  ]);
  return { settings, tracks, logs, changes, daily, calendar: calendar ?? emptyCalendar(), strPlan: strPlans.find((p) => p.active) ?? null, aeroPlan: aeroPlans.find((p) => p.active) ?? null, strLogs, aeroLogs, strProfile, aeroTests };
}
export type Raw = Awaited<ReturnType<typeof loadRaw>>;
export function toInput(raw: Raw, now: number, young = false): Input {
  const today = dayKey(now);
  const settings = raw.settings ?? defaultSettings(today, raw.calendar, raw.strProfile?.updatedAt ? raw.strProfile.bodyMass : null, raw.strProfile?.youth || young);
  return { settings, tracks: raw.tracks, logs: raw.logs, changes: raw.changes, daily: raw.daily, outside: { calendar: raw.calendar, strPlan: raw.strPlan, aeroPlan: raw.aeroPlan, strLogs: raw.strLogs, aeroLogs: raw.aeroLogs }, now, today };
}

export const saveSettings = (db: NeuroDB, s: PgSettings, now = Date.now()) => db.pgSettings.put({ ...s, updatedAt: now });
/** A new cycle counts its weeks from today. The history of loads stays. */
export const startCycle = (db: NeuroDB, s: PgSettings, now = Date.now()) => db.pgSettings.put({ ...s, start: dayKey(now), updatedAt: now });

/** There is one aerobic plan at a time: two of them would not know about each other's weeks. */
export const addTrack = (db: NeuroDB, track: Track, settings: PgSettings, now = Date.now()) =>
  db.transaction('rw', [db.pgTracks, db.pgSettings], async () => {
    const first = !(await db.pgTracks.count());
    if (track.kind === 'aerobic') await db.pgTracks.filter((t) => t.kind === 'aerobic').delete();
    await db.pgTracks.put(track);
    await db.pgSettings.put({ ...settings, ...(first && { start: dayKey(now) }), updatedAt: now });
  });
/** The earlier goal is kept in the history, so the records before this moment keep their meaning. */
export const updateTrack = (db: NeuroDB, track: Track, now = Date.now()) =>
  db.transaction('rw', [db.pgTracks, db.pgChanges], async () => {
    const was = await db.pgTracks.get(track.id);
    // The wanted result does not take part in the calculations
    const rules = (t: Track) => JSON.stringify(Object.entries(t).filter(([k, v]) => k !== 'target' && v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));
    if (was && rules(was) !== rules(track)) await db.pgChanges.add(change({ type: 'edit', trackId: track.id, was }, now));
    await db.pgTracks.put(track);
  });
/** Logs stay in the history of loads: the training did happen. */
export const deleteTrack = (db: NeuroDB, id: string) =>
  db.transaction('rw', [db.pgTracks, db.pgChanges, db.pgAgenda], async () => {
    await db.pgTracks.delete(id);
    const kinds = new Set((await db.pgTracks.toArray()).map((t) => t.kind));
    // Moved and missed days of a system that is no longer planned must not reach the next plan
    await db.pgChanges.filter((c) => ('trackId' in c && c.trackId === id) || ('kind' in c && !kinds.has(c.kind))).delete();
    const agenda = await db.pgAgenda.get('me');
    if (agenda) await db.pgAgenda.put({ ...agenda, days: agenda.days.filter((d) => kinds.has(d.kind)) });
  });
/** Everything that was planned. Logs, recovery marks and settings stay. */
export const deleteWholePlan = (db: NeuroDB) =>
  db.transaction('rw', [db.pgTracks, db.pgChanges, db.pgAgenda], async () => {
    await Promise.all([db.pgTracks.clear(), db.pgChanges.clear(), db.pgAgenda.clear()]);
  });

type NewChange = PgChange extends infer C ? (C extends PgChange ? Omit<C, 'id' | 'at' | 'day'> : never) : never;
const change = (c: NewChange, now: number) => ({ ...c, id: uid(), at: now, day: dayKey(now) }) as PgChange;
export const addStrengthResult = (db: NeuroDB, trackId: string, result: StrengthResult, now = Date.now()) => db.pgChanges.add(change({ type: 'strengthResult', trackId, result }, now));
export const addAerobicResult = (db: NeuroDB, trackId: string, effort: Effort, now = Date.now()) => db.pgChanges.add(change({ type: 'aerobicResult', trackId, effort }, now));
export const setManual = (db: NeuroDB, trackId: string, x: { load?: number; sets?: number; reps?: number; minutes?: number }, now = Date.now()) => db.pgChanges.add(change({ type: 'manual', trackId, ...x }, now));
export const clearManual = (db: NeuroDB, trackId: string) => db.pgChanges.filter((c) => c.type === 'manual' && c.trackId === trackId).delete();
export const moveSession = (db: NeuroDB, s: Pick<PlannedDay, 'slot' | 'kind'>, to: string, now = Date.now()) =>
  db.transaction('rw', db.pgChanges, async () => {
    await db.pgChanges.filter((c) => c.type === 'move' && c.kind === s.kind && c.from === s.slot).delete();
    await db.pgChanges.add(change({ type: 'move', from: s.slot, to, kind: s.kind }, now));
  });

export const saveDaily = (db: NeuroDB, d: PgDaily) => db.pgDaily.put(d);

export interface Report {
  yesterday: boolean;
  rpe: number;
  minutes: number;
  fatigue: Scale5 | null;
  symptoms: Symptom[];
  strength: { trackId: string; sets: SetLog[]; pain: Pain; velocity?: number }[];
  aerobic: { minutes: number; done: number; pain: Pain; metres?: number; watts?: number; workSpeed?: number; hrAvg?: number } | null;
}
const NONE: Decision = { action: 'keep', reasons: [], what: 'none', from: null, to: null };

/** Writes down the fact, decides about every exercise and pauses all plans when a symptom is dangerous. */
export async function logSession(db: NeuroDB, planned: PlannedDay, r: Report, now = Date.now()) {
  const log = await db.transaction('rw', tables(db), async () => {
    const day = r.yesterday ? shiftDay(dayKey(now), -1) : dayKey(now);
    const at = r.yesterday ? evening(day) : now;
    const x = toInput(await loadRaw(db), now);
    const log: PgLog = {
      id: uid(), kind: planned.kind, at, day, rpe: r.rpe, minutes: r.minutes, fatigue: r.fatigue, symptoms: r.symptoms, algorithm: ALGORITHM,
      strength: r.strength.map((e) => ({ ...e, planned: planned.strength.find((s) => s.trackId === e.trackId)!.dose, decision: NONE })),
      aerobic: r.aerobic && planned.aerobic && { ...r.aerobic, trackId: planned.aerobic.trackId, planned: planned.aerobic.dose, decision: NONE },
    };
    const before = (e: { at: number }) => e.at < at;
    const tracks = tracksAt(x, at);
    const { decisions } = applyLog(replay({ ...x, tracks, logs: x.logs.filter(before), changes: x.changes.filter(before) }), { ...x, tracks }, log);
    log.strength.forEach((e) => { e.decision = decisions[e.trackId] ?? NONE; });
    if (log.aerobic) log.aerobic.decision = decisions[log.aerobic.trackId] ?? NONE;
    await db.pgLogs.add(log);
    await db.pgChanges.delete(missedId(day, planned.kind));
    return log;
  });
  if (r.symptoms.some((s) => s !== 'pain')) await saveCalendar(db, { hold: true }, now);
  return log;
}
export const deleteLog = (db: NeuroDB, id: string) => db.pgLogs.delete(id);

const missedId = (day: string, kind: string) => `missed-${day}-${kind}`;
/** Compares what was promised with what was done, then promises the next two weeks. Repeating it changes nothing. */
export const syncAgenda = (db: NeuroDB, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const today = dayKey(now);
    const [raw, old] = await Promise.all([loadRaw(db), db.pgAgenda.get('me')]);
    if (!raw.settings || !raw.tracks.length) return;
    // Days of a health pause are not missed work
    const missed = raw.calendar.hold ? [] : (old?.days ?? []).filter((d) => d.day < today && raw.tracks.some((t) => t.kind === d.kind) && !raw.logs.some((l) => l.day === d.day && l.kind === d.kind));
    const changes = missed.map((d): PgChange => ({ id: missedId(d.day, d.kind), at: evening(d.day), day: d.day, type: 'missed', kind: d.kind }));
    if (changes.length) await db.pgChanges.bulkPut(changes);
    const x = toInput({ ...raw, changes: [...raw.changes.filter((c) => !changes.some((y) => y.id === c.id)), ...changes].sort((a, b) => a.at - b.at) }, now);
    const days = raw.calendar.hold ? [] : agendaOf(buildPlan(x), today);
    if (JSON.stringify(days) !== JSON.stringify(old?.days)) await db.pgAgenda.put({ id: 'me', days });
  });
