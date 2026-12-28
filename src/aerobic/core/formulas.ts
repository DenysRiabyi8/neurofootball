const round = (x: number, digits: number) => Number(x.toFixed(digits));

export const toMs = (kmh: number) => kmh / 3.6;
export const paceMinPerKm = (kmh: number) => 60 / kmh;
/** 4:12 for 14.3 km/h. */
export const paceLabel = (kmh: number) => {
  const s = Math.round(3600 / kmh);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const straightMetres = (kmh: number, sec: number) => toMs(kmh) * sec;

/** Time one 180° turn costs. Recovered from the author's own VIFT spreadsheet. */
export const TURN_SEC = 0.7;

/** Distance with turns: every turn takes TURN_SEC away from running time. */
export function shuttleMetres(kmh: number, sec: number, length: number) {
  for (let turns = 0; ; turns++) {
    const metres = Math.max(0, toMs(kmh) * (sec - TURN_SEC * turns));
    if (Math.ceil(metres / length - 1e-9) - 1 <= turns) return { metres, turns };
  }
}

/** MAS when the last stage was not completed: Kuipers' correction for 0.5 km/h stages of 60 s. */
export const masFromVameval = (stage: number, extraSec: number) => round(stage + 0.5 * (Math.min(59, Math.max(0, extraSec)) / 60), 2);

/** Mean speed of a six-minute maximal run. */
export const masFromSixMinutes = (metres: number) => round(metres / 100, 2);

/** Bellenger 2015. Valid for 1200 to 2200 m only. */
export const TRIAL_RANGE = [1200, 2200] as const;
export function masFromTrial(metres: number, seconds: number) {
  if (metres < TRIAL_RANGE[0] || metres > TRIAL_RANGE[1] || seconds <= 0) return null;
  return round((metres / seconds) * 3.6 * (0.766 + 0.117 * (metres / 1000)), 2);
}

/** Tanaka 2001. A population mean: the real value can be about 10 beats away. */
export const estimatedHrMax = (age: number) => Math.round(208 - 0.7 * age);
export const hrZone = (hrMax: number, [from, to]: readonly [number, number]) => [Math.round(hrMax * from), Math.round(hrMax * to)] as const;

/** Foster's session-RPE in arbitrary units. */
export const sessionLoad = (rpe: number, minutes: number) => Math.round(rpe * minutes);
