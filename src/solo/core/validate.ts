import { DIRS, MODES, PARAMS, POSITIONS, PROBLEMS, SCENARIO_IDS, SITUATIONS, SPACES } from './types';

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
const scenario = (x: unknown) => oneOf(x, SCENARIO_IDS);
const param = (x: unknown) => oneOf(x, PARAMS);
const state = (x: unknown) => isObject(x) && level(x.level) && oneOf(x.step, [0, 1, 2]) && each(x.ease, param) && (x.ease as unknown[]).length <= 3;
const forAll = (x: unknown, f: (x: unknown) => boolean) => isObject(x) && SCENARIO_IDS.every((id) => f(x[id]));

/** Every number that reaches a timer has limits, so a file edited by hand cannot make a simulation unsafe. */
const settings = (x: unknown) =>
  isObject(x) && inside(x.roundSec, 20, 180) && inside(x.rounds, 1, 10) && inside(x.restSec, 0, 180) && oneOf(x.position, POSITIONS) && orNull(x.situations, (s) => each(s, (y) => oneOf(y, SITUATIONS))) &&
  inside(x.pressureRate, 0, 2) && orNull(x.pressureMax, (n) => oneOf(n, [1, 2, 3])) && inside(x.windowRate, 0, 2) && inside(x.windowLength, 0.6, 2) && orNull(x.dirs, (n) => oneOf(n, [2, 4])) && inside(x.transitionRate, 0, 2) &&
  oneOf(x.emphasis, ['mixed', 'keep', 'progress', 'escape']) && orNull(x.technique, isStr) && inside(x.tempo, 0.7, 1.25) && orNull(x.unpredictability, (n) => inside(n, 0, 1));
const item = (x: unknown) => isObject(x) && scenario(x.scenario) && level(x.level) && typeof x.auto === 'boolean' && settings(x.settings);
const scale = (x: unknown) => oneOf(x, [1, 2, 3, 4, 5]);
const count = (x: unknown) => inside(x, 0, 99);
const self = (x: unknown) =>
  isObject(x) && orNull(x.decisions, (n) => oneOf(n, [0, 1, 2, 3, 4])) && ['control', 'cognitive', 'physical'].every((k) => orNull(x[k], scale)) && orNull(x.problem, (p) => oneOf(p, PROBLEMS)) &&
  ['technique', 'adaptability', 'confidence', 'realism'].every((k) => orNone(x[k], scale)) && ['losses', 'wrong', 'missed'].every((k) => orNone(x[k], count));
const shown = (x: unknown) => isObject(x) && ['situations', 'pressure', 'windows', 'tempo', 'phases', 'goals'].every((k) => isNum(x[k]));
const round = (x: unknown) => isObject(x) && isNum(x.seed) && isNum(x.ms) && shown(x.shown) && orNone(x.self, self);
const decision = (x: unknown) => isObject(x) && oneOf(x.action, ['progress', 'maintain', 'repeat', 'regress', 'reduce']) && each(x.reasons, isStr) && each(x.params, param) && state(x.from) && state(x.to);

export const validSoloProfile = (p: unknown) => {
  if (!isObject(p) || !isObject(p.space) || !isObject(p.rules) || !isObject(p.settings)) return false;
  const s = p.space;
  return oneOf(s.space, SPACES) && inside(s.metres, 1, 20) && oneOf(s.distance, [1, 2, 3]) && each(s.dirs, (d) => oneOf(d, DIRS)) && new Set(s.dirs as unknown[]).size >= 2 && inside(s.readMs, 300, 2500) && inside(s.moveMs, 800, 6000) && typeof s.visible === 'boolean' &&
    oneOf(p.position, POSITIONS) && oneOf(p.experience, ['new', 'some', 'regular']) && oneOf(p.season, ['off', 'pre', 'in']) && forAll(p.levels, state) && Object.entries(p.settings).every(([id, x]) => scenario(id) && settings(x)) &&
    typeof p.rules.auto === 'boolean' && typeof p.rules.inside === 'boolean' && oneOf(p.rules.good, [1, 2, 3]) && typeof p.cues === 'boolean' && isNum(p.updatedAt);
};
export const validSoloSession = (s: unknown) =>
  isObject(s) && isNum(s.at) && isDay(s.day) && isNum(s.version) && oneOf(s.mode, MODES) && oneOf(s.space, SPACES) && isNum(s.ms) && isNum(s.xp) &&
  each(s.items, (i) => item(i) && isObject(i) && state(i.state) && each(i.rounds, round) && decision(i.decision));
export const validSoloProgram = (p: unknown) => isObject(p) && isStr(p.name) && isNum(p.createdAt) && inside(p.betweenSec, 0, 300) && each(p.items, item);
export const validSoloTest = (t: unknown) =>
  isObject(t) && isNum(t.at) && isDay(t.day) && isNum(t.version) && oneOf(t.space, SPACES) && isNum(t.moveMs) && oneOf(t.position, POSITIONS) && forAll(t.levels, level) && each(t.blocks, (b) => isObject(b) && scenario(b.scenario) && round(b.round));
export const validSoloCycle = (c: unknown) =>
  isObject(c) && isDay(c.start) && oneOf(c.weeks, [4, 6, 8]) && oneOf(c.perWeek, [2, 3, 4]) && oneOf(c.minutes, [5, 10, 15, 20, 30]) && each(c.days, (d) => oneOf(d, [0, 1, 2, 3, 4, 5, 6])) && isNum(c.createdAt) && typeof c.active === 'boolean' &&
  each(c.sessions, (s) => isObject(s) && isStr(s.id) && isDay(s.day) && isNum(s.week) && oneOf(s.kind, ['test', 'learn', 'build', 'light']) && each(s.scenarios, scenario) && Array.isArray(s.notes));
