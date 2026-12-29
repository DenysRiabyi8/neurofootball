import { validLog, validPlan, validProfile, validTest } from '@/aerobic/core/validate';
import { DEFAULT_PREFS } from '@/config/defaults';
import { validLog as validIvLog, validPlan as validIvPlan } from '@/intervals/core';
import { validPgChange, validPgDaily, validPgLog, validPgSettings, validPgTrack } from '@/progression/core/validate';
import { startLevels } from '@/reactive/core/defaults';
import { validReactiveCycle, validReactiveProfile, validReactiveProgram, validReactiveSession, validReactiveTest } from '@/reactive/core/validate';
import { startLevels as soloLevels } from '@/solo/core/defaults';
import { validSoloCycle, validSoloProfile, validSoloProgram, validSoloSession, validSoloTest } from '@/solo/core/validate';
import { validStrLog, validStrPlan, validStrProfile, validStrTest } from '@/strength/core/validate';
import { EXERCISE_IDS, type ExerciseResult, type TrainingProgram } from '@/types';
import { DB_VERSION, type NeuroDB } from './db';

export interface Backup {
  app: 'neurofootball';
  version: number;
  exportedAt: string;
  data: Record<TableName, unknown[]>;
}
const TABLES = ['profile', 'prefs', 'results', 'sessions', 'programs', 'achievements', 'challenges', 'aeroProfile', 'aeroTests', 'aeroPlans', 'aeroLogs', 'strProfile', 'strTests', 'strPlans', 'strLogs', 'ivPlans', 'ivLogs', 'rfiProfile', 'rfiSessions', 'rfiPrograms', 'rfiTests', 'rfiCycles', 'sfsProfile', 'sfsSessions', 'sfsPrograms', 'sfsTests', 'sfsCycles', 'pgSettings', 'pgTracks', 'pgLogs', 'pgDaily', 'pgChanges'] as const;
type TableName = (typeof TABLES)[number];
const KEY: Record<TableName, string> = {
  profile: 'id', prefs: 'id', results: 'id', sessions: 'id', programs: 'id', achievements: 'id', challenges: 'date',
  aeroProfile: 'id', aeroTests: 'id', aeroPlans: 'id', aeroLogs: 'id', strProfile: 'id', strTests: 'id', strPlans: 'id', strLogs: 'id', ivPlans: 'id', ivLogs: 'id',
  rfiProfile: 'id', rfiSessions: 'id', rfiPrograms: 'id', rfiTests: 'id', rfiCycles: 'id',
  sfsProfile: 'id', sfsSessions: 'id', sfsPrograms: 'id', sfsTests: 'id', sfsCycles: 'id',
  pgSettings: 'id', pgTracks: 'id', pgLogs: 'id', pgDaily: 'id', pgChanges: 'id',
};

/** Step n turns a version n file into version n + 1. */
const MIGRATIONS: Record<number, (data: Backup['data']) => Backup['data']> = {
  1: (data) => ({ ...data, aeroProfile: [], aeroTests: [], aeroPlans: [], aeroLogs: [] }),
  2: (data) => ({ ...data, strProfile: [], strTests: [], strPlans: [], strLogs: [] }),
  3: (data) => ({ ...data, ivPlans: [], ivLogs: [] }),
  4: (data) => ({ ...data, rfiProfile: [], rfiSessions: [], rfiPrograms: [], rfiTests: [], rfiCycles: [] }),
  5: (data) => ({ ...data, sfsProfile: [], sfsSessions: [], sfsPrograms: [], sfsTests: [], sfsCycles: [] }),
  6: (data) => ({ ...data, pgSettings: [], pgTracks: [], pgLogs: [], pgDaily: [], pgChanges: [] }),
};

export async function exportBackup(db: NeuroDB): Promise<Backup> {
  const rows = await db.transaction('r', db.tables, () => Promise.all(TABLES.map((t) => db.table(t).toArray())));
  return {
    app: 'neurofootball',
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: Object.fromEntries(TABLES.map((t, i) => [t, rows[i]!])) as Backup['data'],
  };
}

export type ImportError = 'not-json' | 'wrong-file' | 'newer-version' | 'damaged';
export class BackupError extends Error {
  constructor(readonly code: ImportError) {
    super(code);
  }
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const knownExercise = (x: unknown) => (EXERCISE_IDS as readonly unknown[]).includes(x);
const isLevel = (x: unknown) => isNum(x) && [1, 2, 3, 4, 5].includes(x);
const isSettings = (x: unknown) =>
  isObject(x) && isLevel(x.level) && isNum(x.amount) && isNum(x.rounds) && isNum(x.restSec) && isNum(x.speed) && x.speed > 0;

const validResult = (r: Partial<ExerciseResult>) =>
  knownExercise(r.exerciseId) && isLevel(r.level) && isNum(r.finishedAt) && isNum(r.xp) && isNum(r.durationMs) &&
  Array.isArray(r.roundAccuracies) && r.roundAccuracies.every(isNum) && (r.accuracy === null || isNum(r.accuracy)) && isSettings(r.settings);
const validProgram = (p: Partial<TrainingProgram>) =>
  typeof p.name === 'string' && isNum(p.restBetweenSec) && Array.isArray(p.items) &&
  p.items.every((i) => isObject(i) && knownExercise(i.exerciseId) && isSettings(i.settings));
const validPrefs = (p: Record<string, unknown>) =>
  (p.colorActions === undefined || isObject(p.colorActions)) &&
  (p.enabledActions === undefined || (Array.isArray(p.enabledActions) && p.enabledActions.every((a) => typeof a === 'string'))) &&
  (p.customActions === undefined || (Array.isArray(p.customActions) && p.customActions.every((a) => isObject(a) && typeof a.id === 'string' && typeof a.label === 'string')));

export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('not-json');
  }
  if (!isObject(raw) || raw.app !== 'neurofootball' || !isNum(raw.version) || !isObject(raw.data)) throw new BackupError('wrong-file');
  if (raw.version > DB_VERSION) throw new BackupError('newer-version');
  let data = raw.data as Backup['data'];
  for (let v = raw.version; v < DB_VERSION; v++) data = MIGRATIONS[v]?.(data) ?? data;
  for (const t of TABLES) {
    const rows = data[t];
    if (!Array.isArray(rows) || !rows.every((r) => isObject(r) && typeof r[KEY[t]] === 'string')) throw new BackupError('damaged');
  }
  if (!data.results.every((r) => validResult(r as ExerciseResult)) || !data.programs.every((p) => validProgram(p as TrainingProgram)) || !data.prefs.every((p) => validPrefs(p as Record<string, unknown>)) ||
    !data.aeroProfile.every(validProfile) || !data.aeroTests.every(validTest) || !data.aeroPlans.every(validPlan) || !data.aeroLogs.every(validLog) ||
    !data.strProfile.every(validStrProfile) || !data.strTests.every(validStrTest) || !data.strPlans.every(validStrPlan) || !data.strLogs.every(validStrLog) ||
    !data.ivPlans.every(validIvPlan) || !data.ivLogs.every(validIvLog) ||
    !data.rfiProfile.every(validReactiveProfile) || !data.rfiSessions.every(validReactiveSession) || !data.rfiPrograms.every(validReactiveProgram) || !data.rfiTests.every(validReactiveTest) || !data.rfiCycles.every(validReactiveCycle) ||
    !data.sfsProfile.every(validSoloProfile) || !data.sfsSessions.every(validSoloSession) || !data.sfsPrograms.every(validSoloProgram) || !data.sfsTests.every(validSoloTest) || !data.sfsCycles.every(validSoloCycle) ||
    !data.pgSettings.every(validPgSettings) || !data.pgTracks.every(validPgTrack) || !data.pgLogs.every(validPgLog) || !data.pgDaily.every(validPgDaily) || !data.pgChanges.every(validPgChange)) {
    throw new BackupError('damaged');
  }
  return { ...(raw as unknown as Backup), data };
}

/** Merges by id: training history already on the device is never lost. */
export async function importBackup(db: NeuroDB, backup: Backup) {
  await db.transaction('rw', db.tables, async () => {
    for (const t of TABLES) {
      const rows = t === 'prefs' ? backup.data[t].map((p) => ({ ...DEFAULT_PREFS, ...(p as object) })) : backup.data[t];
      if (rows.length) await db.table(t).bulkPut(rows);
    }
  });
  return backup.data.results.length;
}

/** Clears training history, running, strength, reactive, simulator and progression tests and plans included. Profile, settings, own programs and intervals stay. */
export const resetStatistics = (db: NeuroDB) =>
  db.transaction('rw', [db.results, db.sessions, db.achievements, db.challenges, db.prefs, db.aeroTests, db.aeroPlans, db.aeroLogs, db.strProfile, db.strTests, db.strPlans, db.strLogs, db.strDraft, db.ivLogs, db.rfiProfile, db.rfiSessions, db.rfiTests, db.rfiCycles, db.sfsProfile, db.sfsSessions, db.sfsTests, db.sfsCycles, db.pgTracks, db.pgLogs, db.pgDaily, db.pgChanges, db.pgAgenda], async () => {
    await Promise.all([db.results, db.sessions, db.achievements, db.challenges, db.aeroTests, db.aeroPlans, db.aeroLogs, db.strTests, db.strPlans, db.strLogs, db.strDraft, db.ivLogs, db.rfiSessions, db.rfiTests, db.rfiCycles, db.sfsSessions, db.sfsTests, db.sfsCycles, db.pgTracks, db.pgLogs, db.pgDaily, db.pgChanges, db.pgAgenda].map((t) => t.clear()));
    // Working weights come from the deleted sessions
    await db.strProfile.toCollection().modify({ lifts: {}, volume: 1, cleanSessions: 0, easyNext: false });
    await db.rfiProfile.toCollection().modify({ levels: startLevels() });
    await db.sfsProfile.toCollection().modify({ levels: soloLevels() });
    await db.prefs.update('me', { trackingSpeed: 1 });
  });
