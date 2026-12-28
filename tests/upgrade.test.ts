import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { expect, it } from 'vitest';
import { NeuroDB } from '@/database/db';

it('history from version 1 of the database survives the update', async () => {
  const old = new Dexie('neurofootball');
  old.version(1).stores({ profile: 'id', prefs: 'id', results: 'id, exerciseId, finishedAt, sessionId', sessions: 'id, finishedAt', programs: 'id, createdAt', achievements: 'id', challenges: 'date' });
  await old.table('profile').put({ id: 'me', name: 'Test' });
  await old.table('results').bulkPut([{ id: 'a', exerciseId: 'x', finishedAt: 1 }, { id: 'b', exerciseId: 'y', finishedAt: 2 }]);
  old.close();

  const db = new NeuroDB();
  expect((await db.results.toArray()).map((r) => r.id)).toEqual(['a', 'b']);
  expect((await db.profile.get('me'))?.name).toBe('Test');
  expect(await db.aeroLogs.count()).toBe(0);
  db.close();
});

it('running data from version 2 survives the strength update', async () => {
  const old = new Dexie('from-v2');
  old.version(1).stores({ profile: 'id', prefs: 'id', results: 'id, exerciseId, finishedAt, sessionId', sessions: 'id, finishedAt', programs: 'id, createdAt', achievements: 'id', challenges: 'date' });
  old.version(2).stores({ aeroProfile: 'id', aeroTests: 'id, at', aeroPlans: 'id, createdAt', aeroLogs: 'id, at' });
  await old.table('aeroLogs').put({ id: 'run', at: 5, day: '2026-12-01' });
  await old.table('results').put({ id: 'a', exerciseId: 'x', finishedAt: 1 });
  old.close();
  const db = new NeuroDB('from-v2');
  expect((await db.aeroLogs.get('run'))?.at).toBe(5);
  expect(await db.results.count()).toBe(1);
  expect(await db.strLogs.count()).toBe(0);
  db.close();
});

it('strength data from version 3 survives the interval update', async () => {
  const old = new Dexie('from-v3');
  old.version(3).stores({ results: 'id, exerciseId, finishedAt, sessionId', strLogs: 'id, at', strDraft: 'id' });
  await old.table('strLogs').put({ id: 'gym', at: 7, day: '2026-12-02' });
  old.close();
  const db = new NeuroDB('from-v3');
  expect((await db.strLogs.get('gym'))?.at).toBe(7);
  expect(await db.ivPlans.count()).toBe(0);
  db.close();
});
