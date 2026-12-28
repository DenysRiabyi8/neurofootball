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
