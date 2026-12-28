import type { Cue } from '@/engine/views';
import { masFromSixMinutes, masFromTrial, masFromVameval, TURN_SEC, toMs } from './formulas';
import type { SourceId } from './sources';
import type { AerobicTest, Evidence, Fitness, Reference, TestId, TestInput } from './types';

/** One sound of a test. `at` is in milliseconds from the start. */
export interface Beep { at: number; cue: Cue; stage: number; phase: 'run' | 'rest'; line?: 'A' | 'B' | 'C' }
export interface Stage {
  /** Seconds from the start of the test. */
  start: number;
  runSec: number;
  restSec: number;
  speed: number;
  metres: number;
  /** Total distance when the stage is completed. */
  total: number;
  label: string;
  startLine?: 'A' | 'B' | 'C';
}
export interface Script { stages: Stage[]; beeps: Beep[] }

export interface TestDef {
  id: TestId;
  gives: Exclude<Reference, 'rpe'> | null;
  mode: 'beeps' | 'timer' | 'stopwatch';
  minutes: number;
  /** Typical error in percent, or null when no value for this test was found. */
  error: number | null;
  sources: SourceId[];
  evidence: Evidence;
}

export const TESTS: Record<TestId, TestDef> = {
  ift: { id: 'ift', gives: 'vift', mode: 'beeps', minutes: 20, error: 2.5, sources: ['buchheit2008', 'buchheit2009', 'rabbani2014', 'bok2021', 'nsca2011'], evidence: 'study' },
  yoyo1: { id: 'yoyo1', gives: null, mode: 'beeps', minutes: 20, error: 4.9, sources: ['krustrup2003', 'bangsbo2008', 'schmitz2018'], evidence: 'study' },
  yoyo2: { id: 'yoyo2', gives: null, mode: 'beeps', minutes: 12, error: 9.6, sources: ['krustrup2006', 'bangsbo2008', 'schmitz2018'], evidence: 'study' },
  six: { id: 'six', gives: 'mas', mode: 'timer', minutes: 6, error: 2.7, sources: ['huerta2020', 'billat1996', 'thron2024'], evidence: 'study' },
  mas: { id: 'mas', gives: 'mas', mode: 'stopwatch', minutes: 8, error: null, sources: ['bellenger2015', 'thron2024'], evidence: 'study' },
  vameval: { id: 'vameval', gives: 'mas', mode: 'beeps', minutes: 17, error: 3.5, sources: ['bok2021', 'carminatti2013', 'kuipers1985', 'thron2024'], evidence: 'study' },
};

const ms = (sec: number) => Math.round(sec * 1000);
const LINES = ['A', 'B', 'C'] as const;
const lineAt = (metres: number) => LINES[Math.round(metres / 20)]!;

/** 30 s of shuttles on a 40 m course, 15 s of walking. Lines A, B and C are 20 m apart. */
export function iftScript(from = 8, to = 25): Script {
  const stages: Stage[] = [];
  const beeps: Beep[] = [];
  let line = 0;
  let dir = 1;
  let total = 0;
  for (let i = 0; from + i * 0.5 <= to; i++) {
    const speed = from + i * 0.5;
    const v = toMs(speed);
    const start = i * 45;
    const startLine = lineAt(line);
    beeps.push({ at: ms(start), cue: 'go', stage: i, phase: 'run', line: startLine });
    let t = 0;
    let pos = line;
    let metres = 0;
    for (;;) {
      if (pos === 0) dir = 1;
      if (pos === 40) dir = -1;
      const turning = metres > 0 && (pos === 0 || pos === 40) ? TURN_SEC : 0;
      const arrive = t + turning + 20 / v;
      if (arrive > 30 + 1e-9) {
        const part = Math.max(0, 30 - t - turning) * v;
        metres += part;
        break;
      }
      t = arrive;
      pos += dir * 20;
      metres += 20;
      if (t < 29.7) beeps.push({ at: ms(start + t), cue: 'count', stage: i, phase: 'run', line: lineAt(pos) });
    }
    // The player walks forward to the next line and starts from there
    const partial = metres % 20;
    line = partial > 1e-6 ? pos + dir * 20 : pos;
    total += metres;
    beeps.push({ at: ms(start + 30), cue: 'double', stage: i, phase: 'rest', line: lineAt(line) });
    stages.push({ start, runSec: 30, restSec: 15, speed, metres, total, label: String(i + 1), startLine });
  }
  return { stages, beeps };
}

/** [speed level, km/h, number of 2 × 20 m runs]. After the table every level has 8 runs and adds 0.5 km/h. */
const YOYO: Record<'yoyo1' | 'yoyo2', [number, number, number][]> = {
  yoyo1: [[5, 10, 1], [9, 12, 1], [11, 13, 2], [12, 13.5, 3], [13, 14, 4]],
  yoyo2: [[11, 13, 1], [15, 15, 1], [17, 16, 2], [18, 16.5, 3], [19, 17, 4]],
};
export function yoyoScript(id: 'yoyo1' | 'yoyo2'): Script {
  const table = [...YOYO[id]];
  while (table.length < 15) {
    const [level, speed] = table.at(-1)!;
    table.push([level + 1, speed + 0.5, 8]);
  }
  const stages: Stage[] = [];
  const beeps: Beep[] = [];
  let start = 0;
  for (const [level, speed, runs] of table) {
    for (let n = 1; n <= runs; n++) {
      const stage = stages.length;
      const runSec = 40 / toMs(speed);
      beeps.push(
        { at: ms(start), cue: 'go', stage, phase: 'run' },
        { at: ms(start + runSec / 2), cue: 'count', stage, phase: 'run' },
        { at: ms(start + runSec), cue: 'double', stage, phase: 'rest' },
      );
      stages.push({ start, runSec, restSec: 10, speed, metres: 40, total: (stage + 1) * 40, label: `${level}.${n}` });
      start += runSec + 10;
    }
  }
  return { stages, beeps };
}

/** Continuous running past cones 20 m apart, 0.5 km/h faster every minute. */
export function vamevalScript(from = 8, to = 24): Script {
  const stages: Stage[] = [];
  const beeps: Beep[] = [{ at: 0, cue: 'go', stage: 0, phase: 'run' }];
  let total = 0;
  let cone = 20;
  for (let i = 0; from + i * 0.5 <= to; i++) {
    const speed = from + i * 0.5;
    const v = toMs(speed);
    if (i) beeps.push({ at: i * 60_000, cue: 'rise', stage: i, phase: 'run' });
    const end = total + v * 60;
    // A cone reached exactly at the change of speed belongs to the change signal
    for (; cone < end - 1e-6; cone += 20) beeps.push({ at: ms(i * 60 + (cone - total) / v), cue: 'count', stage: i, phase: 'run' });
    if (Math.abs(cone - end) < 1e-6) cone += 20;
    total = end;
    stages.push({ start: i * 60, runSec: 60, restSec: 0, speed, metres: v * 60, total, label: String(i + 1) });
  }
  return { stages, beeps };
}

export const testScript = (id: TestId, from?: number): Script | null =>
  id === 'ift' ? iftScript(from) : id === 'vameval' ? vamevalScript(from) : id === 'yoyo1' || id === 'yoyo2' ? yoyoScript(id) : null;

/** Seconds since the start → what the runner has completed. */
export function progressAt(script: Script, sec: number) {
  let done = 0;
  while (done < script.stages.length && sec >= script.stages[done]!.start + script.stages[done]!.runSec) done++;
  const current = script.stages.findLast((s) => sec >= s.start) ?? script.stages[0]!;
  return { completed: done, current, into: sec - current.start, resting: sec - current.start >= current.runSec };
}

/** Impossible values are typing mistakes, not records. */
export function scoreTest(id: TestId, input: TestInput): Pick<AerobicTest, 'value' | 'mas' | 'vift'> | null {
  const { stage = 0, extraSec = 0, metres = 0, seconds = 0 } = input;
  const mas = (v: number | null) => (v !== null && v >= 6 && v <= 26 ? { value: v, mas: v, vift: null } : null);
  switch (id) {
    case 'ift': return stage >= 8 && stage <= 25 ? { value: stage, mas: null, vift: stage } : null;
    case 'vameval': return stage >= 8 ? mas(masFromVameval(stage, extraSec)) : null;
    case 'six': return mas(masFromSixMinutes(metres));
    case 'mas': return mas(masFromTrial(metres, seconds));
    default: return metres >= 40 && metres <= 3640 && metres % 40 === 0 ? { value: metres, mas: null, vift: null } : null;
  }
}

export function currentFitness(tests: AerobicTest[], profileHr: number | null, estimatedHr: number | null): Fitness {
  const byDate = [...tests].sort((a, b) => b.at - a.at);
  const mas = byDate.find((x) => x.mas !== null);
  const vift = byDate.find((x) => x.vift !== null);
  const measured = Math.max(profileHr ?? 0, ...tests.map((x) => x.hrMax ?? 0)) || null;
  return {
    mas: mas?.mas ?? null, masDay: mas?.day ?? null, vift: vift?.vift ?? null, viftDay: vift?.day ?? null,
    hrMax: measured ?? estimatedHr, hrEstimated: measured === null && estimatedHr !== null,
  };
}

export type Change = { percent: number; verdict: 'better' | 'worse' | 'noise' | 'unknown' };
/** A change smaller than the typical error of the test is not called progress. */
export function compareTests(now: AerobicTest, before: AerobicTest): Change {
  const percent = Number((((now.value - before.value) / before.value) * 100).toFixed(1));
  const { error } = TESTS[now.testId];
  if (error === null) return { percent, verdict: 'unknown' };
  return { percent, verdict: Math.abs(percent) <= error ? 'noise' : percent > 0 ? 'better' : 'worse' };
}
