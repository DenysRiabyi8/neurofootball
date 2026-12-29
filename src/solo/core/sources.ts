import { SOURCES as REACTIVE } from '@/reactive/core/sources';
import type { EvidenceLabel, ScenarioId } from './types';

/** Citation, DOI, PMID. Every record was checked in PubMed or Crossref. */
export const SOURCES = {
  ...REACTIVE,
  jordet2020: ['Jordet G et al. Scanning, Contextual Factors, and Association With Performance in English Premier League Footballers. Front Psychol, 2020', '10.3389/fpsyg.2020.553813', '33123039'],
  mcguckian2018: ["McGuckian TB et al. Don't Turn Blind! The Relationship Between Exploration Before Ball Possession and On-Ball Performance in Association Football. Front Psychol, 2018", '10.3389/fpsyg.2018.02520', '30618946'],
  mcguckian2020: ['McGuckian TB et al. Constraints on visual exploration of youth football players during 11v11 match-play: The influence of playing role, pitch position and phase of play. J Sports Sci, 2020', '10.1080/02640414.2020.1723375', '32009533'],
  aksum2021: ['Aksum KM et al. Scanning activity in elite youth football players. J Sports Sci, 2021', '10.1080/02640414.2021.1935115', '34078235'],
  caso2025: ['Caso S et al. No evidence that visual exploratory activity distinguishes the super elite from elite football players. Sci Med Footb, 2025', '10.1080/24733938.2024.2325139', '38451112'],
  bergmann2021: ['Bergmann F et al. Perceptual-Motor and Perceptual-Cognitive Skill Acquisition in Soccer: A Systematic Review on the Influence of Practice Design and Coaching Behavior. Front Psychol, 2021', '10.3389/fpsyg.2021.772201', '34925173'],
  bromilow2025: ['Bromilow L et al. The Effectiveness of Linear and Nonlinear Pedagogical Approaches in Team-Invasion Ball Sports: A Systematic Review. Sports Med Open, 2025', '10.1186/s40798-025-00893-y', '40759833'],
  chow2021: ['Chow JY et al. The Role of Nonlinear Pedagogy in Supporting the Design of Modified Games in Junior Sports. Front Psychol, 2021', '10.3389/fpsyg.2021.744814', '34777136'],
  otte2019: ['Otte FW et al. Skill Training Periodization in “Specialist” Sports Coaching: An Introduction of the “PoST” Framework for Skill Development. Front Sports Act Living, 2019', '10.3389/fspor.2019.00061', '33344984'],
  newell1986: ['Newell KM. Constraints on the Development of Coordination. In: Motor Development in Children, 1986', '10.1007/978-94-009-4460-2_19', null],
  schollhorn2012: ['Schöllhorn WI et al. The Nonlinear Nature of Learning: A Differential Learning Approach. Open Sports Sci J, 2012', '10.2174/1875399x01205010100', null],
  santos2018: ['Santos S et al. Differential Learning as a Key Training Approach to Improve Creative and Tactical Behavior in Soccer. Res Q Exerc Sport, 2018', '10.1080/02701367.2017.1412063', '29351500'],
  tassignon2021: ['Tassignon B et al. An Exploratory Meta-Analytic Review on the Empirical Evidence of Differential Learning as an Enhanced Motor Learning Method. Front Psychol, 2021', '10.3389/fpsyg.2021.533033', null],
  chua2021: ['Chua LK et al. Superiority of external attentional focus for motor performance and learning: Systematic reviews and meta-analyses. Psychol Bull, 2021', '10.1037/bul0000335', '34843301'],
  mckay2024: ['McKay B et al. Reporting bias, not external focus: A robust Bayesian meta-analysis and systematic review of the external focus of attention literature. Psychol Bull, 2024', '10.1037/bul0000451', '39480294'],
  araujo2017: ['Araújo D et al. Ecological cognition: expert decision-making behaviour in sport. Int Rev Sport Exerc Psychol, 2017', '10.1080/1750984x.2017.1349826', null],
  myszka2023: ['Myszka S et al. (Re)conceptualizing movement behavior in sport as a problem-solving activity. Front Sports Act Living, 2023', '10.3389/fspor.2023.1130131', '37346385'],
  headrick2012: ['Headrick J et al. Proximity-to-goal as a constraint on patterns of behaviour in attacker–defender dyads in team games. J Sports Sci, 2012', '10.1080/02640414.2011.640706', '22176036'],
  vilar2014: ['Vilar L et al. Coordination tendencies are shaped by attacker and defender interactions with the goal and the ball in futsal. Hum Mov Sci, 2014', '10.1016/j.humov.2013.08.012', null],
  oonk2025: ['Oonk GA et al. The interaction between attacker and environment predicts successfulness in one-on-one dribbles in male elite football. J Sports Sci, 2025', '10.1080/02640414.2025.2555117', '40990856'],
  vogelbein2014: ['Vogelbein M et al. Defensive transition in soccer: are prompt possession regains a measure of success? A quantitative analysis of German Fußball-Bundesliga 2010/2011. J Sports Sci, 2014', '10.1080/02640414.2013.879671', '24506111'],
  eusebio2024: ['Eusebio P et al. An analysis of transition-resulted goal scoring patterns in football leagues: a comparison of the first 5 rounds and the last 5 rounds prior midway of the season. BMC Sports Sci Med Rehabil, 2024', '10.1186/s13102-024-00854-0', '38431659'],
  lago2009: ['Lago C. The influence of match location, quality of opposition, and match status on possession strategies in professional association football. J Sports Sci, 2009', '10.1080/02640410903131681', null],
  taylor2008: ['Taylor JB et al. The influence of match location, quality of opposition, and match status on technical performance in professional association football. J Sports Sci, 2008', '10.1080/02640410701836887', null],
  konefal2019: ['Konefał M et al. What Frequency of Technical Activity Is Needed to Improve Results? New Approach to Analysis of Match Status in Professional Soccer. Int J Environ Res Public Health, 2019', '10.3390/ijerph16122233', '31242550'],
  low2021: ['Low WR et al. Pressure training for performance domains: A meta-analysis. Sport Exerc Perform Psychol, 2021', '10.1037/spy0000202', null],
  decarli2022: ['De Carli A et al. Anterior cruciate ligament injury in elite football players: video analysis of 128 cases. J Sports Med Phys Fitness, 2022', '10.23736/S0022-4707.21.11230-7', '34080810'],
  montuori2019: ['Montuori S et al. Executive functioning profiles in elite volleyball athletes: Preliminary results by a sport-specific task switching protocol. Hum Mov Sci, 2019', '10.1016/j.humov.2018.11.011', '30503984'],
} as const satisfies Record<string, readonly [string, string, string | null]>;
export type SourceId = keyof typeof SOURCES;

/** The texts are in text/science, in the same order. */
export const ANSWERS: { label: EvidenceLabel; sources: SourceId[] }[] = [
  { label: 'evidence', sources: ['bergmann2021', 'bromilow2025', 'chow2021', 'pinder2011', 'renshaw2010', 'otte2019'] },
  { label: 'evidence', sources: ['jordet2020', 'mcguckian2018', 'mcguckian2020', 'aksum2021', 'caso2025'] },
  { label: 'theory', sources: ['czyz2024r', 'czyz2024t', 'schollhorn2012', 'santos2018', 'tassignon2021'] },
  { label: 'evidence', sources: ['chua2021', 'mckay2024'] },
  { label: 'theory', sources: ['lago2009', 'taylor2008', 'konefal2019'] },
  { label: 'evidence', sources: ['decarli2022', 'giesche2021', 'xu2025'] },
];
/** No scenario was tested in a trial, so none of them carries the strongest label. */
export const BASIS: Record<ScenarioId, { label: EvidenceLabel; sources: SourceId[] }> = {
  'pressure-escape': { label: 'theory', sources: ['headrick2012', 'vilar2014', 'araujo2017', 'low2021', 'travassos2013'] },
  'tempo-control': { label: 'design', sources: ['oonk2025', 'newell1986', 'myszka2023'] },
  'protect-progress': { label: 'theory', sources: ['araujo2006', 'araujo2017', 'pinder2011', 'renshaw2010'] },
  'opportunity-window': { label: 'theory', sources: ['oonk2025', 'headrick2012', 'jordet2020', 'araujo2017'] },
  'risk-reward': { label: 'design', sources: ['lago2009', 'taylor2008', 'konefal2019'] },
  'transition-play': { label: 'theory', sources: ['vogelbein2014', 'eusebio2024', 'montuori2019', 'decarli2022'] },
  'game-flow': { label: 'design', sources: ['pinder2011', 'renshaw2019', 'bergmann2021', 'czyz2024t', 'smith2016d'] },
};
