import { PROTOCOLS } from './protocols';
import { TEST_IDS } from './types';

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isDay = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const numOrNull = (x: unknown) => x === null || isNum(x);
const isProtocol = (x: unknown) => typeof x === 'string' && Object.hasOwn(PROTOCOLS, x);
const isTest = (x: unknown) => (TEST_IDS as readonly unknown[]).includes(x);
const weekdays = (x: unknown) => Array.isArray(x) && x.every((d) => isNum(d) && d >= 0 && d <= 6);

/** Rows from a backup file. A file edited by hand must not break the calculations. */
export const validProfile = (p: unknown) =>
  isObject(p) && ['new', 'some', 'trained'].includes(String(p.experience)) && ['build', 'maintain'].includes(String(p.goal)) && weekdays(p.days) && weekdays(p.teamDays) &&
  isNum(p.minutes) && isNum(p.shuttle) && numOrNull(p.hrMax) && numOrNull(p.matchWeekday) && isObject(p.matches) && isObject(p.lastUp) &&
  isObject(p.dose) && isNum(p.dose.long) && isNum(p.dose.short) && isNum(p.dose.easy);
export const validTest = (t: unknown) =>
  isObject(t) && isTest(t.testId) && isNum(t.at) && isDay(t.day) && isNum(t.value) && t.value > 0 && numOrNull(t.mas) && numOrNull(t.vift) && numOrNull(t.hrMax);
export const validPlan = (p: unknown) =>
  isObject(p) && isDay(p.start) && [4, 6, 8, 12].includes(Number(p.weeks)) && isNum(p.createdAt) && Array.isArray(p.weekNotes) && p.weekNotes.every(Array.isArray) && Array.isArray(p.sessions) &&
  p.sessions.every((s) => isObject(s) && typeof s.id === 'string' && isDay(s.day) && isNum(s.week) && Array.isArray(s.notes) && (s.kind === 'test' ? isTest(s.testId) : isProtocol(s.protocolId)));
export const validLog = (l: unknown) =>
  isObject(l) && ['run', 'team', 'match'].includes(String(l.kind)) && isNum(l.at) && isDay(l.day) && isNum(l.minutes) && isNum(l.rpe) && isNum(l.load) &&
  (l.kind !== 'run' || isProtocol(l.protocolId)) && (l.decision === undefined || (isObject(l.decision) && Array.isArray(l.decision.reasons)));
