import Dexie, { type EntityTable } from 'dexie';
import type { AerobicLog, AerobicPlan, AerobicProfile, AerobicTest } from '@/aerobic/core/types';
import type { Achievement, DailyChallenge, ExerciseResult, TrainingProgram, TrainingSession, UserPreferences, UserProfile } from '@/types';

/** Increase together with a new `this.version(n).stores().upgrade()` block below. */
export const DB_VERSION = 2;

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
  }
}

export const db = new NeuroDB();
