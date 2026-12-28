import type { AerobicProfile } from '@/aerobic/core/types';

/** An empty calendar until the player fills it in on either side. Running and strength share one row. */
export const emptyCalendar = (): AerobicProfile => ({
  id: 'me', experience: 'some', goal: 'build', days: [1, 3, 5], teamDays: [], matchWeekday: null, matches: {}, minutes: 45, shuttle: 0, hrMax: null,
  dose: { long: 0, short: 0, easy: 0 }, lastUp: {}, swapNext: false, hold: false, updatedAt: 0,
});
