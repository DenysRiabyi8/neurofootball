import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { shiftDay } from '@/aerobic/core/days';
import { exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { emptyCalendar } from '@/strength/calendar';
import { ASSESSMENT, assessmentItems, comparable, levelFrom } from '@/solo/core/assessment';
import { buildCycle, type CycleInput } from '@/solo/core/cycle';
import { defaultSettings, defaultSoloProfile, defaultSpace, startState } from '@/solo/core/defaults';
import { emptyShown } from '@/solo/core/engine';
import { resolveRules } from '@/solo/core/levels';
import { buildItems, emptyProgram, MINUTES, modeItems, planSeconds, READY, READY_IDS, readyItems } from '@/solo/core/programs';
import { decide, easeInside, summarise } from '@/solo/core/progression';
import { type SessionBlock, type SessionKind, SoloSession } from '@/solo/core/session';
import { ANSWERS, BASIS, SOURCES } from '@/solo/core/sources';
import { hintOf, levelShare, nextTraining, rowsOf, trend, weakScenarios } from '@/solo/core/stats';
import { LEVELS, type LevelState, MODES, type Problem, PROBLEMS, SCENARIO_IDS, type SimulationFeedback, type SimulationRound, type SoloFootballAssessmentResult } from '@/solo/core/types';
import { validSoloProfile, validSoloProgram } from '@/solo/core/validate';
import { applyLevels, createCycle, duplicateSoloProgram, getProfile, saveSettings, saveSimulation, saveSoloProfile, saveSoloProgram, saveSoloTest, setLevel, deleteCycle } from '@/solo/service';
import { science as scienceEn } from '@/solo/text/science.en';
import { science as scienceUk } from '@/solo/text/science.uk';
import { en } from '@/solo/text/en';
import { uk } from '@/solo/text/uk';
import { FakeFrames, flush } from './harness';

const self = (x: Partial<SimulationFeedback> = {}): SimulationFeedback => ({ decisions: 3, control: 4, cognitive: 3, physical: 2, problem: null, ...x });
const round = (x: Partial<SimulationFeedback> | null = {}, seed = 1): SimulationRound => ({ seed, ms: 60_000, shown: { ...emptyShown(), situations: 9, pressure: 3, windows: 2 }, ...(x && { self: self(x) }) });
const rules = { auto: true, good: 2, inside: true } as const;
const from = (level: LevelState['level'], step: LevelState['step'] = 0, ease: LevelState['ease'] = []): LevelState => ({ level, step, ease });
const make = (x: Partial<Parameters<typeof decide>[0]> = {}) => decide({ scenario: 'pressure-escape', from: from(2), auto: true, rules, rounds: [round()], before: [[round()]], ...x });

describe('adaptive difficulty', () => {
  it('moves up only after good trainings in a row', () => {
    expect(make({ before: [] })).toMatchObject({ action: 'maintain', reasons: ['goodOnce'], changed: false });
    expect(make()).toMatchObject({ action: 'progress', to: from(2, 1), changed: true });
    expect(make({ before: [[round({ decisions: 1 })], [round()]] })).toMatchObject({ action: 'maintain' });
    expect(make({ from: from(2, 2) }).to).toEqual(from(3));
    expect(make({ rules: { ...rules, good: 1 }, before: [] }).action).toBe('progress');
  });
  it('explains every other decision', () => {
    expect(make({ rounds: [round({ physical: 5 })] })).toMatchObject({ action: 'reduce', reasons: ['tired'], params: ['duration', 'pressure'] });
    expect(make({ rounds: [round({ decisions: 0 })] })).toMatchObject({ action: 'regress', reasons: ['low'], to: from(1, 1) });
    expect(make({ rounds: [round({ control: 1 })] }).reasons).toContain('control');
    expect(make({ rounds: [round({ decisions: 1, problem: 'late' })] })).toMatchObject({ action: 'regress', params: ['window'], to: from(2, 0, ['window']) });
    expect(make({ rounds: [round({ cognitive: 5 })] })).toMatchObject({ action: 'repeat', reasons: ['mind'] });
    expect(make({ rounds: [round({ decisions: 2 })] })).toMatchObject({ action: 'maintain', reasons: ['mixed'] });
    expect(make({ from: from(1), rounds: [round({ decisions: 0 })] })).toMatchObject({ reasons: ['low', 'bottom'], changed: false });
    expect(make({ from: from(5, 2) })).toMatchObject({ reasons: ['good', 'top'], changed: false });
    expect(make({ from: from(2, 1, ['window']) })).toMatchObject({ reasons: ['good', 'easeOff'], to: from(2, 1) });
  });
  it('concludes nothing without a rating and changes nothing by hand', () => {
    expect(make({ rounds: [round(null)] })).toMatchObject({ reasons: ['noRating'], changed: false });
    expect(make({ rounds: [round({ decisions: null, control: null })] })).toMatchObject({ reasons: ['noRating'] });
    expect(make({ auto: false })).toMatchObject({ reasons: ['manual'], changed: false });
    expect(make({ rules: { ...rules, auto: false } })).toMatchObject({ action: 'progress', reasons: ['good', 'off'], changed: false, to: from(2) });
    expect(summarise([round(null), round({ decisions: 4 })]).decisions).toBe(4);
  });
  it.each(PROBLEMS)('the problem "%s" makes the next round easier or equal in each scenario', (problem: Problem) => {
    const ease = easeInside(self({ problem }), []);
    expect(ease.length).toBeGreaterThan(0);
    for (const id of SCENARIO_IDS) {
      const [a, b] = [resolveRules(id, from(4), defaultSettings()), resolveRules(id, from(4), defaultSettings(), ease)];
      expect(b.roundSec).toBeLessThanOrEqual(a.roundSec);
      expect(b.pressure).toBeLessThanOrEqual(a.pressure);
      expect(b.flashMs ?? 1e9).toBeGreaterThanOrEqual(a.flashMs ?? 1e9);
    }
  });
});

describe('programs', () => {
  const p = defaultSoloProfile();
  it.each(READY_IDS)('%s is close to its promised time', (id) => {
    const items = readyItems(id, p);
    expect(items.length).toBeGreaterThan(0);
    expect(Math.abs(planSeconds(items) / 60 - READY[id].minutes)).toBeLessThanOrEqual(READY[id].minutes * 0.25 + 1);
  });
  it('builds each length and light trainings on a lower level', () => {
    const levels = { ...p.levels, 'risk-reward': from(3) };
    for (const minutes of MINUTES) {
      const items = buildItems({ scenarios: [...SCENARIO_IDS], minutes, levels, position: 'cm' });
      expect(Math.abs(planSeconds(items) / 60 - minutes), String(minutes)).toBeLessThanOrEqual(minutes * 0.25 + 1);
    }
    expect(buildItems({ scenarios: ['risk-reward'], minutes: 10, levels, position: 'cm', light: true })[0]!.level).toBeLessThan(3);
  });
  it('gives each mode a valid content', () => {
    for (const mode of MODES) {
      if (mode === 'scenario' || mode === 'custom') continue;
      const items = modeItems(mode, p, { minutes: 10, position: 'winger', technique: 'weak-foot' });
      expect(validSoloProgram({ ...emptyProgram('x', 1), items }), mode).toBe(true);
    }
  });
});

describe('development cycle', () => {
  const input = (x: Partial<CycleInput> = {}): CycleInput => ({
    id: 'c', createdAt: 1, today: '2026-12-28', start: '2026-12-28', weeks: 6, perWeek: 3, minutes: 15, days: [1, 2, 3, 4, 5], calendar: emptyCalendar(), aeroPlans: [], strPlans: [], season: 'in', position: 'cm', experience: 'some', focus: [], reactive: null, ...x,
  });
  it.each([4, 6, 8] as const)('%i weeks: tests at both ends, no two trainings on one day', (weeks) => {
    const { sessions } = buildCycle(input({ weeks }));
    expect(sessions.filter((s) => s.kind === 'test').map((s) => s.week)).toEqual([1, weeks]);
    expect(new Set(sessions.map((s) => s.day)).size).toBe(sessions.length);
    expect(sessions.every((s) => s.scenarios.length)).toBe(true);
    expect(new Set(sessions.filter((s) => s.kind !== 'test').flatMap((s) => s.scenarios)).size).toBe(7);
  });
  it('keeps match days free and the day before light', () => {
    const matches = ['2026-12-30', '2027-01-06'];
    const { sessions } = buildCycle(input({ perWeek: 4, calendar: { ...emptyCalendar(), matches: Object.fromEntries(matches.map((d) => [d, true])) } }));
    expect(sessions.some((s) => matches.includes(s.day))).toBe(false);
    for (const s of sessions.filter((y) => matches.includes(shiftDay(y.day, 1)))) expect(s.notes).toContain('matchNear');
  });
  it('puts the weak scenarios first', () => {
    const { sessions } = buildCycle(input({ focus: ['risk-reward', 'transition-play'] }));
    expect(sessions.find((s) => s.kind === 'build')!.scenarios.slice(0, 2)).toEqual(['risk-reward', 'transition-play']);
  });
});

describe('assessment', () => {
  it('has seven equal rounds and careful levels', () => {
    expect(assessmentItems().map((i) => [i.level, i.settings.rounds, i.settings.roundSec])).toEqual(SCENARIO_IDS.map(() => [ASSESSMENT.level, 1, ASSESSMENT.roundSec]));
    expect(levelFrom(undefined, 'regular')).toBe(1);
    expect(levelFrom(self({ decisions: 0 }), 'regular')).toBe(1);
    expect(levelFrom(self({ decisions: 2 }), 'regular')).toBe(2);
    expect(levelFrom(self({ decisions: 4, control: 5 }), 'regular')).toBe(3);
    expect(levelFrom(self({ decisions: 4, control: 5 }), 'new')).toBe(2);
  });
  it('compares only tests under the same conditions', () => {
    const t = (id: string, at: number, x: Partial<SoloFootballAssessmentResult> = {}) => ({ id, at, day: '2026-12-01', version: 1, space: 'standard', moveMs: 1900, position: 'any', blocks: [], levels: {}, ...x }) as unknown as SoloFootballAssessmentResult;
    const now = t('now', 9);
    expect(comparable(now, [now, t('a', 1), t('b', 5), t('c', 7, { space: 'compact' }), t('d', 8, { version: 2 }), t('e', 8, { moveMs: 2600 })])?.id).toBe('b');
    expect(comparable(now, [now])).toBeNull();
  });
});

async function play(blocks: SessionBlock[], o: { kind?: SessionKind; answer?: SimulationFeedback | null; during?: (s: SoloSession, ms: number, frames: FakeFrames) => void; inside?: boolean } = {}) {
  const frames = new FakeFrames();
  const s = new SoloSession({ blocks, kind: o.kind ?? 'training', space: defaultSpace(), betweenSec: 30, inside: o.inside ?? true, checkView: false, seed: 5, frames });
  const views = new Set<string>();
  void s.play();
  const start = frames.ts;
  while (s.phase !== 'completed' && frames.ts - start < 3_600_000) {
    frames.frame(50);
    await flush();
    views.add(s.view.kind);
    if (s.view.kind === 'intro' || s.view.kind === 'familiar') s.next();
    else if (s.view.kind === 'self') s.next(o.answer === undefined ? self() : o.answer);
    o.during?.(s, frames.ts - start, frames);
  }
  expect(s.phase).toBe('completed');
  return { s, views, ms: frames.ts - start };
}
const block = (level: LevelState['level'] = 4, patch: Partial<ReturnType<typeof defaultSettings>> = {}, id: (typeof SCENARIO_IDS)[number] = 'game-flow'): SessionBlock => ({ item: { scenario: id, level, auto: true, settings: { ...defaultSettings(), rounds: 2, restSec: 10, ...patch } }, state: startState(level) });

describe('session', () => {
  it.each(SCENARIO_IDS.flatMap((id) => LEVELS.map((l) => [id, l] as const)))('%s level %i runs to the end and counts what it showed', async (id, level) => {
    const { s } = await play([block(level, { rounds: 1 }, id)]);
    expect(s.rounds[0]).toHaveLength(1);
    expect(s.rounds[0]![0]!.shown.situations).toBeGreaterThan(3);
    expect(Math.abs(s.rounds[0]![0]!.ms - 60_000)).toBeLessThan(2500);
  });
  it('keeps the rating and eases the next round after a named problem', async () => {
    const { s, views } = await play([block()], { answer: self({ problem: 'fast' }) });
    expect(views).toContain('rest');
    expect(s.rounds[0]!.map((x) => x.self?.problem)).toEqual(['fast', 'fast']);
    expect(s.eased).toEqual(['changeRate']);
    expect((await play([block()], { answer: self({ problem: 'fast' }), inside: false })).s.eased).toEqual([]);
  });
  it('saves a skipped rating as none', async () => {
    const { s } = await play([block()], { answer: null });
    expect(s.rounds[0]!.every((x) => x.self === undefined)).toBe(true);
  });
  it('gives the interrupted situation its full time after a pause', async () => {
    let paused = 0;
    let at = -1;
    let ms = 0;
    let shown = 0;
    const { s } = await play([block(4, { rounds: 1 })], { during: (x, _, f) => {
      if (x.view.kind !== 'game') return;
      if (!paused && x.view.index === 2) {
        if (shown++ < 10) return;
        x.pause();
        expect(x.phase).toBe('paused');
        at = x.view.index;
        ms = x.view.state.ms;
        for (let i = 0; i < 100; i++) f.frame(100);
        x.resume();
        paused = f.ts;
      } else if (paused > 0 && x.view.index === at + 1) {
        expect(f.ts - paused).toBeGreaterThanOrEqual(ms - 60);
        paused = -1;
      }
    } });
    expect(paused).toBe(-1);
    // A pause does not count the situation twice
    const plain = await play([block(4, { rounds: 1 })]);
    expect(s.rounds[0]![0]!.shown).toEqual(plain.s.rounds[0]![0]!.shown);
  });
  it('ends early on request, even from a pause', async () => {
    let done = false;
    const { s, ms } = await play([block(3, { rounds: 1 })], { during: (x, t) => {
      if (done || x.view.kind !== 'game' || t < 25_000) return;
      done = true;
      x.pause();
      x.skipRound();
    } });
    expect(ms).toBeLessThan(40_000);
    expect(s.rounds[0]![0]!.shown.situations).toBeGreaterThan(0);
  });
  it('leaves the familiarisation out of the result', async () => {
    const { s, views } = await play([{ ...block(2, { rounds: 1, roundSec: 45 }), familiarSec: 20 }], { kind: 'test' });
    expect(views).toContain('familiar');
    expect(s.rounds[0]).toHaveLength(1);
    expect(s.rounds[0]![0]!.ms).toBeLessThan(47_000);
  });
  it('asks nothing in the demo', async () => {
    expect([...(await play([block()], { kind: 'demo' })).views]).not.toContain('self');
  });
});

describe('storage', () => {
  let db: NeuroDB;
  let n = 0;
  beforeEach(() => { db = new NeuroDB(`solo-${n++}`); });
  const item = { scenario: 'pressure-escape' as const, level: 1 as const, auto: true, settings: defaultSettings() };
  const DAY = 86_400_000;
  const t0 = new Date('2026-12-01T10:00:00').getTime();

  it('saves a training, moves the level and rewards it', async () => {
    const one = await saveSimulation(db, { mode: 'scenario', items: [{ item, rounds: [round(), round()] }] }, t0);
    expect(one!.session.xp).toBeGreaterThan(0);
    expect((await getProfile(db)).levels['pressure-escape']).toEqual(from(1));
    const two = await saveSimulation(db, { mode: 'scenario', items: [{ item, rounds: [round()] }] }, t0 + DAY);
    expect(two!.session.items[0]!.decision.action).toBe('progress');
    expect((await getProfile(db)).levels['pressure-escape']).toEqual(from(1, 1));
    expect(await saveSimulation(db, { mode: 'free', items: [{ item, rounds: [] }] })).toBeNull();
    expect(await db.sfsSessions.count()).toBe(2);
  });
  it('gives the same XP for any own rating', async () => {
    const a = await saveSimulation(db, { mode: 'scenario', items: [{ item, rounds: [round({ decisions: 4, control: 5 })] }] }, t0);
    const b = await saveSimulation(db, { mode: 'scenario', items: [{ item, rounds: [round({ decisions: 0, control: 1 })] }] }, t0);
    expect(a!.session.xp).toBe(b!.session.xp);
  });
  it('does not move a level the player only tried', async () => {
    await saveSimulation(db, { mode: 'scenario', items: [{ item: { ...item, level: 4 }, rounds: [round({ decisions: 0 })] }] }, t0);
    expect((await getProfile(db)).levels['pressure-escape']).toEqual(from(1));
  });
  it('keeps the test apart and applies its levels only on request', async () => {
    const test = await saveSoloTest(db, SCENARIO_IDS.map((scenario) => ({ scenario, round: round({ decisions: 4, control: 5 }) })), t0);
    expect(test.levels['risk-reward']).toBe(3);
    expect((await getProfile(db)).levels['risk-reward'].level).toBe(1);
    await applyLevels(db, test.levels);
    expect((await getProfile(db)).levels['risk-reward']).toEqual(from(3));
  });
  it('makes a cycle, marks its sessions done and stops it', async () => {
    const c = await createCycle(db, { weeks: 4, perWeek: 2, minutes: 10, days: [1, 2, 4, 5], start: '2026-11-30' }, t0);
    expect((await createCycle(db, { weeks: 6, perWeek: 2, minutes: 10, days: [1, 2, 4, 5], start: '2026-11-30' }, t0)).id).not.toBe(c.id);
    expect(await db.sfsCycles.filter((x) => x.active).count()).toBe(1);
    await deleteCycle(db);
    expect(await db.sfsCycles.filter((x) => x.active).count()).toBe(0);
  });
  it('takes the phone settings from Reactive Football until the space is saved', async () => {
    await db.rfiProfile.put({ id: 'me', updatedAt: 1, calibration: { distance: 3, readMs: 900, visible: true } } as never);
    expect((await getProfile(db)).space).toMatchObject({ distance: 3, readMs: 900 });
    await saveSoloProfile(db, { position: 'winger' }, t0, true);
    expect(await getProfile(db)).toMatchObject({ position: 'winger', updatedAt: t0 });
  });
  it('goes through a backup, and a reset keeps the space and the own programs', async () => {
    await saveSoloProfile(db, { position: 'striker' }, t0, true);
    await setLevel(db, 'game-flow', 4);
    await saveSettings(db, 'game-flow', { ...defaultSettings(), tempo: 0.85 });
    await saveSoloProgram(db, { ...emptyProgram('p', t0), name: 'Mine', items: [item] });
    await duplicateSoloProgram(db, (await db.sfsPrograms.get('p'))!, 'Copy', t0);
    await saveSimulation(db, { mode: 'custom', programId: 'p', items: [{ item, rounds: [round()] }] }, t0);
    await saveSoloTest(db, [{ scenario: 'game-flow', round: round() }], t0);
    await createCycle(db, { weeks: 4, perWeek: 2, minutes: 10, days: [1, 2, 4, 5], start: '2026-11-30' }, t0);
    const text = JSON.stringify(await exportBackup(db));
    const other = new NeuroDB(`solo-${n++}`);
    await importBackup(other, parseBackup(text));
    for (const table of ['sfsProfile', 'sfsSessions', 'sfsPrograms', 'sfsTests', 'sfsCycles'] as const) expect(await other[table].toArray(), table).toEqual(await db[table].toArray());
    await resetStatistics(other);
    expect(await other.sfsSessions.count()).toBe(0);
    expect(await other.sfsPrograms.count()).toBe(2);
    expect(await getProfile(other)).toMatchObject({ position: 'striker', levels: { 'game-flow': from(1) } });
  });
  it('reads a backup made before the simulator and refuses unsafe numbers', async () => {
    await saveSoloProfile(db, {}, t0, true);
    const b = await exportBackup(db) as unknown as { version: number; data: Record<string, unknown[]> } & Record<string, unknown>;
    const key = 'version' in b ? 'version' : 'dbVersion';
    const old = structuredClone(b);
    (old as Record<string, unknown>)[key] = 5;
    for (const k of Object.keys(old.data)) if (k.startsWith('sfs')) delete old.data[k];
    expect(parseBackup(JSON.stringify(old)).data.sfsSessions).toEqual([]);
    const bad = structuredClone(b);
    (bad.data.sfsProfile![0] as { space: { moveMs: number } }).space.moveMs = 50;
    expect(() => parseBackup(JSON.stringify(bad))).toThrow();
    expect(validSoloProfile(defaultSoloProfile())).toBe(true);
  });
});

describe('statistics', () => {
  const session = (at: number, x: Partial<SimulationFeedback>, level: LevelState['level'] = 1) => ({ id: String(at), at, day: `2026-12-${10 + at}`, version: 1, mode: 'scenario', space: 'standard', ms: 1, xp: 1, items: [{ scenario: 'pressure-escape', level, auto: true, settings: defaultSettings(), state: startState(level), rounds: [round(x)], decision: make() }] }) as never;
  it('draws one level per chart, from own ratings only', () => {
    const rows = rowsOf([session(2, { decisions: 3 }), session(1, { decisions: 1 }), session(3, { decisions: null }), session(4, {}, 2)]);
    expect(trend(rows, 'pressure-escape', 1, 'decisions').map((p) => p.value)).toEqual([2, 4]);
  });
  it('needs a repeated problem for a hint and a rested day for new scenarios', () => {
    const rows = rowsOf([1, 2, 3].map((i) => session(i, { problem: 'late' })));
    expect(hintOf(rows, '2026-12-14')).toBe('late');
    expect(hintOf(rows.slice(1), '2026-12-14')).toBeNull();
    const profile = defaultSoloProfile();
    const free = { level: 'free', reasons: [], matchTo: null } as never;
    expect(nextTraining({ profile, rows: [], tests: [], load: free })).toEqual({ kind: 'assess' });
    expect(nextTraining({ profile, rows, tests: [], load: free })).toMatchObject({ kind: 'scenarios', why: 'new' });
    expect(nextTraining({ profile, rows, tests: [], load: { level: 'light' } as never })).toEqual({ kind: 'ready', id: 'low-load' });
    expect(levelShare(from(1))).toBe(0);
    expect(levelShare(from(5, 2))).toBe(100);
    expect(weakScenarios(profile, rows).at(-1)).toBe('pressure-escape');
  });
});

describe('texts and sources', () => {
  it('have an answer, a source and a label for everything', () => {
    for (const s of [scienceUk, scienceEn]) expect(s.answers).toHaveLength(ANSWERS.length);
    for (const id of SCENARIO_IDS) expect(BASIS[id].sources.every((k) => SOURCES[k])).toBe(true);
    for (const [, doi, pmid] of Object.values(SOURCES)) {
      if (doi) expect(doi).toMatch(/^10\.\d{4,}\//);
      if (pmid) expect(pmid).toMatch(/^\d+$/);
    }
  });
  it('promise nothing the phone cannot know', () => {
    const all = JSON.stringify([uk, en], (_, v) => (typeof v === 'function' ? undefined : v));
    expect(all).not.toMatch(/\bxG\b|\bxT\b|[Тт]и обіграв|[Yy]ou beat|футбольний IQ/);
    expect(uk.sciencePage.medical).toContain('не гарантує');
  });
});
