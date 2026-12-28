import { paceLabel } from '../core/formulas';
import type { Prescription } from '../core/prescribe';
import type { Dose, ProtocolId } from '../core/types';
import { Facts, Note } from './parts';
import { useA, useFormat } from './useAero';

export const secondsLabel = (s: number, a: ReturnType<typeof useA>) => (s >= 60 && s % 60 === 0 ? `${s / 60} ${a.units.min}` : s > 90 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} ${a.units.sec}`);

/** "2 × 10 × 30 s": short enough for a card. */
export function useDoseLabel() {
  const a = useA();
  return (id: ProtocolId, d: Dose) => (id === 'easy' ? secondsLabel(d.work, a) : `${d.sets > 1 ? `${d.sets} × ` : ''}${d.reps} × ${secondsLabel(d.work, a)}`);
}

export function SessionInfo({ p }: { p: Prescription }) {
  const a = useA();
  const f = useFormat();
  const x = a.protocol;
  const { protocol, dose } = p;
  const easy = protocol.family === 'easy';
  const rows: Parameters<typeof Facts>[0]['rows'] = [];
  if (p.speed !== null) {
    rows.push([x.speed, `${f.speed(p.speed)} ${a.units.kmh}`, p.reference !== 'rpe' && x.percent[p.reference](p.percent!)], [x.pace, `${paceLabel(p.speed)} ${a.units.pace}`]);
    rows.push([x.metres, `${f.num(p.metres!)} ${a.units.m}`, p.turns > 0 && x.turns(p.turns)]);
  }
  if (!easy) {
    rows.push([x.volume, dose.sets > 1 ? `${a.sets(dose.sets)}, ${a.reps(dose.reps)}` : a.reps(dose.reps)], [x.work, secondsLabel(dose.work, a)]);
    if (dose.reps > 1) rows.push([x.rest, secondsLabel(protocol.rest, a), p.restSpeed ? `${x.rests[protocol.restMode]}, ${f.speed(p.restSpeed)} ${a.units.kmh}` : x.rests[protocol.restMode]]);
    if (dose.sets > 1) rows.push([x.setRest, secondsLabel(protocol.setRest, a)]);
    if (p.workMetres) rows.push([x.workMetres, `${f.num(p.workMetres)} ${a.units.m}`]);
  } else rows.push([x.work, secondsLabel(dose.work, a)]);
  if (p.hr) rows.push([easy ? x.hrEasy : x.hr, `${p.hr[0]}–${p.hr[1]} ${a.units.bpm}`]);
  rows.push([x.rpe, `${p.rpe[0]}–${p.rpe[1]} / 10`], [x.total, `${Math.round(p.totalSec / 60)} ${a.units.min}`]);
  return (
    <div>
      <Facts rows={rows} />
      <div className="mt-3 space-y-2 empty:hidden">
        {p.speed === null && !easy && <Note tone="warn">{x.byFeelText(...p.rpe)}</Note>}
        {p.speed !== null && !protocol.hr && <Note>{x.hrLag}</Note>}
        {p.speed !== null && p.speedEvidence === 'own' && !easy && <Note>{x.ownSpeed}</Note>}
        {p.hr && p.hrEstimated && <Note>{x.hrEst}</Note>}
      </div>
    </div>
  );
}
