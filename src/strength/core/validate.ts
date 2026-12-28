import { isExerciseId } from './exercises';
import { STRENGTH_TEST_IDS } from './types';

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isDay = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const numOrNull = (x: unknown) => x === null || isNum(x);
const oneOf = (x: unknown, xs: readonly unknown[]) => xs.includes(x);
const PHASES = ['tech', 'base', 'strength', 'heavy', 'power', 'maintain'];
const TEMPLATES = ['A', 'B', 'C', 'F'];
const GOALS = ['strength', 'power', 'maintain'];

/** Rows from a backup file. A file edited by hand must not break the calculations. */
export const validStrProfile = (p: unknown) =>
  isObject(p) && oneOf(p.experience, ['new', 'some', 'trained']) && oneOf(p.goal, GOALS) && oneOf(p.equipment, ['gym', 'dumbbells', 'body']) &&
  Array.isArray(p.days) && p.days.every((d) => isNum(d) && d >= 0 && d <= 6) && oneOf(p.perWeek, [1, 2, 3]) && isNum(p.minutes) && isNum(p.bodyMass) && p.bodyMass > 0 && oneOf(p.step, [1, 2.5, 5]) &&
  oneOf(p.volume, [0, 1, 2]) && isNum(p.cleanSessions) && isObject(p.choice) && Object.values(p.choice).every(isExerciseId) &&
  isObject(p.lifts) && Object.entries(p.lifts).every(([id, s]) => isExerciseId(id) && isObject(s) && numOrNull(s.max) && isNum(s.clean) && isNum(s.missed) && (s.amount === undefined || isNum(s.amount)));
export const validStrTest = (t: unknown) =>
  isObject(t) && oneOf(t.testId, STRENGTH_TEST_IDS) && isNum(t.at) && isDay(t.day) && isNum(t.value) && t.value > 0 && oneOf(t.unit, ['kg', 'cm', 'rsi', 'N', 'mmHg', 'deg', 'sec', 'reps']) && numOrNull(t.relative) && numOrNull(t.left) && numOrNull(t.right) && numOrNull(t.asymmetry);
export const validStrPlan = (p: unknown) =>
  isObject(p) && isDay(p.start) && oneOf(p.weeks, [4, 6, 8, 12]) && oneOf(p.goal, GOALS) && isNum(p.createdAt) && Array.isArray(p.weekNotes) && p.weekNotes.every(Array.isArray) && Array.isArray(p.sessions) &&
  p.sessions.every((s) => isObject(s) && typeof s.id === 'string' && isDay(s.day) && isNum(s.week) && oneOf(s.kind, ['lift', 'test']) && oneOf(s.template, TEMPLATES) && oneOf(s.phase, PHASES) && Array.isArray(s.notes));
export const validStrLog = (l: unknown) =>
  isObject(l) && isNum(l.at) && isDay(l.day) && isNum(l.minutes) && isNum(l.rpe) && isNum(l.load) && isNum(l.tonnage) && oneOf(l.template, TEMPLATES) && oneOf(l.phase, PHASES) && isObject(l.decision) && Array.isArray(l.decision.reasons) &&
  Array.isArray(l.items) && l.items.every((i) => isObject(i) && isExerciseId(i.exerciseId) && isObject(i.decision) && isObject(i.target) && Array.isArray(i.sets) && i.sets.every((s) => isObject(s) && numOrNull(s.load) && isNum(s.reps) && numOrNull(s.rir)));
