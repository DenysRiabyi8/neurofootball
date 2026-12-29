import { SOURCES as AEROBIC } from '@/aerobic/core/sources';
import { SOURCES as STRENGTH } from '@/strength/core/sources';
import type { Evidence } from '@/aerobic/core/types';

/** Titles, DOI and PMID come from PubMed records. For these entries only abstracts were read. */
const OWN = {
  steele2023: ["Steele J et al. Long-Term Time-Course of Strength Adaptation to Minimal Dose Resistance Training Through Retrospective Longitudinal Growth Modeling. Res Q Exerc Sport, 2023", "10.1080/02701367.2022.2070592", '35591809'],
  latella2020: ["Latella C et al. Long-Term Strength Adaptation: A 15-Year Analysis of Powerlifting Athletes. J Strength Cond Res, 2020", "10.1519/JSC.0000000000003657", '32865942'],
  pelland2026: ["Pelland JC et al. The Resistance Training Dose Response: Meta-Regressions Exploring the Effects of Weekly Volume and Frequency on Muscle Hypertrophy and Strength Gains. Sports Med, 2026", "10.1007/s40279-025-02344-w", '41343037'],
  moran2017: ["Morán-Navarro R et al. Time course of recovery following resistance training leading or not to failure. Eur J Appl Physiol, 2017", "10.1007/s00421-017-3725-7", '28965198'],
  vieira2022: ["Vieira JG et al. Effects of Resistance Training to Muscle Failure on Acute Fatigue: A Systematic Review and Meta-Analysis. Sports Med, 2022", "10.1007/s40279-021-01602-x", '34881412'],
  thomas2018: ["Thomas K et al. Neuromuscular Fatigue and Recovery after Heavy Resistance, Jump, and Sprint Training. Med Sci Sports Exerc, 2018", "10.1249/MSS.0000000000001733", '30067591'],
  pareja2019: ["Pareja-Blanco F et al. Time Course of Recovery Following Resistance Exercise with Different Loading Magnitudes and Velocity Loss in the Set. Sports (Basel), 2019", "10.3390/sports7030059", '30836680'],
  belcher2019: ["Belcher DJ et al. Time course of recovery is similar for the back squat, bench press, and deadlift in well-trained males. Appl Physiol Nutr Metab, 2019", "10.1139/apnm-2019-0004", '30779596'],
  damas2016: ["Damas F et al. Resistance training-induced changes in integrated myofibrillar protein synthesis are related to hypertrophy only after attenuation of muscle damage. J Physiol, 2016", "10.1113/JP272472", '27219125'],
  bosquet2013: ["Bosquet L et al. Effect of training cessation on muscular performance: a meta-analysis. Scand J Med Sci Sports, 2013", "10.1111/sms.12047", '23347054'],
  halonen2024: ["Halonen EJ et al. Does Taking a Break Matter-Adaptations in Muscle Strength and Size Between Continuous and Periodic Resistance Training. Scand J Med Sci Sports, 2024", "10.1111/sms.14739", '39364857'],
  plotkin2022: ["Plotkin D et al. Progressive overload without progressing load? The effects of load or repetition progression on muscular adaptations. PeerJ, 2022", "10.7717/peerj.14142", '36199287'],
  huang2025: ["Huang Z et al. Autoregulated resistance training for maximal strength enhancement: A systematic review and network meta-analysis. J Exerc Sci Fit, 2025", "10.1016/j.jesf.2025.07.006", '40791980'],
  greig2020: ["Greig L et al. Autoregulation in Resistance Training: Addressing the Inconsistencies. Sports Med, 2020", "10.1007/s40279-020-01330-8", '32813181'],
  hubal2005: ["Hubal MJ et al. Variability in muscle size and strength gain after unilateral resistance training. Med Sci Sports Exerc, 2005", "https://pubmed.ncbi.nlm.nih.gov/15947721/", '15947721'],
  atkinson2015: ["Atkinson G, Batterham AM. True and false interindividual differences in the physiological response to an intervention. Exp Physiol, 2015", "10.1113/EP085070", '25823596'],
  refalo2022: ["Refalo MC et al. Towards an improved understanding of proximity-to-failure in resistance training and its influence on skeletal muscle hypertrophy, neuromuscular fatigue, muscle damage, and perceived discomfort: A scoping review. J Sports Sci, 2022", "10.1080/02640414.2022.2080165", '35658845'],
  riegel1981: ["Riegel PS. Athletic records and human endurance. Am Sci, 1981", "https://pubmed.ncbi.nlm.nih.gov/7235349/", '7235349'],
  vickers2016: ["Vickers AJ, Vertosick EA. An empirical study of race times in recreational endurance runners. BMC Sports Sci Med Rehabil, 2016", "10.1186/s13102-016-0052-y", '27570626'],
  smyth2020: ["Smyth B, Muniz-Pumares D. Calculation of Critical Speed from Raw Training Data in Recreational Marathon Runners. Med Sci Sports Exerc, 2020", "10.1249/MSS.0000000000002412", '32472926'],
  poole2016: ["Poole DC et al. Critical Power: An Important Fatigue Threshold in Exercise Physiology. Med Sci Sports Exerc, 2016", "10.1249/MSS.0000000000000939", '27031742'],
  muniz2019: ["Muniz-Pumares D et al. Methodological Approaches and Related Challenges Associated With the Determination of Critical Power and Curvature Constant. J Strength Cond Res, 2019", "10.1519/JSC.0000000000002977", '30531413'],
  hill1993: ["Hill DW. The critical power concept. A review. Sports Med, 1993", "10.2165/00007256-199316040-00003", '8248682'],
  jones2019: ["Jones AM et al. The maximal metabolic steady state: redefining the 'gold standard'. Physiol Rep, 2019", "10.14814/phy2.14098", '31124324'],
  nimmerichter2017: ["Nimmerichter A et al. Validity of Treadmill-Derived Critical Speed on Predicting 5000-Meter Track-Running Performance. J Strength Cond Res, 2017", "10.1519/JSC.0000000000001529", '27379951'],
  emig2020: ["Emig T, Peltonen J. Human running performance from real-world big data. Nat Commun, 2020", "10.1038/s41467-020-18737-6", '33024098'],
  galan2020: ["Galán-Rioja MÁ et al. Relative Proximity of Critical Power and Metabolic/Ventilatory Thresholds: Systematic Review and Meta-Analysis. Sports Med, 2020", "10.1007/s40279-020-01314-8", '32613479'],
  karsten2020: ["Karsten B et al. Relationship Between the Critical Power Test and a 20-min Functional Threshold Power Test in Cycling. Front Physiol, 2020", "10.3389/fphys.2020.613151", '33551839'],
  borszcz2018: ["Borszcz FK et al. Functional Threshold Power in Cyclists: Validity of the Concept and Physiological Responses. Int J Sports Med, 2018", "10.1055/s-0044-101546", '29801189'],
  leger1984: ["Léger L, Mercier D. Gross energy cost of horizontal treadmill and track running. Sports Med, 1984", "10.2165/00007256-198401040-00003", '6390604'],
  swain1997: ["Swain DP, Leutholtz BC. Heart rate reserve is equivalent to %VO2 reserve, not to %VO2max. Med Sci Sports Exerc, 1997", "10.1097/00005768-199703000-00018", '9139182'],
  meixner2025: ["Meixner B et al. Zone 2 Intensity: A Critical Comparison of Individual Variability in Different Submaximal Exercise Intensity Boundaries. Transl Sports Med, 2025", "10.1155/tsm2/2008291", '40225831'],
  storoschuk2025: ["Storoschuk KL et al. Much Ado About Zone 2: A Narrative Review Assessing the Efficacy of Zone 2 Training for Improving Mitochondrial Capacity and Cardiorespiratory Fitness in the General Population. Sports Med, 2025", "10.1007/s40279-025-02261-y", '40560504'],
  rosenblat2025: ["Rosenblat MA et al. Which Training Intensity Distribution Intervention will Produce the Greatest Improvements in Maximal Oxygen Uptake and Time-Trial Performance in Endurance Athletes? A Systematic Review and Network Meta-analysis of Individual Participant Data. Sports Med, 2025", "10.1007/s40279-024-02149-3", '39888556'],
  oliveira2024: ["Silva Oliveira P et al. Comparison of Polarized Versus Other Types of Endurance Training Intensity Distribution on Athletes' Endurance Performance: A Systematic Review with Meta-analysis. Sports Med, 2024", "10.1007/s40279-024-02034-z", '38717713'],
  seiler2010: ["Seiler S. What is best practice for training intensity and duration distribution in endurance athletes? Int J Sports Physiol Perform, 2010", "10.1123/ijspp.5.3.276", '20861519'],
  casado2022: ["Casado A et al. Training Periodization, Methods, Intensity Distribution, and Volume in Highly Trained and Elite Distance Runners: A Systematic Review. Int J Sports Physiol Perform, 2022", "10.1123/ijspp.2021-0435", '35418513'],
  milanovic2015: ["Milanović Z et al. Effectiveness of High-Intensity Interval Training (HIT) and Continuous Endurance Training for VO2max Improvements: A Systematic Review and Meta-Analysis of Controlled Trials. Sports Med, 2015", "10.1007/s40279-015-0365-0", '26243014'],
  wen2019: ["Wen D et al. Effects of different protocols of high intensity interval training for VO2max improvements in adults: A meta-analysis of randomised controlled trials. J Sci Med Sport, 2019", "10.1016/j.jsams.2019.01.013", '30733142'],
  rosenblat2020: ["Rosenblat MA et al. Effect of High-Intensity Interval Training Versus Sprint Interval Training on Time-Trial Performance: A Systematic Review and Meta-analysis. Sports Med, 2020", "10.1007/s40279-020-01264-1", '32034701'],
  bacon2013: ["Bacon AP et al. VO2max trainability and high intensity interval training in humans: a meta-analysis. PLoS One, 2013", "10.1371/journal.pone.0073182", '24066036'],
  montero2017: ["Montero D, Lundby C. Refuting the myth of non-response to exercise training: 'non-responders' do respond to higher dose of training. J Physiol, 2017", "10.1113/JP273480", '28133739'],
  frandsen2025: ["Schuster Brandt Frandsen J et al. How much running is too much? Identifying high-risk running sessions in a 5200-person cohort study. Br J Sports Med, 2025", "10.1136/bjsports-2024-109380", '40623829'],
  buist2008: ["Buist I et al. No effect of a graded training program on the number of running-related injuries in novice runners: a randomized controlled trial. Am J Sports Med, 2008", "10.1177/0363546507307505", '17940147'],
  nielsen2014: ["Nielsen RØ et al. Excessive progression in weekly running distance and risk of running-related injuries: an association which varies according to type of injury. J Orthop Sports Phys Ther, 2014", "10.2519/jospt.2014.5164", '25155475'],
  haddad2017: ["Haddad M et al. Session-RPE Method for Training Load Monitoring: Validity, Ecological Usefulness, and Influencing Factors. Front Neurosci, 2017", "10.3389/fnins.2017.00612", '29163016'],
  hellard2006: ["Hellard P et al. Assessing the limitations of the Banister model in monitoring training. J Sports Sci, 2006", "10.1080/02640410500244697", '16608765'],
  marchal2025: ["Marchal A et al. Statistical flaws of the fitness-fatigue sports performance prediction model. Sci Rep, 2025", "10.1038/s41598-025-88153-7", '39881202'],
  mujika2000: ["Mujika I, Padilla S. Detraining: loss of training-induced physiological and performance adaptations. Part I: short term insufficient training stimulus. Sports Med, 2000", "10.2165/00007256-200030020-00002", '10966148'],
  garber2011: ["Garber CE et al. American College of Sports Medicine position stand. Quantity and quality of exercise for developing and maintaining cardiorespiratory, musculoskeletal, and neuromotor fitness in apparently healthy adults: guidance for prescribing exercise. Med Sci Sports Exerc, 2011", "10.1249/MSS.0b013e318213fefb", '21694556'],
  stanley2013: ["Stanley J et al. Cardiac parasympathetic reactivation following exercise: implications for training prescription. Sports Med, 2013", "10.1007/s40279-013-0083-4", '23912805'],
  seiler2007: ["Seiler S et al. Autonomic recovery after exercise in trained athletes: intensity and duration effects. Med Sci Sports Exerc, 2007", "10.1249/mss.0b013e318060f17d", '17762370'],
  plews2013: ["Plews DJ et al. Training adaptation and heart rate variability in elite endurance athletes: opening the door to effective monitoring. Sports Med, 2013", "10.1007/s40279-013-0071-8", '23852425'],
  manresa2021: ["Manresa-Rocamora A et al. Heart Rate Variability-Guided Training for Enhancing Cardiac-Vagal Modulation, Aerobic Fitness, and Endurance Performance: A Methodological Systematic Review with Meta-Analysis. Int J Environ Res Public Health, 2021", "10.3390/ijerph181910299", '34639599'],
  duking2021: ["Düking P et al. Monitoring and adapting endurance training on the basis of heart rate variability monitored by wearable technologies: A systematic review with meta-analysis. J Sci Med Sport, 2021", "10.1016/j.jsams.2021.04.012", '34489178'],
  bellenger2016: ["Bellenger CR et al. Monitoring Athletic Training Status Through Autonomic Heart Rate Regulation: A Systematic Review and Meta-Analysis. Sports Med, 2016", "10.1007/s40279-016-0484-2", '26888648'],
  craven2022: ["Craven J et al. Effects of Acute Sleep Loss on Physical Performance: A Systematic and Meta-Analytical Review. Sports Med, 2022", "10.1007/s40279-022-01706-y", '35708888'],
  soligard2016: ["Soligard T et al. How much is too much? (Part 1) International Olympic Committee consensus statement on load in sport and risk of injury. Br J Sports Med, 2016", "10.1136/bjsports-2016-096581", '27535989'],
  huiberts2024: ["Huiberts RO et al. Concurrent Strength and Endurance Training: A Systematic Review and Meta-Analysis on the Impact of Sex and Training Status. Sports Med, 2024", "10.1007/s40279-023-01943-9", '37847373'],
  eddens2018: ["Eddens L et al. The Role of Intra-Session Exercise Sequence in the Interference Effect: A Systematic Review with Meta-Analysis. Sports Med, 2018", "10.1007/s40279-017-0784-1", '28917030'],
  doma2019: ["Doma K et al. Training Considerations for Optimising Endurance Development: An Alternate Concurrent Training Perspective. Sports Med, 2019", "10.1007/s40279-019-01072-2", '30847824'],
  blagrove2018: ["Blagrove RC et al. Effects of Strength Training on the Physiological Determinants of Middle- and Long-Distance Running Performance: A Systematic Review. Sports Med, 2018", "10.1007/s40279-017-0835-7", '29249083'],
  llanos2024: ["Llanos-Lagos C et al. The Effect of Strength Training Methods on Middle-Distance and Long-Distance Runners' Athletic Performance: A Systematic Review with Meta-analysis. Sports Med, 2024", "10.1007/s40279-024-02018-z", '38627351'],
  haugen2021: ["Haugen T et al. Crossing the Golden Training Divide: The Science and Practice of Training World-Class 800- and 1500-m Runners. Sports Med, 2021", "10.1007/s40279-021-01481-2", '34021488'],
  doherty2020: ["Doherty C et al. An evaluation of the training determinants of marathon performance: A meta-analysis with meta-regression. J Sci Med Sport, 2020", "10.1016/j.jsams.2019.09.013", '31704026'],
  fokkema2020: ["Fokkema T et al. Training for a (half-)marathon: Training volume and longest endurance run related to performance and running injuries. Scand J Med Sci Sports, 2020", "10.1111/sms.13725", '32421886'],
  muniz2025: ["Muniz-Pumares D et al. The Training Intensity Distribution of Marathon Runners Across Performance Levels. Sports Med, 2025", "10.1007/s40279-024-02137-7", '39616560'],
  kenneally2018: ["Kenneally M et al. The Effect of Periodization and Training Intensity Distribution on Middle- and Long-Distance Running Performance: A Systematic Review. Int J Sports Physiol Perform, 2018", "10.1123/ijspp.2017-0327", '29182410'],
  iversen2021: ["Iversen VM et al. No Time to Lift? Designing Time-Efficient Training Programs for Strength and Hypertrophy: A Narrative Review. Sports Med, 2021", "10.1007/s40279-021-01490-1", '34125411'],
} satisfies Record<string, readonly [string, string, string | null]>;
export const PG_SOURCES = { ...AEROBIC, ...STRENGTH, ...OWN } as const;
export type PgSource = keyof typeof AEROBIC | keyof typeof STRENGTH | keyof typeof OWN;

/** `model`: a published formula. `finding`: numbers taken from studies. `own`: our engineering choice that no study confirms. */
export type RuleKind = 'model' | 'finding' | 'own';
interface Rule {
  group: 'strength' | 'aerobic' | 'recovery' | 'schedule' | 'general';
  kind: RuleKind;
  evidence: Evidence;
  /** Papers that support or limit the rule. */
  sources: PgSource[];
  version: string;
}
/** Day when the records were last compared with PubMed. */
export const CHECKED = '2026-12-29';
const r = (group: Rule['group'], kind: RuleKind, evidence: Evidence, sources: PgSource[], version = '1.0.0'): Rule => ({ group, kind, evidence, sources, version });

export const RULES = {
  e1rm: r('strength', 'model', 'study', ['lesuer1997', 'reynolds2006', 'nuzzo2024', 'grgic2020']),
  reserve: r('strength', 'finding', 'review', ['halperin2022', 'zourdos2016', 'helms2016', 'refalo2022']),
  blend: r('strength', 'own', 'own', ['grgic2020', 'halperin2022', 'greig2020']),
  schemes: r('strength', 'finding', 'consensus', ['acsm2026', 'moesgaard2022', 'hickmott2022']),
  double: r('strength', 'finding', 'study', ['plotkin2022', 'huang2025', 'acsm2009']),
  weekSets: r('strength', 'own', 'review', ['pelland2026', 'schoenfeld2017', 'robinson2024', 'ralston2017', 'iversen2021'], '1.1.0'),
  strengthGrowth: r('strength', 'own', 'study', ['steele2023', 'latella2020']),
  stall: r('strength', 'own', 'own', ['bell2023', 'coleman2024', 'rogerson2024']),
  strengthBreak: r('strength', 'own', 'review', ['bosquet2013', 'halonen2024', 'spiering2021', 'androulakis2020']),
  barSpeed: r('strength', 'own', 'study', ['badillo2010', 'weakley2020', 'jukic2023']),
  youth: r('strength', 'finding', 'consensus', ['faigenbaum2009', 'lloyd2014']),
  critical: r('aerobic', 'model', 'review', ['poole2016', 'jones2019', 'muniz2019', 'hill1993', 'nimmerichter2017', 'galan2020', 'karsten2020', 'borszcz2018']),
  riegel: r('aerobic', 'model', 'study', ['riegel1981', 'vickers2016', 'emig2020', 'smyth2020']),
  vo2speed: r('aerobic', 'model', 'study', ['leger1984', 'billat1996']),
  zones: r('aerobic', 'own', 'review', ['swain1997', 'garber2011', 'meixner2025', 'storoschuk2025']),
  ladder: r('aerobic', 'own', 'review', ['wen2019', 'milanovic2015', 'bacon2013', 'rosenblat2020']),
  mix: r('aerobic', 'finding', 'review', ['rosenblat2025', 'oliveira2024', 'seiler2010', 'casado2022']),
  weekGrowth: r('aerobic', 'own', 'study', ['buist2008', 'nielsen2014', 'soligard2016']),
  spike: r('aerobic', 'finding', 'study', ['frandsen2025']),
  aerobicGrowth: r('aerobic', 'own', 'review', ['milanovic2015', 'bacon2013', 'montero2017']),
  distance: r('aerobic', 'own', 'review', ['haugen2021', 'doherty2020', 'fokkema2020', 'muniz2025', 'kenneally2018'], '1.1.0'),
  racePace: r('aerobic', 'own', 'review', ['kenneally2018', 'riegel1981', 'vickers2016'], '1.1.0'),
  taper: r('aerobic', 'finding', 'review', ['bosquet2007']),
  aerobicBreak: r('aerobic', 'own', 'review', ['mujika2000', 'spiering2021']),
  liftWindow: r('recovery', 'finding', 'study', ['moran2017', 'vieira2022', 'thomas2018', 'pareja2019', 'belcher2019', 'damas2016']),
  heartWindow: r('recovery', 'finding', 'review', ['stanley2013', 'seiler2007', 'silva2018']),
  personal: r('recovery', 'own', 'own', ['saw2016', 'craven2022']),
  signs: r('recovery', 'own', 'review', ['saw2016', 'plews2013', 'bellenger2016', 'duking2021', 'manresa2021', 'meeusen2013', 'haddad2017']),
  deload: r('recovery', 'own', 'consensus', ['bell2023', 'rogerson2024', 'coleman2024']),
  sameDay: r('schedule', 'finding', 'review', ['robineau2016', 'eddens2018', 'schumann2022', 'petre2021', 'huiberts2024']),
  legsFirst: r('schedule', 'own', 'review', ['doma2019', 'blagrove2018', 'llanos2024']),
  hardDays: r('schedule', 'own', 'own', ['soligard2016', 'seiler2010']),
  matchDays: r('schedule', 'own', 'review', ['silva2018']),
  range: r('general', 'own', 'study', ['hubal2005', 'atkinson2015', 'montero2017']),
  target: r('general', 'own', 'study', ['steele2023', 'hubal2005', 'milanovic2015'], '1.1.0'),
  sessionTime: r('general', 'own', 'review', ['iversen2021'], '1.1.0'),
  notUsed: r('general', 'own', 'review', ['marchal2025', 'hellard2006', 'impellizzeri2020']),
} satisfies Record<string, Rule>;
export type RuleId = keyof typeof RULES;
export const RULE_IDS = Object.keys(RULES) as RuleId[];
export const GROUPS = ['strength', 'aerobic', 'recovery', 'schedule', 'general'] as const;
