import { barMax } from '../core/engine';
import { lastDecision, whyDay } from '../core/explain';
import type { PlannedDay } from '../core/types';
import { useShow } from './show';
import { useNames, useP, useProgression } from './useProgression';

/** Three short answers about a session: what it gives, why on this day and why with these numbers. */
export function useWhy() {
  const p = useP();
  const w = p.why;
  const show = useShow();
  const name = useNames();
  const { input, plan } = useProgression();
  const day = (s: PlannedDay) => {
    const { notes, reason } = whyDay(input, plan, s);
    return reason ? w.day[reason] : notes.slice(0, 2).map((n) => p.notes[n]).join(' ');
  };
  const gives = (s: PlannedDay) => {
    if (s.aerobic) return w.aerobic[s.aerobic.dose.type];
    const kinds = s.strength.map(({ trackId, dose }) => (input.tracks.some((t) => t.id === trackId && t.goal === 'maintain') ? w.strength.maintain : w.strength[dose.variant]));
    return [...new Set(kinds)].join(' ');
  };
  const numbers = (s: PlannedDay, trackId: string) => {
    const t = input.tracks.find((x) => x.id === trackId);
    if (!t) return '';
    if (s.notes.includes('manual')) return p.notes.manual;
    const last = s.exact ? lastDecision(input, s, trackId) : null;
    const time = s.notes.includes('time') ? ` ${p.notes.time}` : '';
    const told = last ? `${last.reasons.map((r) => p.reasons[r]).join(' ')} ` : '';
    const lift = s.strength.find((e) => e.trackId === trackId)?.dose;
    if (t.kind === 'strength' && lift) {
      const max = show.load(t, Math.round(barMax(t, plan.world.strength[trackId]!, input.settings)));
      const own = lift.variant === 'fast' ? w.fast(max) : w.lift(max, show.load(t, lift.load), p.reps(lift.reps), lift.rir);
      return `${told}${own}${s.notes.includes('check') && lift.variant !== 'fast' ? ` ${p.session.checkStrength}` : ''}${lift.tight ? time : ''}`;
    }
    const run = s.aerobic?.dose;
    const anchor = plan.world.aerobic[trackId]?.anchor;
    if (t.kind !== 'aerobic' || !run) return '';
    if (run.type === 'check') return p.session.checkText;
    const pace = anchor ? w.pace[run.type](show.rate(t.activity, anchor.value)) : w.byFeel(...run.rpe);
    return `${told}${pace}${time}`;
  };
  const title = (s: PlannedDay) => {
    if (s.aerobic) {
      const { trackId, dose } = s.aerobic;
      const t = input.tracks.find((x) => x.id === trackId);
      const plain = (['easy', 'long', 'check'] as const).findIndex((x) => x === dose.type);
      return plain >= 0 && t?.kind === 'aerobic' ? p.runs[t.activity][plain]! : p.types[dose.type];
    }
    return s.strength.map((e) => name(input.tracks.find((t) => t.id === e.trackId))).join(', ');
  };
  /** One line with the main numbers. */
  const brief = (s: PlannedDay) => (s.aerobic ? show.run(s.aerobic.dose) : s.strength.map(({ trackId, dose }) => {
    const t = input.tracks.find((x) => x.id === trackId);
    return t?.kind === 'strength' ? show.lift(t, dose) : '';
  }).join('; '));
  return { day, gives, numbers, title, brief };
}
