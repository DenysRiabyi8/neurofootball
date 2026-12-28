import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { clock, type IntervalPlan, OPEN_SEC, parseTime, signals, steps, timed, validPlan } from '@/intervals/core';
import { newPlan, part, SAMPLES } from '@/intervals/plans';
import { nudge } from '@/intervals/TimeField';

const plan = (p: Partial<IntervalPlan>): IntervalPlan => ({ ...newPlan(), ...p });

describe('time', () => {
  it('reads seconds and minutes, refuses the rest', () => {
    expect(['45', ' 90 ', '1:30', '0:05'].map(parseTime)).toEqual([45, 90, 90, 5]);
    expect(['', 'x', '1:75', '-5', '1.5', '99999'].map(parseTime).every(Number.isNaN)).toBe(true);
  });
  it('prints hours only when needed', () => expect([5, 90, 3599, 3661].map(clock)).toEqual(['0:05', '1:30', '59:59', '1:01:01']));
  it('buttons land on round numbers', () => expect([nudge(47, 5, 1), nudge(47, 5, -1), nudge(45, 5, 1), nudge(45, 5, -1)]).toEqual([50, 45, 50, 40]));
});

describe('sequence', () => {
  it('has no rest after the last repeat', () => {
    const list = steps(plan({ work: 30, rest: 15, reps: 10, ready: 10 }));
    expect(list).toHaveLength(20);
    expect(list.at(-1)).toMatchObject({ kind: 'work', rep: 10 });
    expect(timed(list)).toBe(10 + 300 + 135);
  });
  it('puts the long rest only between sets and counts repeats through', () => {
    const list = steps(plan({ work: 20, rest: 10, reps: 2, sets: 3, setRest: 60, ready: 0 }));
    expect(list.map((s) => s.kind).join()).toBe('work,rest,work,setRest,work,rest,work,setRest,work,rest,work');
    expect(list.at(-1)).toMatchObject({ set: 3, rep: 6 });
  });
  it('skips a zero rest', () => expect(steps(plan({ rest: 0, reps: 3, ready: 0 })).every((s) => s.kind === 'work')).toBe(true));
  it('every step starts where the last one ended', () => {
    for (const p of SAMPLES) steps(p).reduce((end, s) => { expect(s.start).toBe(end); return end + s.sec; }, 0);
  });
  it('leaves open parts out of the total', () => {
    const list = steps(plan({ mode: 'mixed', parts: [part('open'), part('rest', 60)], sets: 2, setRest: 0, ready: 5 }));
    expect(list[1]!.sec).toBe(OPEN_SEC);
    expect(timed(list)).toBe(125);
  });
  it('signals are in order, three beeps before a change, none inside an open part', () => {
    const list = steps(plan({ mode: 'mixed', parts: [part('open'), part('rest', 60), part('work', 2)], ready: 5 }));
    const s = signals(list);
    expect(s.map((x) => x.at)).toEqual(s.map((x) => x.at).sort((a, b) => a - b));
    expect(s.filter((x) => x.at > 5000 && x.at < (5 + OPEN_SEC) * 1000)).toEqual([]);
    expect(s.slice(0, 4).map((x) => x.cue).join()).toBe('count,count,count,go');
    expect(s.at(-1)!.cue).toBe('finish');
  });
});

describe('storage', () => {
  const log = { id: 'l', at: 1, day: '2026-12-28', name: '30/15', seconds: 445, done: 10, total: 10 };
  it('survives export and import, an old file still opens', async () => {
    const db = new NeuroDB('iv');
    await db.ivPlans.put(plan({ id: 'p' }));
    await db.ivLogs.put(log);
    const file = JSON.stringify(await exportBackup(db));
    const other = new NeuroDB('iv-2');
    await importBackup(other, parseBackup(file));
    expect(await other.ivPlans.toArray()).toEqual(await db.ivPlans.toArray());
    expect(await other.ivLogs.toArray()).toEqual([log]);
    const v3 = JSON.parse(file);
    v3.version = 3;
    delete v3.data.ivPlans;
    delete v3.data.ivLogs;
    expect(parseBackup(JSON.stringify(v3)).data.ivPlans).toEqual([]);
    await resetStatistics(db);
    expect([await db.ivPlans.count(), await db.ivLogs.count()]).toEqual([1, 0]);
  });
  it('refuses broken plans', () => {
    expect(SAMPLES.every(validPlan)).toBe(true);
    for (const bad of [{ work: 0 }, { reps: 1e9 }, { parts: [] }, { sets: 1.5 }, { mode: 'x' }, { parts: [{ id: 'a', kind: 'work', sec: -1, label: '' }] }]) expect(validPlan({ ...newPlan(), ...bad })).toBe(false);
  });
});
