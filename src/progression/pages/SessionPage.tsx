import { useState } from 'react';
import { useLocation } from 'wouter';
import { shiftDay } from '@/aerobic/core/days';
import { Facts, Note, NumberField } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section, Sheet } from '@/design-system/ui';
import { WeightField } from '@/strength/ui/parts';
import { roundLoad } from '@/strength/core/formulas';
import { mmss } from '@/utils/date';
import { isHard } from '../core/aerobic';
import { moveDays } from '../core/engine';
import { aerobicWindow, strengthWindow } from '../core/recovery';
import type { AerobicDose, AerobicTrack, PlannedDay, StrengthDose, StrengthTrack } from '../core/types';
import { parseNumber, within } from '../core/validate';
import { clearManual, moveSession, setManual } from '../service';
import { DecisionLine, Hold } from '../ui/parts';
import { useShow } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';

/** The plan is counted again after every record, so an old link may point to nothing. */
export function Gone() {
  const p = useP();
  const [, go] = useLocation();
  return <main className="screen"><PageHead title={p.session.gone} onBack={() => go('/progression')} /><p className="mt-2 mb-6 leading-relaxed text-muted">{p.session.goneText}</p><Button className="w-full" onClick={() => go('/progression')}>{p.back}</Button></main>;
}

export function SessionPage({ id }: { id: string }) {
  const p = useP();
  const x = p.session;
  const f = useFormat();
  const { input, plan, today, hold } = useProgression();
  const [, go] = useLocation();
  const [moving, setMoving] = useState(false);
  const s = plan.days.find((d) => d.key === id);
  if (hold) return <main className="screen"><PageHead title={p.title} onBack={() => go('/progression')} /><Hold /></main>;
  if (!s) return <Gone />;
  const run = s.aerobic && (input.tracks.find((t) => t.id === s.aerobic!.trackId) as AerobicTrack);
  const free = s.exact ? moveDays(input, plan, s) : [];
  const move = async (to: string) => {
    setMoving(false);
    await moveSession(db, s, to);
    // Session numbers shift after a move, so the calendar opens on the new day
    go(`/progression/plan?day=${to}`, { replace: true });
  };
  return (
    <main className="screen">
      <PageHead title={run ? p.types[s.aerobic!.dose.type] : p.kinds.strength} onBack={() => history.back()} />
      <p className="mt-1 text-muted">{s.day === today ? p.dashboard.today : f.day(s.day)}. {s.exact ? x.exact : x.forecast}.</p>
      {!!s.notes.length && <div className="mt-4"><Note tone={s.notes.some((n) => n === 'recovery' || n === 'deload' || n === 'match') ? 'warn' : 'plain'}>{s.notes.map((n) => p.notes[n]).join(' ')}</Note></div>}
      {s.exact && <Button className="mt-5 w-full" onClick={() => go(`/progression/log/${s.key}`)}>{s.day === today ? p.dashboard.log : p.dashboard.early}</Button>}
      {s.strength.map(({ trackId, dose }) => <Lift key={trackId} t={input.tracks.find((t) => t.id === trackId) as StrengthTrack} dose={dose} s={s} />)}
      {run && <Run t={run} dose={s.aerobic!.dose} s={s} />}
      {!!free.length && <Button variant="outline" className="mt-6 w-full" onClick={() => setMoving(true)}>{x.move}</Button>}
      <Sheet open={moving} onClose={() => setMoving(false)} title={x.moveTitle}>
        <div className="grid gap-2">{free.map((d) => <Button key={d} variant="soft" className="justify-start!" onClick={() => void move(d)}>{d === today ? p.dashboard.today : f.day(d)}</Button>)}</div>
      </Sheet>
    </main>
  );
}

/** The last decision about this track explains the numbers. */
function Why({ id }: { id: string }) {
  const p = useP();
  const { input } = useProgression();
  const last = input.logs.findLast((l) => l.aerobic?.trackId === id || l.strength.some((e) => e.trackId === id));
  const decision = last && (last.aerobic?.trackId === id ? last.aerobic.decision : last.strength.find((e) => e.trackId === id)!.decision);
  return decision ? <div className="mt-5"><h3 className="mb-1 text-[17px]">{p.session.whyTitle}</h3><DecisionLine d={decision} track={input.tracks.find((t) => t.id === id)} /></div> : null;
}
function When({ up, keep, down }: { up: string; keep: string; down?: string }) {
  const x = useP().session;
  return (
    <div className="mt-5">
      <h3 className="mb-1 text-[17px]">{x.whenTitle}</h3>
      <dl className="text-[15px] leading-relaxed">{([[x.up, up], [x.keep, keep], [x.down, down]] as const).map(([k, v]) => v && <div key={k} className="grid grid-cols-[88px_1fr] gap-3 py-1.5"><dt className="font-semibold">{k}</dt><dd className="text-muted">{v}</dd></div>)}</dl>
    </div>
  );
}
function After({ s, id, systems, window }: { s: PlannedDay; id: string; systems: string; window: readonly [number, number] }) {
  const x = useP().session;
  const f = useFormat();
  const { plan } = useProgression();
  const next = plan.days.find((d) => d.day > s.day && ((d.aerobic?.trackId === id && d.aerobic.dose.type === s.aerobic?.dose.type) || d.strength.some((e) => e.trackId === id)));
  const hours = (h: number) => Math.round(h / 6) * 6;
  return <div className="mt-5"><h3 className="mb-1 text-[17px]">{x.after}</h3><p className="text-[15px] leading-relaxed text-muted">{x.afterText(systems, hours(window[0]), hours(window[1]))}. {x.readyIf} {next && x.following(f.day(next.day).toLowerCase())}</p></div>;
}

function Lift({ t, dose, s }: { t: StrengthTrack; dose: StrengthDose; s: PlannedDay }) {
  const p = useP();
  const x = p.session;
  const f = useFormat();
  const show = useShow();
  const name = useNames();
  const { plan } = useProgression();
  const [editing, setEditing] = useState(false);
  const { window } = strengthWindow({ rir: dose.rir, sets: dose.sets, level: t.level, fresh: false, fast: dose.variant === 'fast' });
  const k = plan.world.factors[t.region];
  const warm = show.warm(t, dose);
  const low = roundLoad(dose.load * 0.9, t.step);
  return (
    <Section title={name(t)}>
      <div className="rounded-[26px] bg-surface p-5">
        <p className="text-muted">{p.variants[dose.variant]}</p>
        <p className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{show.load(t, dose.load)}</p>
        {t.load !== 'bar' && <p className="mt-1 text-[15px] text-muted">{t.load === 'hand' ? x.perHand : x.added}</p>}
        <p className="mt-2 text-[22px] font-semibold tabular-nums">{dose.sets} × {dose.reps}</p>
      </div>
      <Facts rows={[
        [x.rir, x.rirValue(dose.rir)], [x.rest, `${show.rest(dose.rest)} ${p.units.min}`], [x.pct, `${Math.round(dose.pct * 100)}%`], [x.volume, `${f.num(dose.volume)} ${p.units.kg}`], [x.tempo, dose.variant === 'fast' ? x.tempoFast : x.tempoSlow],
        ...(warm ? [[x.warm, warm] as [string, string]] : []),
      ]} />
      {s.notes.includes('check') && dose.variant !== 'fast' && <div className="mt-3"><Note>{x.checkStrength}</Note></div>}
      {s.exact && <Why id={t.id} />}
      {dose.variant === 'fast' ? <p className="mt-5 text-[15px] leading-relaxed text-muted">{x.fastRule}</p> : <When up={t.goal === 'maintain' ? x.strengthMaintain : x.strengthUp(dose.rir)} keep={x.strengthKeep} down={x.strengthDown} />}
      <After s={s} id={t.id} systems={p.systems[t.region]} window={[window[0] * k, window[1] * k]} />
      {!dose.light && <p className="mt-3 text-[15px] leading-relaxed text-muted"><b className="text-ink">{x.lighter}.</b> {x.lighterStrength(`${Math.max(1, Math.round(dose.sets / 2))} × ${Math.min(dose.reps, dose.range[0])}, ${show.load(t, low)}`)}</p>}
      {s.exact && <Button variant="quiet" className="mt-2 px-0" onClick={() => setEditing(true)}>{x.manual}</Button>}
      <Sheet open={editing} onClose={() => setEditing(false)} title={x.manualTitle}><Manual t={t} dose={dose} onDone={() => setEditing(false)} set={s.notes.includes('manual')} /></Sheet>
    </Section>
  );
}
function Manual({ t, dose, set, onDone }: { t: StrengthTrack; dose: StrengthDose; set: boolean; onDone: () => void }) {
  const p = useP();
  const f = useFormat();
  const [v, setV] = useState({ load: f.num(dose.load).replace(/\s/g, ''), sets: String(dose.sets), reps: String(dose.reps) });
  const [error, setError] = useState(false);
  const apply = async () => {
    const [load, sets, reps] = [parseNumber(v.load), parseNumber(v.sets), parseNumber(v.reps)];
    if (!within('load', load) || !within('sets', sets) || !within('reps', reps) || !Number.isInteger(sets) || !Number.isInteger(reps)) return setError(true);
    await setManual(db, t.id, { load, sets, reps });
    onDone();
  };
  return (
    <div className="space-y-4">
      <p className="leading-relaxed text-muted">{p.session.manualText}</p>
      <WeightField label={p.form.weight} value={v.load} step={t.step} onChange={(load) => setV({ ...v, load })} />
      <div className="grid grid-cols-2 gap-3"><NumberField label={p.log.setsCount} value={v.sets} max={2} onChange={(sets) => setV({ ...v, sets })} /><NumberField label={p.form.reps} value={v.reps} max={2} onChange={(reps) => setV({ ...v, reps })} /></div>
      {error && <Note tone="bad" role="alert">{p.problems.range}</Note>}
      <Button className="w-full" onClick={() => void apply()}>{p.session.apply}</Button>
      {set && <Button variant="quiet" className="w-full" onClick={() => void clearManual(db, t.id).then(onDone)}>{p.session.manualClear}</Button>}
    </div>
  );
}

function Run({ t, dose, s }: { t: AerobicTrack; dose: AerobicDose; s: PlannedDay }) {
  const p = useP();
  const x = p.session;
  const show = useShow();
  const { plan } = useProgression();
  const [editing, setEditing] = useState(false);
  const [minutes, setMinutes] = useState(String(dose.minutes));
  const { window } = aerobicWindow((dose.rpe[0] + dose.rpe[1]) / 2, dose.minutes, t.level);
  const k = plan.world.factors.cardio;
  const hard = isHard(dose.type);
  const amount = Number(minutes);
  return (
    <Section title={p.activities[t.activity]}>
      <div className="rounded-[26px] bg-surface p-5">
        <p className="text-[44px] leading-none font-bold tracking-tight tabular-nums">{show.run(dose)}</p>
        <p className="mt-2 text-[20px] font-semibold tabular-nums">{dose.target ? show.range(t.activity, dose.target) : x.byFeel}</p>
      </div>
      <Facts rows={[
        [x.effort, x.effortOf(...dose.rpe)],
        ...(dose.hr ? [[x.hr, `${dose.hr[0]}–${dose.hr[1]} ${p.units.bpm}`] as [string, string]] : []),
        ...(dose.work ? [[x.between, x.betweenText(mmss(dose.work.rest * 1000))] as [string, string]] : []),
        ...(dose.warm ? [[x.warmCool, x.minutes(dose.warm, dose.cool)] as [string, string]] : []),
        [x.whole, `${dose.minutes} ${p.units.min}`],
        ...(dose.metres ? [[x.distance, `≈ ${show.distance(dose.metres)}`] as [string, string]] : []),
      ]} />
      {dose.type === 'check' && <div className="mt-3"><Note>{x.checkText}</Note></div>}
      {s.exact && <Why id={t.id} />}
      {dose.type !== 'check' && (hard ? <When up={x.hardUp(dose.rpe[1])} keep={x.hardKeep} down={x.hardDown} /> : <When up={x.easyUp} keep={x.easyKeep} down={x.easyDown} />)}
      <After s={s} id={t.id} systems={p.systems.cardio} window={[window[0] * k, window[1] * k]} />
      {hard && <p className="mt-3 text-[15px] leading-relaxed text-muted"><b className="text-ink">{x.lighter}.</b> {x.lighterAerobic(Math.max(15, Math.round((dose.minutes * 0.6) / 5) * 5))}</p>}
      {s.exact && !dose.work && dose.type !== 'check' && <Button variant="quiet" className="mt-2 px-0" onClick={() => setEditing(true)}>{x.manual}</Button>}
      <Sheet open={editing} onClose={() => setEditing(false)} title={x.manualTitle}>
        <div className="space-y-4">
          <p className="leading-relaxed text-muted">{x.manualText}</p>
          <NumberField label={x.whole} value={minutes} max={3} onChange={setMinutes} />
          <Button className="w-full" disabled={!within('minutes', amount)} onClick={() => void setManual(db, t.id, { minutes: amount }).then(() => setEditing(false))}>{x.apply}</Button>
          {s.notes.includes('manual') && <Button variant="quiet" className="w-full" onClick={() => void clearManual(db, t.id).then(() => setEditing(false))}>{x.manualClear}</Button>}
        </div>
      </Sheet>
    </Section>
  );
}
export const yesterdayOf = (today: string) => shiftDay(today, -1);
