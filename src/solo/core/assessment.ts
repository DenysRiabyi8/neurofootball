import { defaultSettings, everyScenario } from './defaults';
import { LIMITS } from './progression';
import type { Experience, Level, SimulationFeedback, SimulationItem, SoloFootballAssessment, SoloFootballAssessmentResult } from './types';
import { SCENARIO_IDS } from './types';

/** Changes with the protocol. Only tests of one version are compared. */
export const ASSESSMENT: SoloFootballAssessment = { version: 1, level: 2, roundSec: 45, familiarSec: 20 };
const TOP: Record<Experience, Level> = { new: 2, some: 3, regular: 3 };

/** Position and own settings stay out, so a retest has the same conditions. */
export const assessmentItems = (): SimulationItem[] => SCENARIO_IDS.map((scenario) => ({ scenario, level: ASSESSMENT.level, auto: false, settings: { ...defaultSettings(), roundSec: ASSESSMENT.roundSec, rounds: 1, restSec: 25 } }));

/** A starting point for the training. Nobody has validated it as a test of football intelligence. */
export function levelFrom(self: SimulationFeedback | undefined, experience: Experience): Level {
  if (!self || (self.decisions === null && self.control === null)) return 1;
  const decisions = self.decisions ?? 2;
  const control = self.control ?? 3;
  if (decisions <= LIMITS.lowDecisions || control <= LIMITS.lowControl) return 1;
  const easy = decisions >= LIMITS.goodDecisions && control >= LIMITS.goodControl && (self.cognitive ?? 3) <= 3 && (self.physical ?? 3) <= 3;
  return Math.min(easy ? 3 : 2, TOP[experience]) as Level;
}
export const levelsFrom = (blocks: SoloFootballAssessmentResult['blocks'], experience: Experience) => everyScenario((id) => levelFrom(blocks.find((b) => b.scenario === id)?.round.self, experience));

/** An earlier test with the same protocol, space and position on the pitch. */
export const comparable = (t: SoloFootballAssessmentResult, all: SoloFootballAssessmentResult[]) =>
  all.filter((x) => x.at < t.at && x.version === t.version && x.space === t.space && Math.abs(x.moveMs - t.moveMs) <= 300).sort((a, b) => b.at - a.at)[0] ?? null;
