import type { Level } from '@/types';

/**
 * Every difficulty parameter of the app: 15 exercises x 5 levels.
 * Times are in milliseconds, `every` is the interval between signal onsets.
 */
type Range = readonly [number, number];
type Levels<C> = Record<Level, C>;

export interface ScanNumbersCfg { digits: number; showMs: number; every: Range; scatter: boolean }
export interface ScanColorsCfg { colors: number; showMs: number; every: Range; remapEveryMs: Range | null }
export interface ScanDirectionCfg { dirs: 2 | 4 | 8; sequence: number; inverse: boolean; showMs: number; every: Range }
export interface ScanMemoryCfg { length: number; reverse: boolean; mixed: boolean; showMs: number; every: Range }
export interface BallMathCfg { ops: 'add10' | 'addSub20' | 'mulSub' | 'twoOps' | 'mixed'; showMs: number; workMs: number; limitMs: number | null }
export interface BallMemoryCfg { length: number; workMs: number; reverse: boolean; showMs: number }
export interface BallDecisionCfg { actions: number; combo: boolean; coded: boolean; showMs: number; every: Range }
export interface RuleSwitchingCfg { signals: 2 | 3 | 4; ruleSets: 2 | 3; switchEveryMs: Range | null; cued: boolean; showMs: number; every: Range }
export interface MotCfg { objects: number; targets: number; moveMs: number; speed: number }
export interface FootballTrackingCfg { players: number; targets: number; ball: boolean; freePartner: boolean; moveMs: number; speed: number }
export interface PeripheralCfg { items: number; centre: boolean; showMs: number; distance: number }
export interface ReactionTouchCfg { targets: number; varied: boolean; moving: boolean; decoys: number; delay: Range; windowMs: number; goodRt: number }
export interface GoNoGoCfg { rule: 'single' | 'multi' | 'combo' | 'dynamic'; noGoShare: number; windowMs: number; delay: Range; ballEvery: Range; ballShowMs: number; goodRt: number }
export interface ChoiceCfg { options: 2 | 3 | 4 | 6; conflict: boolean; windowMs: number; delay: Range; ballEvery: Range; ballShowMs: number; goodRt: number }
export interface AudioVisualCfg {
  visuals: number; tones: number; order: 'alternate' | 'random'; simultaneous: boolean; priority: boolean;
  windowMs: number; delay: Range; ballEvery: Range; ballShowMs: number; goodRt: number;
}

export interface LevelTable {
  'scan-numbers': ScanNumbersCfg;
  'scan-colors': ScanColorsCfg;
  'scan-direction': ScanDirectionCfg;
  'scan-memory': ScanMemoryCfg;
  'ball-math': BallMathCfg;
  'ball-memory': BallMemoryCfg;
  'ball-decision': BallDecisionCfg;
  'rule-switching': RuleSwitchingCfg;
  'multiple-object-tracking': MotCfg;
  'football-tracking': FootballTrackingCfg;
  'peripheral-vision': PeripheralCfg;
  'reaction-touch': ReactionTouchCfg;
  'go-no-go': GoNoGoCfg;
  'choice-reaction': ChoiceCfg;
  'audio-visual-reaction': AudioVisualCfg;
}

export const LEVEL_CONFIG: { [K in keyof LevelTable]: Levels<LevelTable[K]> } = {
  'scan-numbers': {
    1: { digits: 1, showMs: 2000, every: [5000, 7000], scatter: false },
    2: { digits: 1, showMs: 1500, every: [4000, 6000], scatter: false },
    3: { digits: 2, showMs: 1200, every: [3000, 5000], scatter: false },
    4: { digits: 3, showMs: 900, every: [2000, 4000], scatter: false },
    5: { digits: 3, showMs: 700, every: [2000, 3500], scatter: true },
  },
  'scan-colors': {
    1: { colors: 2, showMs: 2000, every: [5000, 7000], remapEveryMs: null },
    2: { colors: 3, showMs: 1700, every: [4500, 6500], remapEveryMs: null },
    3: { colors: 4, showMs: 1400, every: [4000, 6000], remapEveryMs: null },
    4: { colors: 5, showMs: 1000, every: [3000, 4500], remapEveryMs: null },
    5: { colors: 5, showMs: 1000, every: [3000, 4500], remapEveryMs: [18000, 26000] },
  },
  'scan-direction': {
    1: { dirs: 2, sequence: 1, inverse: false, showMs: 1800, every: [4500, 6500] },
    2: { dirs: 4, sequence: 1, inverse: false, showMs: 1500, every: [4000, 6000] },
    3: { dirs: 8, sequence: 1, inverse: false, showMs: 1300, every: [3500, 5500] },
    4: { dirs: 4, sequence: 2, inverse: false, showMs: 1300, every: [4500, 6500] },
    5: { dirs: 4, sequence: 1, inverse: true, showMs: 1100, every: [3500, 5000] },
  },
  'scan-memory': {
    1: { length: 2, reverse: false, mixed: false, showMs: 1600, every: [4000, 5500] },
    2: { length: 3, reverse: false, mixed: false, showMs: 1500, every: [4000, 5500] },
    3: { length: 4, reverse: false, mixed: false, showMs: 1300, every: [3500, 5000] },
    4: { length: 5, reverse: true, mixed: false, showMs: 1200, every: [3500, 5000] },
    5: { length: 5, reverse: false, mixed: true, showMs: 1100, every: [3000, 4500] },
  },
  'ball-math': {
    1: { ops: 'add10', showMs: 4000, workMs: 5000, limitMs: null },
    2: { ops: 'addSub20', showMs: 4000, workMs: 5000, limitMs: null },
    3: { ops: 'mulSub', showMs: 4000, workMs: 6000, limitMs: null },
    4: { ops: 'twoOps', showMs: 4500, workMs: 7000, limitMs: null },
    5: { ops: 'mixed', showMs: 3500, workMs: 5000, limitMs: 6000 },
  },
  'ball-memory': {
    1: { length: 2, workMs: 10000, reverse: false, showMs: 2500 },
    2: { length: 3, workMs: 15000, reverse: false, showMs: 3000 },
    3: { length: 4, workMs: 20000, reverse: false, showMs: 3500 },
    4: { length: 5, workMs: 25000, reverse: false, showMs: 4000 },
    5: { length: 6, workMs: 30000, reverse: true, showMs: 4500 },
  },
  'ball-decision': {
    1: { actions: 2, combo: false, coded: false, showMs: 2000, every: [5000, 7000] },
    2: { actions: 3, combo: false, coded: false, showMs: 1700, every: [4500, 6500] },
    3: { actions: 4, combo: false, coded: false, showMs: 1400, every: [4000, 6000] },
    4: { actions: 4, combo: true, coded: false, showMs: 1700, every: [5000, 7000] },
    5: { actions: 4, combo: false, coded: true, showMs: 1300, every: [4000, 6000] },
  },
  'rule-switching': {
    1: { signals: 2, ruleSets: 2, switchEveryMs: [30000, 30000], cued: false, showMs: 1800, every: [4500, 6000] },
    2: { signals: 2, ruleSets: 2, switchEveryMs: [15000, 25000], cued: false, showMs: 1600, every: [4000, 5500] },
    3: { signals: 3, ruleSets: 2, switchEveryMs: [12000, 28000], cued: false, showMs: 1400, every: [3500, 5000] },
    4: { signals: 4, ruleSets: 3, switchEveryMs: [12000, 24000], cued: false, showMs: 1300, every: [3500, 5000] },
    5: { signals: 4, ruleSets: 2, switchEveryMs: null, cued: true, showMs: 1300, every: [3500, 5000] },
  },
  'multiple-object-tracking': {
    1: { objects: 6, targets: 2, moveMs: 5000, speed: 170 },
    2: { objects: 8, targets: 3, moveMs: 7000, speed: 195 },
    3: { objects: 8, targets: 4, moveMs: 8000, speed: 220 },
    4: { objects: 10, targets: 4, moveMs: 10000, speed: 245 },
    5: { objects: 12, targets: 5, moveMs: 12000, speed: 270 },
  },
  'football-tracking': {
    1: { players: 6, targets: 2, ball: false, freePartner: false, moveMs: 6000, speed: 150 },
    2: { players: 8, targets: 3, ball: false, freePartner: false, moveMs: 7000, speed: 170 },
    3: { players: 10, targets: 3, ball: true, freePartner: false, moveMs: 8000, speed: 185 },
    4: { players: 10, targets: 4, ball: true, freePartner: false, moveMs: 10000, speed: 200 },
    5: { players: 8, targets: 4, ball: true, freePartner: true, moveMs: 9000, speed: 190 },
  },
  'peripheral-vision': {
    1: { items: 1, centre: false, showMs: 1500, distance: 0.55 },
    2: { items: 1, centre: false, showMs: 1000, distance: 0.85 },
    3: { items: 2, centre: false, showMs: 800, distance: 0.85 },
    4: { items: 2, centre: true, showMs: 600, distance: 0.85 },
    5: { items: 3, centre: true, showMs: 400, distance: 0.9 },
  },
  'reaction-touch': {
    1: { targets: 4, varied: false, moving: false, decoys: 0, delay: [900, 2400], windowMs: 1800, goodRt: 650 },
    2: { targets: 6, varied: false, moving: false, decoys: 0, delay: [900, 2400], windowMs: 1500, goodRt: 600 },
    3: { targets: 9, varied: false, moving: false, decoys: 0, delay: [800, 2200], windowMs: 1300, goodRt: 580 },
    4: { targets: 6, varied: true, moving: false, decoys: 0, delay: [800, 2200], windowMs: 1200, goodRt: 560 },
    5: { targets: 6, varied: true, moving: true, decoys: 0.3, delay: [700, 2000], windowMs: 1200, goodRt: 600 },
  },
  'go-no-go': {
    1: { rule: 'single', noGoShare: 0.3, windowMs: 1400, delay: [900, 1900], ballEvery: [4000, 6000], ballShowMs: 1600, goodRt: 520 },
    2: { rule: 'single', noGoShare: 0.3, windowMs: 850, delay: [700, 1500], ballEvery: [3000, 4500], ballShowMs: 1200, goodRt: 450 },
    3: { rule: 'multi', noGoShare: 0.35, windowMs: 900, delay: [700, 1500], ballEvery: [3000, 4500], ballShowMs: 1200, goodRt: 500 },
    4: { rule: 'combo', noGoShare: 0.4, windowMs: 1000, delay: [700, 1500], ballEvery: [3000, 4500], ballShowMs: 1200, goodRt: 580 },
    5: { rule: 'dynamic', noGoShare: 0.4, windowMs: 1000, delay: [700, 1500], ballEvery: [3000, 4500], ballShowMs: 1100, goodRt: 580 },
  },
  'choice-reaction': {
    1: { options: 2, conflict: false, windowMs: 2500, delay: [800, 1800], ballEvery: [4500, 6500], ballShowMs: 1600, goodRt: 750 },
    2: { options: 3, conflict: false, windowMs: 2300, delay: [800, 1800], ballEvery: [4000, 6000], ballShowMs: 1500, goodRt: 850 },
    3: { options: 4, conflict: false, windowMs: 2100, delay: [700, 1700], ballEvery: [4000, 5500], ballShowMs: 1300, goodRt: 950 },
    4: { options: 6, conflict: false, windowMs: 2100, delay: [700, 1700], ballEvery: [3500, 5000], ballShowMs: 1200, goodRt: 1100 },
    5: { options: 3, conflict: true, windowMs: 2300, delay: [700, 1700], ballEvery: [4000, 5500], ballShowMs: 1400, goodRt: 1200 },
  },
  'audio-visual-reaction': {
    1: { visuals: 0, tones: 2, order: 'random', simultaneous: false, priority: false, windowMs: 2500, delay: [1000, 2200], ballEvery: [4500, 6500], ballShowMs: 1600, goodRt: 800 },
    2: { visuals: 2, tones: 2, order: 'alternate', simultaneous: false, priority: false, windowMs: 2300, delay: [1000, 2000], ballEvery: [4000, 6000], ballShowMs: 1500, goodRt: 900 },
    3: { visuals: 2, tones: 3, order: 'random', simultaneous: false, priority: false, windowMs: 2300, delay: [800, 2200], ballEvery: [3500, 5500], ballShowMs: 1400, goodRt: 1000 },
    4: { visuals: 2, tones: 2, order: 'random', simultaneous: true, priority: false, windowMs: 3500, delay: [1000, 2200], ballEvery: [5000, 7000], ballShowMs: 1500, goodRt: 1700 },
    5: { visuals: 2, tones: 2, order: 'random', simultaneous: true, priority: true, windowMs: 2500, delay: [900, 2000], ballEvery: [4500, 6000], ballShowMs: 1400, goodRt: 1200 },
  },
};

/** The beep comes slightly earlier than the picture, so there is time to turn the head. */
export const SCAN_CUE_LEAD_MS = 350;

export const levelConfig = <K extends keyof LevelTable>(id: K, level: Level): LevelTable[K] => LEVEL_CONFIG[id][level];
