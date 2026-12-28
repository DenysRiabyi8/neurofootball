import { ASSESSMENT_BLOCKS, GOALS, REACTIVE_IDS } from './types';

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const inside = (x: unknown, min: number, max: number) => isNum(x) && x >= min && x <= max;
const isDay = (x: unknown) => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const oneOf = (x: unknown, xs: readonly unknown[]) => xs.includes(x);
const orNull = (x: unknown, f: (x: unknown) => boolean) => x === null || f(x);
const orNone = (x: unknown, f: (x: unknown) => boolean) => x === undefined || f(x);
const each = (x: unknown, f: (x: unknown) => boolean) => Array.isArray(x) && x.every(f);
const level = (x: unknown) => oneOf(x, [1, 2, 3, 4, 5]);
const mode = (x: unknown) => oneOf(x, ['screen', 'ball']);
const exercise = (x: unknown) => oneOf(x, REACTIVE_IDS);
const state = (x: unknown) => isObject(x) && level(x.level) && oneOf(x.step, [0, 1, 2]);
const forAll = (x: unknown, f: (x: unknown) => boolean) => isObject(x) && REACTIVE_IDS.every((id) => f(x[id]));
const COLORS = ['green', 'red', 'blue', 'yellow', 'violet', 'orange'];
const DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Every number that reaches a timer has limits, so a file edited by hand cannot make a task unsafe. */
const settings = (x: unknown) =>
  isObject(x) && mode(x.mode) && inside(x.roundSec, 20, 180) && inside(x.rounds, 1, 10) && inside(x.restSec, 0, 180) && orNull(x.directions, (d) => oneOf(d, [2, 4])) && inside(x.tempo, 0.5, 1.6) &&
  orNull(x.change, (n) => inside(n, 0, 0.7)) && orNull(x.fake, (n) => inside(n, 0, 0.7)) && orNull(x.ruleSets, (n) => oneOf(n, [2, 3])) && each(x.actions, isStr) && oneOf(x.foot, ['left', 'right', 'both']);
const item = (x: unknown) => isObject(x) && exercise(x.exercise) && level(x.level) && typeof x.auto === 'boolean' && settings(x.settings);
const METRICS = ['trials', 'correct', 'incorrect', 'missed', 'accuracy', 'go', 'omissions', 'nogo', 'commissions', 'changes', 'changeErrors', 'stops', 'stopErrors', 'switches', 'switchErrors'];
const metrics = (x: unknown) => isObject(x) && METRICS.every((k) => isNum(x[k])) && ['rtMedian', 'rtMean', 'rtSd', 'switchCost', 'interferenceCost'].every((k) => orNull(x[k], isNum));
const self = (x: unknown) =>
  isObject(x) && inside(x.decisions, 0, 4) && inside(x.losses, 0, 99) && inside(x.technique, 1, 5) && orNone(x.wrong, (n) => inside(n, 0, 99)) && orNone(x.cognitive, (n) => inside(n, 0, 10)) && orNone(x.physical, (n) => inside(n, 0, 10));
const counts = (x: unknown) => isObject(x) && ['tasks', 'changes', 'rules', 'fakes', 'cancels'].every((k) => isNum(x[k]));
const round = (x: unknown) => isObject(x) && isNum(x.seed) && isNum(x.ms) && counts(x.counts) && orNull(x.metrics, metrics) && orNone(x.self, self);
const decision = (x: unknown) => isObject(x) && oneOf(x.action, ['progress', 'maintain', 'repeat', 'regress', 'recovery']) && each(x.reasons, isStr) && state(x.from) && state(x.to);
const effort = (x: unknown) => orNull(x, (n) => inside(n, 0, 10));

export const validReactiveProfile = (p: unknown) => {
  if (!isObject(p) || !isObject(p.calibration) || !isObject(p.levels) || !isObject(p.settings)) return false;
  const c = p.calibration;
  return oneOf(c.distance, [1, 2, 3]) && oneOf(c.space, [3, 5, 8]) && inside(c.readMs, 300, 2000) && inside(c.moveMs, 800, 5000) && oneOf(c.pace, [1, 2, 3]) && typeof c.visible === 'boolean' &&
    oneOf(p.season, ['off', 'pre', 'in']) && forAll(p.levels.screen, state) && forAll(p.levels.ball, state) && Object.entries(p.settings).every(([id, s]) => exercise(id) && settings(s)) && isNum(p.updatedAt) &&
    each(p.ownActions, (a) => isObject(a) && isStr(a.id) && isStr(a.name) && oneOf(a.level, [1, 2, 3]) && inside(a.ms, 500, 6000) && typeof a.combo === 'boolean' && isStr(a.note) && orNull(a.signal, (s) => oneOf(s, COLORS)));
};
export const validReactiveSession = (s: unknown) =>
  isObject(s) && isNum(s.at) && isDay(s.day) && mode(s.mode) && isStr(s.source) && isNum(s.ms) && isNum(s.xp) && effort(s.cognitive) && effort(s.physical) &&
  each(s.items, (i) => item(i) && isObject(i) && oneOf(i.step, [0, 1, 2]) && isObject(i.profile) && each(i.rounds, round) && orNull(i.metrics, metrics) && decision(i.decision));
export const validReactiveProgram = (p: unknown) => isObject(p) && isStr(p.name) && isNum(p.createdAt) && inside(p.restBetweenSec, 0, 300) && each(p.items, item);
export const validReactiveTest = (t: unknown) => {
  if (!isObject(t) || !isNum(t.at) || !isDay(t.day) || !isNum(t.version) || !mode(t.part) || !forAll(t.levels, level)) return false;
  const { screen } = t;
  return t.part === 'screen' ? isObject(screen) && ASSESSMENT_BLOCKS.every((id) => metrics(screen[id])) : each(t.ball, (b) => isObject(b) && exercise(b.exercise) && self(b.self));
};
export const validReactiveCycle = (c: unknown) =>
  isObject(c) && isDay(c.start) && oneOf(c.weeks, [4, 6, 8]) && oneOf(c.minutes, [5, 10, 15, 20]) && oneOf(c.perWeek, [2, 3, 4]) && each(c.days, (d) => oneOf(d, DAYS)) && isNum(c.createdAt) && typeof c.active === 'boolean' && each(c.weekNotes, Array.isArray) &&
  each(c.sessions, (s) => isObject(s) && isStr(s.id) && isDay(s.day) && isNum(s.week) && oneOf(s.kind, ['test', 'learn', 'build', 'light']) && mode(s.mode) && oneOf(s.goal, GOALS) && Array.isArray(s.notes));
