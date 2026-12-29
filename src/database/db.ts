import Dexie, { type EntityTable } from 'dexie';
import type { AerobicLog, AerobicPlan, AerobicProfile, AerobicTest } from '@/aerobic/core/types';
import type { IntervalLog, IntervalPlan } from '@/intervals/core';
import type { PgAgenda, PgChange, PgDaily, PgLog, PgSettings, Track } from '@/progression/core/types';
import type { ReactiveAssessmentResult, ReactiveCycle, ReactiveProfile, ReactiveTrainingProgram, ReactiveTrainingSession } from '@/reactive/core/types';
import type { SimulationSession, SoloCycle, SoloFootballAssessmentResult, SoloFootballProgram, SoloProfile } from '@/solo/core/types';
import type { StrengthDraft, StrengthLog, StrengthPlan, StrengthProfile, StrengthTest } from '@/strength/core/types';
import type { Achievement, DailyChallenge, ExerciseResult, TrainingProgram, TrainingSession, UserPreferences, UserProfile } from '@/types';

/** Increase together with a new `this.version(n).stores().upgrade()` block below. */
export const DB_VERSION = 7;

export class NeuroDB extends Dexie {
  profile!: EntityTable<UserProfile, 'id'>;
  prefs!: EntityTable<UserPreferences, 'id'>;
  results!: EntityTable<ExerciseResult, 'id'>;
  sessions!: EntityTable<TrainingSession, 'id'>;
  programs!: EntityTable<TrainingProgram, 'id'>;
  achievements!: EntityTable<Achievement, 'id'>;
  challenges!: EntityTable<DailyChallenge, 'date'>;
  aeroProfile!: EntityTable<AerobicProfile, 'id'>;
  aeroTests!: EntityTable<AerobicTest, 'id'>;
  aeroPlans!: EntityTable<AerobicPlan, 'id'>;
  aeroLogs!: EntityTable<AerobicLog, 'id'>;
  strProfile!: EntityTable<StrengthProfile, 'id'>;
  strTests!: EntityTable<StrengthTest, 'id'>;
  strPlans!: EntityTable<StrengthPlan, 'id'>;
  strLogs!: EntityTable<StrengthLog, 'id'>;
  strDraft!: EntityTable<StrengthDraft, 'id'>;
  ivPlans!: EntityTable<IntervalPlan, 'id'>;
  ivLogs!: EntityTable<IntervalLog, 'id'>;
  rfiProfile!: EntityTable<ReactiveProfile, 'id'>;
  rfiSessions!: EntityTable<ReactiveTrainingSession, 'id'>;
  rfiPrograms!: EntityTable<ReactiveTrainingProgram, 'id'>;
  rfiTests!: EntityTable<ReactiveAssessmentResult, 'id'>;
  rfiCycles!: EntityTable<ReactiveCycle, 'id'>;
  sfsProfile!: EntityTable<SoloProfile, 'id'>;
  sfsSessions!: EntityTable<SimulationSession, 'id'>;
  sfsPrograms!: EntityTable<SoloFootballProgram, 'id'>;
  sfsTests!: EntityTable<SoloFootballAssessmentResult, 'id'>;
  sfsCycles!: EntityTable<SoloCycle, 'id'>;
  pgSettings!: EntityTable<PgSettings, 'id'>;
  pgTracks!: EntityTable<Track, 'id'>;
  pgLogs!: EntityTable<PgLog, 'id'>;
  pgDaily!: EntityTable<PgDaily, 'id'>;
  pgChanges!: EntityTable<PgChange, 'id'>;
  pgAgenda!: EntityTable<PgAgenda, 'id'>;

  constructor(name = 'neurofootball') {
    super(name);
    // Published versions never change. Dexie upgrades a user's data step by step.
    this.version(1).stores({
      profile: 'id',
      prefs: 'id',
      results: 'id, exerciseId, finishedAt, sessionId',
      sessions: 'id, finishedAt',
      programs: 'id, createdAt',
      achievements: 'id',
      challenges: 'date',
    });
    // Aerobic Performance adds its own tables and leaves the old ones alone
    this.version(2).stores({ aeroProfile: 'id', aeroTests: 'id, at', aeroPlans: 'id, createdAt', aeroLogs: 'id, at' });
    // Strength & Power. `strDraft` keeps an unfinished session if the app is closed
    this.version(3).stores({ strProfile: 'id', strTests: 'id, at', strPlans: 'id, createdAt', strLogs: 'id, at', strDraft: 'id' });
    // Own intervals and the history of their timer
    this.version(4).stores({ ivPlans: 'id, createdAt', ivLogs: 'id, at' });
    // Reactive Football Intelligence
    this.version(5).stores({ rfiProfile: 'id', rfiSessions: 'id, at', rfiPrograms: 'id, createdAt', rfiTests: 'id, at', rfiCycles: 'id, createdAt' });
    // Solo Football Simulator
    this.version(6).stores({ sfsProfile: 'id', sfsSessions: 'id, at', sfsPrograms: 'id, createdAt', sfsTests: 'id, at', sfsCycles: 'id, createdAt' });
    // Load progression. `pgAgenda` holds the promised days and is rebuilt from the plan
    this.version(7).stores({ pgSettings: 'id', pgTracks: 'id, createdAt', pgLogs: 'id, at', pgDaily: 'id', pgChanges: 'id, at', pgAgenda: 'id' });
  }
}

export const db = new NeuroDB();
