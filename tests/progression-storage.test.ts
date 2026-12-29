import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { shiftDay } from '@/aerobic/core/days';
import { exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { buildPlan, evening, moveDays } from '@/progression/core/engine';
import type { PlannedDay } from '@/progression/core/types';
import { addAerobicResult, addTrack, clearManual, deleteLog, deleteTrack, deleteWholePlan, loadRaw, logSession, moveSession, type Report, saveDaily, setManual, startCycle, syncAgenda, toInput } from '@/progression/service';
import { lift, run, settings, START } from './athlete';

const t0 = evening(START) - 7 * 3_600_000;
const day = 86_400_000;
let db: NeuroDB;
let n = 0;
beforeEach(() => { db = new NeuroDB(`pg-${n++}`); });
const plan = async (now = t0) => {
  const x = toInput(await loadRaw(db), now);
  return { x, ...buildPlan(x) };
};
const done = (s: PlannedDay, p: Partial<Report> = {}): Report => ({
  yesterday: false, rpe: 6, minutes: s.aerobic?.dose.minutes ?? 50, fatigue: null, symptoms: [],
  strength: s.strength.map(({ trackId, dose }) => ({ trackId, pain: 0, sets: Array.from({ length: dose.sets }, () => ({ load: dose.load, reps: dose.reps, rir: dose.rir + 1 })) })),
  aerobic: s.aerobic && { minutes: s.aerobic.dose.minutes, done: 1, pain: 0 }, ...p,
});
const both = async () => {
  await addTrack(db, lift(), settings(), t0);
  await addTrack(db, run(), settings(), t0);
};
const next = async (kind: 'strength' | 'aerobic', now = t0) => (await plan(now)).days.find((d) => d.kind === kind && d.exact)!;

describe('saving', () => {
  it('a record changes the next session, deleting it brings the plan back', async () => {
    await both();
    const before = (await plan()).days;
    const log = await logSession(db, await next('strength'), done(await next('strength')), t0);
    expect(log.strength[0]!.decision.action).toBe('up');
    expect((await plan()).days).not.toEqual(before);
    await deleteLog(db, log.id);
    expect((await plan()).days).toEqual(before);
  });
  it('the saved decision is the one that the replay gives', async () => {
    await both();
    const s = await next('strength');
    const log = await logSession(db, s, done(s), t0);
    const slot = (await plan()).world.strength.squat!.slots[log.strength[0]!.planned.variant]!;
    expect([slot.load, slot.reps]).toContain(log.strength[0]!.decision.to);
  });
  it('there is one aerobic goal, the second one replaces the first', async () => {
    await both();
    await addTrack(db, run({ id: 'swim', activity: 'swim', efforts: [] }), settings(), t0);
    expect((await db.pgTracks.toArray()).filter((t) => t.kind === 'aerobic').map((t) => t.id)).toEqual(['swim']);
  });
  it('a manual number lives until the next record', async () => {
    await both();
    await setManual(db, 'squat', { load: 60, sets: 2, reps: 5 }, t0);
    const s = await next('strength');
    expect(s.strength[0]!.dose).toMatchObject({ load: 60, sets: 2, reps: 5 });
    await clearManual(db, 'squat');
    expect((await next('strength')).strength[0]!.dose.load).not.toBe(60);
  });
  it('a moved session stands on the new day', async () => {
    await both();
    const { x, days, ...rest } = await plan();
    const s = days.find((d) => d.exact)!;
    const to = moveDays(x, { days, ...rest }, s)[0]!;
    await moveSession(db, s, to, t0);
    expect((await plan()).days.some((d) => d.kind === s.kind && d.day === to && d.notes.includes('moved'))).toBe(true);
  });
  it('dangerous symptoms pause all plans, plain pain does not', async () => {
    await both();
    const s = await next('aerobic');
    await logSession(db, s, done(s, { symptoms: ['pain'] }), t0);
    expect((await db.aeroProfile.get('me'))?.hold).toBeFalsy();
    await logSession(db, s, done(s, { symptoms: ['chest'] }), t0 + 1000);
    expect((await db.aeroProfile.get('me'))?.hold).toBe(true);
  });
  it('missed days are written once and only when they were promised', async () => {
    await both();
    await syncAgenda(db, t0);
    await syncAgenda(db, t0 + 4 * day);
    const count = await db.pgChanges.count();
    expect(count).toBeGreaterThan(0);
    await syncAgenda(db, t0 + 4 * day);
    expect(await db.pgChanges.count()).toBe(count);
  });
  it('deleting a goal removes its changes and leaves the load history', async () => {
    await both();
    const s = await next('aerobic');
    await logSession(db, s, done(s), t0);
    await addAerobicResult(db, 'run', { seconds: 1400, metres: 5000 }, t0 + 1000);
    await deleteTrack(db, 'run');
    expect(await db.pgLogs.count()).toBe(1);
    expect(await db.pgChanges.count()).toBe(0);
    expect((await plan()).days.every((d) => d.kind === 'strength')).toBe(true);
  });
  it('a deleted plan leaves nothing behind for the next one', async () => {
    await both();
    const s = await next('strength');
    await logSession(db, s, done(s), t0);
    await moveSession(db, await next('aerobic'), shiftDay(START, 3), t0);
    await syncAgenda(db, t0);
    await deleteTrack(db, 'run');
    expect((await db.pgChanges.toArray()).some((c) => 'kind' in c && c.kind === 'aerobic')).toBe(false);
    expect((await db.pgAgenda.get('me'))!.days.every((d) => d.kind === 'strength')).toBe(true);
    await deleteWholePlan(db);
    expect([await db.pgTracks.count(), await db.pgChanges.count(), await db.pgLogs.count()]).toEqual([0, 0, 1]);
    // A week later: the days without a plan are not missed ones
    await addTrack(db, lift({ id: 'later', createdAt: t0 + 7 * day }), settings(), t0 + 7 * day);
    await syncAgenda(db, t0 + 7 * day);
    expect(await db.pgChanges.count()).toBe(0);
    expect((await plan(t0 + 7 * day)).x.settings.start).toBe(shiftDay(START, 7));
  });
  it('a new cycle keeps what was reached', async () => {
    await both();
    const s = await next('strength');
    await logSession(db, s, done(s), t0);
    const before = (await plan()).world.strength.squat!.max.value;
    await startCycle(db, settings({ weeks: 8 }), t0 + 14 * day);
    const after = await plan(t0 + 14 * day);
    expect(after.x.settings.start).toBe(shiftDay(START, 14));
    expect(after.world.strength.squat!.max.value).toBeCloseTo(before, 6);
  });
});

describe('copy and update', () => {
  it('everything goes through a backup, damaged records are refused', async () => {
    await both();
    const s = await next('strength');
    await logSession(db, s, done(s), t0);
    await saveDaily(db, { id: START, sleep: 3, energy: 4, legs: null, upper: null, hrRest: 55, hrv: null });
    await syncAgenda(db, t0);
    const text = JSON.stringify(await exportBackup(db));
    const other = new NeuroDB(`pg-copy-${n++}`);
    await importBackup(other, parseBackup(text));
    for (const t of ['pgSettings', 'pgTracks', 'pgLogs', 'pgDaily', 'pgChanges'] as const) expect(await other.table(t).toArray(), t).toEqual(await db.table(t).toArray());
    const bad = JSON.parse(text) as { data: { pgTracks: { step: unknown; kind: string }[] } };
    bad.data.pgTracks.find((t) => t.kind === 'strength')!.step = -1;
    expect(() => parseBackup(JSON.stringify(bad))).toThrow();
  });
  it('clearing statistics removes goals and records and keeps settings', async () => {
    await both();
    const s = await next('strength');
    await logSession(db, s, done(s), t0);
    await resetStatistics(db);
    for (const t of ['pgTracks', 'pgLogs', 'pgDaily', 'pgChanges', 'pgAgenda']) expect(await db.table(t).count(), t).toBe(0);
    expect(await db.pgSettings.count()).toBe(1);
  });
  it('simulator data from version 6 survives the update', async () => {
    const old = new Dexie('from-v6');
    old.version(6).stores({ results: 'id, exerciseId, finishedAt, sessionId', strLogs: 'id, at', sfsSessions: 'id, at' });
    await old.table('sfsSessions').put({ id: 'game', at: 7 });
    old.close();
    const now = new NeuroDB('from-v6');
    expect(await now.sfsSessions.count()).toBe(1);
    expect(await now.pgLogs.count()).toBe(0);
    now.close();
  });
});
