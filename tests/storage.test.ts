import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_PREFS } from '@/config/defaults';
import { type BackupError, exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { finishProgram, saveResult } from '@/services/training';
import { dayKey } from '@/utils/date';
import { challengeFor } from '@/gamification/challenge';
import { result } from './factory';

let db: NeuroDB;
let n = 0;
beforeEach(() => {
  db = new NeuroDB(`test-${n++}`);
});
const code = (text: string) => {
  try {
    parseBackup(text);
    return 'ok';
  } catch (e) {
    return (e as BackupError).code;
  }
};

describe('saving results', () => {
  it('saves the result, the session, the achievement and the tracking speed together', async () => {
    const o = await saveResult(db, result({ id: 'a', trackingSpeed: 1.2 }));
    expect(o).toMatchObject({ saved: true, newBest: false, previousAccuracy: null });
    expect(o.achievements).toContain('first-training');
    expect(await db.results.count()).toBe(1);
    expect((await db.sessions.get('s'))?.resultIds).toEqual(['a']);
    expect((await db.prefs.get('me'))?.trackingSpeed).toBe(1.2);
  });
  it('compares with earlier results on the same level and reports a level up', async () => {
    await saveResult(db, result({ id: 'a', accuracy: 70, finishedAt: 1000 }));
    const o = await saveResult(db, result({ id: 'b', accuracy: 90, xp: 500, finishedAt: 2000 }));
    expect(o).toMatchObject({ previousAccuracy: 70, newBest: true, levelUp: 2 });
    expect(o.achievements).not.toContain('first-training');
  });
  it('saves nothing when the same result is written twice', async () => {
    await saveResult(db, result({ id: 'a' }));
    await expect(saveResult(db, result({ id: 'a' }))).rejects.toThrow();
    expect((await db.sessions.get('s'))?.resultIds).toEqual(['a']);
  });
  it('gives challenge XP once', async () => {
    let t = Date.UTC(2026, 0, 1, 12);
    while (challengeFor(dayKey(t)).kind !== 'program') t += 86_400_000;
    const r = result({ id: 'a', finishedAt: t });
    expect((await saveResult(db, r)).challengeXp).toBe(0);
    expect(await finishProgram(db, r)).toBe(60);
    expect(await finishProgram(db, r)).toBe(0);
  });
});

describe('backup', () => {
  it('restores everything on an empty device', async () => {
    await saveResult(db, result({ id: 'a' }));
    await db.profile.put({ id: 'me', name: 'Test', age: 20, position: 'forward', skill: 'amateur', createdAt: 1 });
    await db.prefs.put({ ...DEFAULT_PREFS, lang: 'en' });
    const file = JSON.stringify(await exportBackup(db));
    const other = new NeuroDB(`other-${n}`);
    expect(await importBackup(other, parseBackup(file))).toBe(1);
    expect((await exportBackup(other)).data).toEqual((await exportBackup(db)).data);
  });
  it('merges without losing or duplicating history', async () => {
    await saveResult(db, result({ id: 'a' }));
    const file = JSON.stringify(await exportBackup(db));
    await saveResult(db, result({ id: 'b' }));
    await importBackup(db, parseBackup(file));
    expect((await db.results.toCollection().primaryKeys()).sort()).toEqual(['a', 'b']);
  });
  it('refuses wrong and damaged files', async () => {
    await saveResult(db, result({ id: 'a' }));
    const good = await exportBackup(db);
    const change = (f: (b: any) => void) => {
      const b = structuredClone(good);
      f(b);
      return JSON.stringify(b);
    };
    expect(code('{')).toBe('not-json');
    expect(code('{"a":1}')).toBe('wrong-file');
    expect(code(change((b) => (b.version = 99)))).toBe('newer-version');
    expect(code(change((b) => delete b.data.results))).toBe('damaged');
    expect(code(change((b) => (b.data.results[0].exerciseId = 'x')))).toBe('damaged');
    expect(code(change((b) => (b.data.prefs = [{ id: 'me', customActions: 5 }])))).toBe('damaged');
    expect(code(JSON.stringify(good))).toBe('ok');
  });
  it('resets statistics but keeps the profile and own programs', async () => {
    await saveResult(db, result({ id: 'a' }));
    await db.profile.put({ id: 'me', name: 'Test', age: null, position: 'none', skill: 'amateur', createdAt: 1 });
    await db.programs.put({ id: 'p', name: 'Mine', builtIn: false, restBetweenSec: 0, items: [], createdAt: 1 });
    await resetStatistics(db);
    expect([await db.results.count(), await db.achievements.count(), await db.programs.count(), await db.profile.count()]).toEqual([0, 0, 1, 1]);
  });
});
