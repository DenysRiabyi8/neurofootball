import { daysBetween, parseDay, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { isMatch } from '@/aerobic/core/plan';
import { aerobicDose, type AerobicState, afterAerobic, closeWeek, editAerobic, inRacePhase, isHard, newAerobicResult, raceNow, startAerobic, weekTypes } from './aerobic';
import { aerobicAnchor, aerobicGain, anchorForRace, gainRange, maxFrom, strengthGain } from './models';
import { aerobicEvent, type Factors, fatigueFlags, isTired, learn, type LoadEvent, needsDeload, NO_FACTORS, outsideEvents, type Ready, readiness, type Signal, strengthEvent } from './recovery';
import { balance, type Item, nextFree, placeWeek, type Slot, weekOf } from './schedule';
import { afterStrength, barMax, editStrength, fitTime, keptAfter, newStrengthResult, performed, shareOf, startStrength, strengthDose, type StrengthState } from './strength';
import type { AerobicDose, AerobicTrack, Decision, Flag, Level, Outside, PgChange, PgDaily, PgLog, PgSettings, PlannedDay, SessionNote, StrengthDose, StrengthTrack, System, Track } from './types';

export interface Input {
  settings: PgSettings;
  tracks: Track[];
  /** Oldest first, both lists. */
  logs: PgLog[];
  changes: PgChange[];
  daily: PgDaily[];
  outside: Outside;
  now: number;
  today: string;
}
export interface World {
  strength: Record<string, StrengthState>;
  aerobic: Record<string, AerobicState>;
  factors: Factors;
  events: LoadEvent[];
  signals: Signal[];
  lastDeload: string | null;
}
/** A window is known only roughly, so a session a few hours early is not moved. */
export const EARLY = 6 * 3_600_000;
export { barMax };
const isStrength = (t: Track): t is StrengthTrack => t.kind === 'strength';
const isAerobic = (t: Track): t is AerobicTrack => t.kind === 'aerobic';
/** The more cautious level when the tracks differ. */
const ORDER: Level[] = ['new', 'some', 'trained', 'high'];
export const commonLevel = (tracks: Track[]): Level => ORDER[Math.min(...tracks.map((t) => ORDER.indexOf(t.level)))] ?? 'new';
/** Evening of a day: the time a planned session is compared with recovery. */
export const evening = (day: string) => parseDay(day).getTime() + 6 * 3_600_000;
const dayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const flagsAt = (world: World, daily: PgDaily[], day: string) => fatigueFlags(daily, world.signals, day, (d) => daysBetween(d, day));

/** Goals as they were at a moment. A record is judged by the goal it was made for, not by the present one. */
export const tracksAt = (x: Pick<Input, 'tracks' | 'changes'>, at: number): Track[] =>
  x.tracks.map((t) => {
    const edit = x.changes.find((c) => c.type === 'edit' && c.trackId === t.id && c.at > at);
    return edit?.type === 'edit' ? edit.was : t;
  });

/** One training changes the state of its tracks, the recovery windows and the signals of tiredness. */
export function applyLog(world: World, x: Pick<Input, 'settings' | 'tracks' | 'daily'>, log: PgLog): { world: World; decisions: Record<string, Decision> } {
  const next: World = { ...world, strength: { ...world.strength }, aerobic: { ...world.aerobic }, factors: { ...world.factors }, events: [...world.events], signals: [...world.signals] };
  const decisions: Record<string, Decision> = {};
  const symptoms = log.symptoms.some((s) => s !== 'pain');
  const morning = x.daily.find((d) => d.id === log.day) ?? null;
  const tired = isTired(flagsAt(world, x.daily, log.day));
  const adapt = (system: System, good: boolean, bad: boolean) => {
    const before = world.events.filter((e) => e.hours[system] && e.at < log.at).sort((a, b) => b.at - a.at)[0];
    if (before) next.factors[system] = learn(next.factors[system], { hours: (log.at - before.at) / 3_600_000, window: before.hours[system]!, good, bad });
  };
  let bad = false;
  let top = 8;

  for (const entry of log.strength) {
    const track = x.tracks.find((t) => t.id === entry.trackId);
    const state = next.strength[entry.trackId];
    if (!track || !isStrength(track) || !state) continue;
    const r = afterStrength(track, state, entry.planned, entry, x.settings, { tired, symptoms, day: log.day, room: shareOf(track, x.tracks.filter((t) => t.id === track.id || t.createdAt <= log.at)) });
    next.strength[track.id] = r.state;
    decisions[track.id] = r.decision;
    const failed = r.decision.reasons.some((y) => y === 'missed' || y === 'missedTwice' || y === 'missedMany');
    bad ||= failed;
    const sets = entry.sets.filter((s) => s.reps > 0);
    if (sets.length) {
      const own = track.load === 'belt' ? x.settings.bodyMass ?? 75 : 0;
      const best = Math.max(...sets.map((s) => maxFrom(s.load + own, s.reps + (s.rir ?? 0))));
      const mark = morning?.[track.region];
      if (!entry.planned.light) adapt(track.region, !failed && best >= state.max.value && (mark ?? 5) >= 3, failed || (mark ?? 5) <= 2);
      next.events.push(strengthEvent(log.at, track.region, entry.planned, sets, track.level, state.n < track.perWeek * 3));
    }
  }
  if (log.aerobic) {
    const track = x.tracks.find((t) => t.id === log.aerobic!.trackId);
    const state = next.aerobic[log.aerobic.trackId];
    if (track && isAerobic(track) && state) {
      const r = afterAerobic(track, state, log.aerobic.planned, log.aerobic, { tired, symptoms, day: log.day, rpe: log.rpe });
      next.aerobic[track.id] = r.state;
      decisions[track.id] = r.decision;
      const { planned, done } = log.aerobic;
      top = planned.rpe[1];
      bad = done < 0.8 || r.decision.action === 'down';
      if (isHard(planned.type) && planned.type !== 'check') adapt('cardio', done >= 1 && log.rpe <= planned.rpe[0], done < 0.8 || log.rpe >= 10);
      next.events.push(aerobicEvent(log.at, track.activity, log.rpe, log.aerobic, track.level));
    }
  }
  next.signals.push({ day: log.day, rpe: log.rpe, top, bad });
  // Only the last two weeks are looked at
  next.signals = next.signals.slice(-40);
  next.events = next.events.filter((e) => log.at - e.at < 21 * 86_400_000);

  // Several separate signs together ask for an easier week, not more often than once in two weeks
  const rested = !world.lastDeload || daysBetween(world.lastDeload, log.day) >= 14;
  if (!symptoms && rested && needsDeload(flagsAt(next, x.daily, log.day))) {
    next.lastDeload = log.day;
    for (const t of x.tracks) {
      if (isStrength(t) && next.strength[t.id]) next.strength[t.id] = { ...next.strength[t.id]!, light: t.perWeek };
      if (isAerobic(t) && next.aerobic[t.id]) next.aerobic[t.id] = { ...next.aerobic[t.id]!, light: t.perWeek };
    }
    for (const id of Object.keys(decisions)) if (decisions[id]!.action !== 'pause') decisions[id] = { action: 'deload', reasons: ['tired'], what: 'none', from: null, to: null };
  }
  return { world: next, decisions };
}

export const startDay = (t: Track) => dayOf(t.createdAt);
/** Rebuilds the present from the first result and everything that happened since. */
export function replay(x: Input): World {
  let world: World = { strength: {}, aerobic: {}, factors: NO_FACTORS, events: outsideEvents(x.outside.strLogs.filter((l) => x.now - l.at < 21 * 86_400_000), x.outside.aeroLogs.filter((l) => x.now - l.at < 21 * 86_400_000), x.tracks.length ? commonLevel(x.tracks) : 'new'), signals: [], lastDeload: null };
  const outer = world.events;
  world.events = [];
  for (const t of tracksAt(x, 0)) {
    if (isStrength(t)) world.strength[t.id] = startStrength(t, x.settings, startDay(t));
    else world.aerobic[t.id] = startAerobic(t);
  }
  const events = [...x.logs.map((log) => ({ at: log.at, day: log.day, log, change: null })), ...x.changes.map((change) => ({ at: change.at, day: change.day, log: null, change }))].sort((a, b) => a.at - b.at);
  // Weeks are counted from the start of the cycle in both directions, so a new cycle keeps the history
  const weekKey = (day: string) => weekOf(x.settings.start, day);
  const first = x.tracks.length ? Math.min(...x.tracks.map((t) => weekKey(startDay(t)))) : 0;
  const current = weekKey(x.today);
  for (let week = first; week <= current; week++) {
    const inWeek = events.filter((e) => weekKey(e.day) === week);
    for (const e of inWeek) {
      if (e.log) world = applyLog(world, { ...x, tracks: tracksAt(x, e.at) }, e.log).world;
      else if (e.change.type === 'edit') {
        const { trackId: id, was } = e.change;
        const t = tracksAt(x, e.at).find((y) => y.id === id);
        if (t && isStrength(t) && isStrength(was) && world.strength[id]) world.strength[id] = editStrength(world.strength[id], was, t);
        if (t && isAerobic(t) && isAerobic(was) && world.aerobic[id]) world.aerobic[id] = editAerobic(world.aerobic[id], was, t);
      } else if (e.change.type === 'strengthResult') {
        const id = e.change.trackId;
        const t = x.tracks.find((y) => y.id === id);
        const state = world.strength[id];
        if (t && isStrength(t) && state) world.strength[id] = newStrengthResult(state, t, x.settings, e.change.result, e.day);
      } else if (e.change.type === 'aerobicResult') {
        const id = e.change.trackId;
        const t = x.tracks.find((y) => y.id === id);
        const state = world.aerobic[id];
        if (t && isAerobic(t) && state) world.aerobic[id] = newAerobicResult(state, t, e.change.effort, e.day);
      }
    }
    if (week === current) break;
    for (const t of tracksAt(x, evening(shiftDay(x.settings.start, week * 7 + 6))).filter(isAerobic)) {
      if (weekKey(startDay(t)) > week) continue;
      const logs = inWeek.flatMap((e) => (e.log?.aerobic?.trackId === t.id ? [e.log.aerobic] : []));
      const missed = inWeek.filter((e) => e.change?.type === 'missed' && e.change.kind === 'aerobic').length;
      // The goal was added at the end of the week: there was nothing to miss yet
      if (!logs.length && !missed && weekKey(startDay(t)) === week) continue;
      const state = world.aerobic[t.id]!;
      const planned = logs.reduce((s, l) => s + l.planned.minutes, 0);
      const usual = logs.length ? planned / logs.length : state.week / t.perWeek;
      const done = logs.reduce((s, l) => s + Math.min(l.minutes, l.planned.minutes * 1.1), 0);
      const end = shiftDay(x.settings.start, week * 7 + 6);
      world.aerobic[t.id] = closeWeek(t, state, planned + (logs.length ? missed : Math.max(1, missed)) * usual, done, isTired(flagsAt(world, x.daily, end)));
    }
  }
  world.events = [...outer, ...world.events];
  return world;
}

export interface Plan {
  days: PlannedDay[];
  world: World;
  flags: Flag[];
  ready: Ready[];
  /** Weeks where sessions did not fit or were made easier. */
  weekNotes: Record<number, SessionNote[]>;
  /** Cycle weeks finished before today. */
  week: number;
  end: string;
}
interface Planned extends Slot { slot: string; week: number; types: AerobicDose['type'][]; tracks: string[]; share: number; check: boolean }

/** Every eighth week and the last one end with a control result. */
export const isCheckWeek = (week: number, weeks: number) => week === weeks - 1 || (week % 8 === 7 && weeks - week > 4);

/** Two last weeks before a race have less volume and the same intensity (Bosquet 2007). */
const taper = (t: AerobicTrack | undefined, week: number, weeks: number) => (t?.goal !== 'race' || weeks < 8 ? 1 : week === weeks - 1 ? 0.5 : week === weeks - 2 ? 0.7 : 1);

function layout(x: Input, world: World, level: Level) {
  const { settings } = x;
  const lifts = x.tracks.filter(isStrength);
  const runs = x.tracks.filter(isAerobic)[0];
  const weekNotes: Record<number, SessionNote[]> = {};
  const all: Planned[] = [];
  const known = new Map<string, { dropped: number; slots: { s: Slot; at: number }[] }>();
  const now = Math.max(0, weekOf(settings.start, x.today));
  for (let week = now; week < settings.weeks; week++) {
    const from = shiftDay(settings.start, week * 7);
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(from, i));
    const wanted = runs ? weekTypes(runs, week, world.aerobic[runs.id]!.week, inRacePhase(week, settings.weeks) && raceNow(runs, world.aerobic[runs.id]!.anchor) !== null) : [];
    const most = lifts.length ? Math.max(...lifts.map((t) => t.perWeek)) : 0;
    const matches = days.filter((d) => isMatch(x.outside.calendar, d)).length;
    const team = days.filter((d) => x.outside.calendar.teamDays.includes(weekdayOf(d))).length;
    const b = balance(wanted, most, lifts.some((t) => t.region === 'legs'), matches + Math.floor(team / 2), level, settings.priority);
    const check = isCheckWeek(week, settings.weeks);
    const types = [...b.types];
    if (check && runs && runs.goal !== 'maintain' && runs.activity !== 'other') {
      const at = types.findIndex(isHard);
      types[at < 0 ? types.length - 1 : at] = 'check';
    }
    // Each day of lifting takes the exercises that still have sessions this week
    const plan = Array.from({ length: b.lifts }, (_, i) => lifts.filter((t) => i < t.perWeek).map((t) => t.id));
    const items: Item[] = [
      ...plan.map((ids, index): Item => ({ kind: 'strength', legs: lifts.some((t) => ids.includes(t.id) && t.region === 'legs'), hard: false, index })),
      ...types.map((type, index): Item => ({ kind: 'aerobic', legs: false, hard: isHard(type), type, index })),
    ];
    // Weeks with the same sessions and the same calendar get the same days, so they are placed once
    const busy = Array.from({ length: 12 }, (_, i) => {
      const d = shiftDay(from, i - 2);
      const sessions = [x.outside.strPlan, x.outside.aeroPlan].map((p) => p?.sessions.filter((s) => s.day === d).map((s) => `${s.kind}${s.light}`).join() ?? '');
      return `${isMatch(x.outside.calendar, d)}${sessions.join('/')}`;
    }).join('|');
    const key = JSON.stringify([items, busy]);
    let pattern = known.get(key);
    if (!pattern) {
      const found = placeWeek({ from, items, days: settings.days, double: settings.double, priority: settings.priority, outside: x.outside });
      pattern = { dropped: found.dropped.length, slots: found.slots.map((s) => ({ s, at: daysBetween(from, s.day) })) };
      known.set(key, pattern);
    }
    const placed = { dropped: pattern.dropped, slots: pattern.slots.map(({ s, at }) => ({ ...s, notes: [...s.notes], day: shiftDay(from, at) })) };
    const notes: SessionNote[] = [...(b.cut ? ['hardLimit' as const] : []), ...(placed.dropped ? ['dropped' as const] : [])];
    if (notes.length) weekNotes[week] = notes;
    all.push(...placed.slots.map((s) => ({ ...s, slot: s.day, week, types, tracks: s.kind === 'strength' ? plan[s.index]! : [runs!.id], share: taper(runs, week, settings.weeks), check: check && s.kind === 'strength' && s.index === plan.length - 1 })));
  }
  return { all, weekNotes, now };
}

export function buildPlan(x: Input): Plan {
  const world = replay(x);
  const { settings, today } = x;
  const end = shiftDay(settings.start, settings.weeks * 7 - 1);
  const flags = flagsAt(world, x.daily, today);
  const morning = x.daily.find((d) => d.id === today) ?? null;
  const ready = readiness(world.events, world.factors, morning).filter((r) => r.to > x.now);
  const week = weekOf(settings.start, today);
  const empty: Plan = { days: [], world, flags, ready, weekNotes: {}, week, end };
  if (!x.tracks.length || today > end) return empty;

  const level = commonLevel(x.tracks);
  const { all, weekNotes } = layout(x, world, level);
  // Finished sessions take the first places of their kind in this week
  const rest: Planned[] = [];
  for (const kind of ['strength', 'aerobic'] as const) {
    const own = all.filter((s) => s.kind === kind);
    const done = x.logs.filter((l) => l.kind === kind && weekOf(settings.start, l.day) === week);
    for (const l of done) {
      const type = l.aerobic?.planned.type;
      const mine = own.filter((s) => s.week === week);
      const same = (kind === 'aerobic' && mine.find((s) => s.type === type)) || mine[0];
      if (!same) continue;
      // An easy session was done in place of a hard one: the hard one takes the free day if no other hard work stands next to it
      const passed = mine.find((s) => s !== same && s.day <= l.day && s.hard && !same.hard);
      if (passed) {
        if (crowded(own, passed, same.day)) {
          own.splice(own.indexOf(passed), 1);
          continue;
        }
        passed.day = same.day;
      }
      own.splice(own.indexOf(same), 1);
    }
    rest.push(...own);
  }
  for (const c of x.changes) {
    if (c.type !== 'move') continue;
    const s = rest.find((y) => y.kind === c.kind && y.slot === c.from);
    if (s) Object.assign(s, { day: c.to, notes: [...s.notes.filter((n) => n !== 'moved'), 'moved'] });
  }
  const active = (s: { day: string }) => s.day >= today;
  const trained = new Set(x.logs.filter((l) => l.day === today).map((l) => l.kind));
  let ahead = rest.filter(active).filter((s) => !(s.day === today && trained.has(s.kind))).sort(byDay);

  // The nearest session of each kind waits until its muscles and heart are ready
  for (const kind of ['strength', 'aerobic'] as const) {
    const s = ahead.find((y) => y.kind === kind);
    if (!s || s.notes.includes('moved')) continue;
    const need = needs(x, s);
    const from = Math.max(0, ...ready.filter((r) => need.includes(r.system)).map((r) => r.from));
    if (from <= evening(s.day) + EARLY) continue;
    s.notes = [...s.notes, 'recovery'];
    if (kind === 'aerobic') {
      // An easy session of the same week changes places with the hard one. When it cannot, this session is made easy
      const calm = ahead.find((y) => y.kind === kind && !y.hard && y.week === s.week && y.day > s.day && evening(y.day) + EARLY >= from && !isMatch(x.outside.calendar, shiftDay(y.day, 1)) && !crowded(ahead, s, y.day));
      if (calm) {
        [s.day, calm.day] = [calm.day, s.day];
        ahead.sort(byDay);
      } else Object.assign(s, { type: 'easy', hard: false, types: s.types.map((y, i) => (i === s.index ? 'easy' : y)) });
      continue;
    }
    const day = nextFree(s.day, 4, (d) => evening(d) + EARLY >= from && settings.days.includes(weekdayOf(d)) && !isMatch(x.outside.calendar, d) && !isMatch(x.outside.calendar, shiftDay(d, 1)) && !ahead.some((y) => y !== s && y.day === d && (y.kind !== kind && !settings.double)));
    if (!day) continue;
    // A session of the same kind on that day gives way: missed work is not added on top
    ahead = ahead.filter((y) => y === s || y.kind !== kind || y.day > day);
    s.day = day;
    ahead.sort(byDay);
  }
  return { ...empty, weekNotes, days: project(x, world, ahead, ready) };
}
/** Another hard session of the same kind stands on this day or next to it. */
const crowded = (list: Planned[], s: Planned, day: string) => list.some((y) => y !== s && y.kind === s.kind && y.hard && Math.abs(daysBetween(y.day, day)) <= 1);
const byDay = (a: Planned, b: Planned) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind === b.kind ? 0 : a.kind === 'strength' ? -1 : 1);
const needs = (x: Input, s: Pick<Planned, 'kind' | 'tracks' | 'hard'>): System[] => {
  const tracks = x.tracks.filter((t) => s.tracks.includes(t.id));
  if (s.kind === 'strength') return [...new Set(tracks.filter(isStrength).map((t) => t.region))];
  if (!s.hard) return [];
  const activity = tracks.find(isAerobic)?.activity;
  return activity === 'swim' ? ['cardio', 'upper'] : activity === 'row' ? ['cardio', 'legs', 'upper'] : ['cardio', 'legs'];
};

/** Weeks from the first result, so that the forecast slows down as the person gets stronger. */
const growth = (t: Track, day: string, today: string) => {
  if (t.goal === 'maintain') return 0;
  const before = Math.max(0, daysBetween(startDay(t), today)) / 7;
  const after = before + Math.max(0, daysBetween(today, day)) / 7;
  const gain = isStrength(t) ? strengthGain : aerobicGain;
  return (1 + gain(t.level, after)) / (1 + gain(t.level, before)) - 1;
};

/**
 * Walks the plan forward. The expected growth is given to an imaginary athlete, and the same rules that
 * judge real trainings decide what comes next, so the forecast cannot run away from the rules.
 */
function project(x: Input, start: World, slots: Planned[], ready: Ready[]): PlannedDay[] {
  const strength = { ...start.strength };
  const aerobic = { ...start.aerobic };
  const seen = { strength: x.logs.filter((l) => l.kind === 'strength').length, aerobic: x.logs.filter((l) => l.kind === 'aerobic').length };
  const first = { strength: true, aerobic: true };
  const out: PlannedDay[] = [];
  const manual = (id: string) => x.changes.filter((c) => c.type === 'manual' && c.trackId === id && !x.logs.some((l) => l.at > c.at && (l.aerobic?.trackId === id || l.strength.some((e) => e.trackId === id)))).at(-1);
  let week = slots[0]?.week ?? 0;
  let minutes = 0;
  const close = () => {
    for (const t of x.tracks.filter(isAerobic)) aerobic[t.id] = closeWeek(t, aerobic[t.id]!, minutes, minutes, false);
    minutes = 0;
  };
  for (const s of slots) {
    const exact = first[s.kind];
    first[s.kind] = false;
    for (; week < s.week; week++) close();
    const notes = [...s.notes];
    const near = [1, 2].some((n) => isMatch(x.outside.calendar, shiftDay(s.day, n)));
    // Not ready in time, or a match in one or two days: the lighter version
    const late = exact && ready.some((r) => needs(x, s).includes(r.system) && r.from > evening(s.day) + EARLY);
    const easy = late || near;
    if (late && !notes.includes('recovery')) notes.push('recovery');
    const day: PlannedDay = { key: `${s.kind}-${seen[s.kind]++}`, day: s.day, slot: s.slot, week: weekOf(x.settings.start, s.day), kind: s.kind, exact, strength: [], aerobic: null, notes };
    if (s.kind === 'strength') {
      const lifts = x.tracks.filter(isStrength).filter((y) => s.tracks.includes(y.id) && !strength[y.id]!.stopped);
      const doses = fitTime(lifts.map((t) => strengthDose(t, strength[t.id]!, x.settings, s.day, easy, shareOf(t, x.tracks))), x.settings.sessionMinutes);
      if (doses.some((d) => d.tight)) push(notes, 'time');
      for (const [i, t] of lifts.entries()) {
        const state = strength[t.id]!;
        let dose: StrengthDose = doses[i]!;
        const own = exact ? manual(t.id) : undefined;
        if (own?.type === 'manual') {
          dose = { ...dose, load: own.load ?? dose.load, sets: own.sets ?? dose.sets, reps: own.reps ?? dose.reps };
          dose = { ...dose, volume: Math.round(dose.load * dose.sets * dose.reps) };
          push(notes, 'manual');
        }
        if (state.light > 0) push(notes, 'deload');
        if (keptAfter(state.last, s.day) < 1 && exact) push(notes, 'afterBreak');
        day.strength.push({ trackId: t.id, dose });
        const real = start.strength[t.id]!.max.value * (1 + growth(t, s.day, x.today));
        strength[t.id] = afterStrength(t, state, dose, { sets: performed(t, state, dose, real, x.settings), pain: 0 }, x.settings, { tired: false, symptoms: false, day: s.day, room: shareOf(t, x.tracks) }).state;
      }
      if (!day.strength.length) {
        seen.strength--;
        continue;
      }
      if (s.check && !x.settings.youth) push(notes, 'check');
    } else {
      const t = x.tracks.filter(isAerobic).find((y) => s.tracks.includes(y.id))!;
      const state = aerobic[t.id]!;
      if (state.stopped) {
        seen.aerobic--;
        continue;
      }
      const anchor = start.aerobic[t.id]!.anchor;
      const now: AerobicState = exact || !anchor ? state : { ...state, anchor: { ...anchor, value: anchor.value * (1 + growth(t, s.day, x.today)) } };
      const place = { types: s.types, index: s.index, share: s.share };
      let dose = aerobicDose(t, now, x.settings, s.day, place, easy);
      if (x.settings.sessionMinutes && aerobicDose(t, now, { ...x.settings, sessionMinutes: null }, s.day, place, easy).minutes > dose.minutes) push(notes, 'time');
      const own = exact ? manual(t.id) : undefined;
      if (own?.type === 'manual' && own.minutes && !dose.work) {
        dose = { ...dose, metres: dose.metres && Math.round((dose.metres * own.minutes) / dose.minutes / 100) * 100, minutes: own.minutes };
        push(notes, 'manual');
      }
      if (state.light > 0) push(notes, 'deload');
      if (s.share < 1) push(notes, 'taper');
      if (dose.type === 'check') push(notes, 'check');
      day.aerobic = { trackId: t.id, dose };
      minutes += dose.minutes;
      const rpe = Math.round((dose.rpe[0] + dose.rpe[1]) / 2);
      aerobic[t.id] = afterAerobic(t, state, dose, { minutes: dose.minutes, done: 1, pain: 0 }, { tired: false, symptoms: false, day: s.day, rpe }).state;
    }
    out.push(day);
  }
  return out;
}
const push = (list: SessionNote[], note: SessionNote) => {
  if (!list.includes(note)) list.push(note);
};

export interface ForecastPoint { day: string; value: number; low: number; high: number }
/** Expected result week by week with the range that holds about 80% of people. */
export function forecast(x: Input, world: World, t: Track): ForecastPoint[] {
  const state = isStrength(t) ? world.strength[t.id]?.max : world.aerobic[t.id]?.anchor;
  if (!state) return [];
  const value = isStrength(t) ? barMax(t, world.strength[t.id]!, x.settings) : state.value;
  const own = isStrength(t) ? state.value - value : 0;
  const weeks = Math.max(1, Math.ceil(daysBetween(x.today, shiftDay(x.settings.start, x.settings.weeks * 7)) / 7));
  return Array.from({ length: weeks + 1 }, (_, i) => {
    const day = shiftDay(x.today, i * 7);
    const gain = growth(t, day, x.today);
    const [low, high] = gainRange(gain);
    const error = 1.28 * state.error;
    // Errors of the present estimate and of the growth are independent
    const down = Math.hypot(gain - low, error);
    const up = Math.hypot(high - gain, error);
    const at = (k: number) => Math.max(0, state.value * (1 + k) - own);
    return { day, value: at(gain), low: at(gain - down), high: at(gain + up) };
  });
}

/** `real`: usual growth is enough. `bold`: growth has to be faster than usual. `short`: outside the range of the forecast. */
export type Verdict = 'done' | 'real' | 'bold' | 'short';
export interface TargetView { verdict: Verdict; target: number; /** Weeks of usual growth to the target. Null: more than three years. */ weeks: number | null }
const FAR = 156;
/** Compares the wanted result with the forecast for the end of the plan. The plan itself does not depend on it. */
export function targetOf(x: Input, world: World, t: Track): TargetView | null {
  const points = forecast(x, world, t);
  const [now, end] = [points[0], points.at(-1)];
  if (!t.target || t.goal === 'maintain' || !now || !end) return null;
  if (isAerobic(t) && !raceNow(t, world.aerobic[t.id]?.anchor)) return null;
  // Both sides in kilograms on the bar or in the speed held for 40 minutes
  const need = isStrength(t) ? t.target : anchorForRace(t.raceMetres!, t.target);
  const own = isStrength(t) ? world.strength[t.id]!.max.value - now.value : 0;
  const verdict = now.value >= need ? 'done' : end.value >= need ? 'real' : end.high >= need ? 'bold' : 'short';
  const weeks = Array.from({ length: FAR + 1 }, (_, i) => i).find((i) => (now.value + own) * (1 + growth(t, shiftDay(x.today, i * 7), x.today)) - own >= need);
  return { verdict, target: t.target, weeks: weeks ?? null };
}

/** Days for the next two weeks that the app has promised. */
export const agendaOf = (plan: Plan, today: string) => plan.days.filter((d) => daysBetween(today, d.day) < 14).map((d) => ({ day: d.day, kind: d.kind }));
/** Days that a session may be moved to: no match and no other training, unless two a day are allowed. */
export const moveDays = (x: Input, plan: Plan, s: PlannedDay) => Array.from({ length: 10 }, (_, i) => shiftDay(x.today, i)).filter((d) => d !== s.day && !isMatch(x.outside.calendar, d) && ![...x.logs, ...plan.days].some((l) => l.day === d && (l.kind === s.kind || !x.settings.double)));

/** The forecast as it was on the first day of the cycle. The chart compares it with what really happened. */
export function firstForecast(x: Input, t: Track): ForecastPoint[] {
  const from = startDay(t) > x.settings.start ? startDay(t) : x.settings.start;
  const then: Input = { ...x, tracks: tracksAt(x, evening(from)), today: from, now: evening(from), logs: x.logs.filter((l) => l.day < from), changes: x.changes.filter((c) => c.day < from) };
  return forecast(then, replay(then), then.tracks.find((y) => y.id === t.id) ?? t);
}
/** Estimates of the maximum or of the threshold that came from real results. One a day. */
export function facts(x: Input, t: Track): { day: string; value: number }[] {
  const out = new Map<string, number>();
  const put = (day: string, value: number) => out.set(day, Math.max(value, out.get(day) ?? 0));
  if (isStrength(t)) {
    const own = t.load === 'belt' ? x.settings.bodyMass ?? 75 : 0;
    const max = (load: number, reps: number, rir: number | null) => Math.max(0, maxFrom(load + own, reps + (rir ?? 0)) - own);
    put(startDay(t), t.max ?? max(t.result.load, t.result.reps, t.result.rir));
    for (const c of x.changes) if (c.type === 'strengthResult' && c.trackId === t.id) put(c.day, max(c.result.load, c.result.reps, c.result.rir));
    // Fast and light sets are far from the limit and say nothing about the maximum
    for (const l of x.logs) for (const e of l.strength) if (e.trackId === t.id && e.planned.variant !== 'fast' && !e.planned.light) for (const s of e.sets) if (s.reps > 0) put(l.day, max(s.load, s.reps, s.rir));
  } else {
    const first = aerobicAnchor(t.activity, t.efforts, t.mas, t.vo2max);
    if (first) put(startDay(t), first.value);
    for (const c of x.changes) {
      const found = c.type === 'aerobicResult' && c.trackId === t.id && aerobicAnchor(t.activity, [c.effort], null, null);
      if (found) put(c.day, found.value);
    }
  }
  return [...out].map(([day, value]) => ({ day, value })).sort((a, b) => (a.day < b.day ? -1 : 1));
}
