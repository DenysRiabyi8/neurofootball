import { useState } from 'react';
import { useLocation } from 'wouter';
import { shiftDay } from '@/aerobic/core/days';
import { BottomBar, Facts, Fold, Note, NumberField, Why, WhyList } from '@/aerobic/ui/parts';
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
import { Hold } from '../ui/parts';
import { useShow } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';
import { useWhy } from '../ui/useWhy';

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
  const why = useWhy();
  const name = useNames();
  const { input, plan, today, hold } = useProgression();
  const [, go] = useLocation();
  const [moving, setMoving] = useState(false);
  const s = plan.days.find((d) => d.key === id);
  if (hold) return <main className="screen"><PageHead title={p.title} onBack={() => go('/progression')} /><Hold /></main>;
  if (!s) return <Gone />;
  const run = s.aerobic && (input.tracks.find((t) => t.id === s.aerobic!.trackId) as AerobicTrack);
  const free = s.exact ? moveDays(input, plan, s) : [];
  const lifts = s.strength.map((e) => ({ ...e, t: input.tracks.find((t) => t.id === e.trackId) as StrengthTrack }));
  const move = async (to: string) => {
    setMoving(false);
    await moveSession(db, s, to);
    // Session numbers shift after a move, so the plan opens on the new day
    go(`/progression/plan?day=${to}`, { replace: true });
  };
  return (
    <main className={s.exact ? 'screen pb-36!' : 'screen'}>
      <PageHead title={why.title(s)} onBack={() => history.back()} />
      <p className="mt-1 text-muted">{s.day === today ? p.dashboard.today : f.day(s.day)}{!s.exact && `. ${x.forecast}.`}</p>
      {lifts.map(({ t, dose }) => <LiftCard key={t.id} t={t} dose={dose} name={lifts.length > 1} />)}
      {run && <RunCard t={run} dose={s.aerobic!.dose} />}

      <Section title={x.whyTitle}>
        <WhyList>
          <Why kind="gives" title={x.gives}>{why.gives(s)}</Why>
          <Why kind="day" title={s.day === today ? x.whyToday : x.whyDay}>{why.day(s)}</Why>
          <Why kind="numbers" title={x.whyNumbers}>
            {run ? why.numbers(s, run.id) : lifts.map(({ t }) => <span key={t.id} className="mb-1 block last:mb-0">{lifts.length > 1 && <b className="font-semibold text-ink">{name(t)}. </b>}{why.numbers(s, t.id)}</span>)}
          </Why>
        </WhyList>
      </Section>

      {!!free.length && <Button variant="outline" className="mt-6 w-full" onClick={() => setMoving(true)}>{x.move}</Button>}
      <div className="mt-6 border-t border-line">
        {lifts.map(({ t, dose }) => <Fold key={t.id} title={lifts.length > 1 ? `${x.details}: ${name(t).toLowerCase()}` : x.details}><LiftDetails t={t} dose={dose} s={s} /></Fold>)}
        {run && <Fold title={x.details}><RunDetails t={run} dose={s.aerobic!.dose} s={s} /></Fold>}
      </div>
      <Sheet open={moving} onClose={() => setMoving(false)} title={x.moveTitle}>
        <div className="grid gap-2">{free.map((d) => <Button key={d} variant="soft" className="justify-start!" onClick={() => void move(d)}>{d === today ? p.dashboard.today : f.day(d)}</Button>)}</div>
      </Sheet>
      {s.exact && <BottomBar><Button className="w-full" onClick={() => go(`/progression/log/${s.key}`)}>{s.day === today ? p.dashboard.log : p.dashboard.early}</Button></BottomBar>}
    </main>
  );
}

/** The weight and one tile for each set. */
function LiftCard({ t, dose, name: named }: { t: StrengthTrack; dose: StrengthDose; name: boolean }) {
  const p = useP();
  const x = p.session;
  const show = useShow();
  const name = useNames();
  return (
    <section className="mt-5 rounded-[26px] bg-surface p-5">
      {named && <h2 className="mb-2 text-[19px]">{name(t)}</h2>}
      <p className="text-[44px] leading-none font-bold tracking-tight tabular-nums">{show.load(t, dose.load)}</p>
      {t.load !== 'bar' && <p className="mt-1 text-[15px] text-muted">{t.load === 'hand' ? x.perHand : x.added}</p>}
      <p className="sr-only">{show.sets(dose)}</p>
      <ol className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(64px,1fr))] gap-2" aria-hidden>
        {Array.from({ length: dose.sets }, (_, i) => <li key={i} className="rounded-2xl bg-bg py-2.5 text-center"><span className="block text-[13px] text-muted">{x.setShort(i + 1)}</span><span className="block text-[24px] leading-tight font-bold tabular-nums">{dose.reps}</span></li>)}
      </ol>
      <p className="mt-3 text-[15px] text-muted">{x.restText(`${show.rest(dose.rest)} ${p.units.min}`)}</p>
    </section>
  );
}

/** The session as a strip: tall parts are fast, low ones are easy. */
function RunCard({ t, dose }: { t: AerobicTrack; dose: AerobicDose }) {
  const p = useP();
  const x = p.session;
  const show = useShow();
  const { work, warm, cool } = dose;
  const parts = work ? Array.from({ length: work.reps }, (_, i) => [{ size: work.seconds / 60, fast: true }, ...(i < work.reps - 1 ? [{ size: work.rest / 60, fast: false }] : [])]).flat() : [];
  return (
    <section className="mt-5 rounded-[26px] bg-surface p-5">
      <p className="text-[44px] leading-none font-bold tracking-tight tabular-nums">{show.run(dose)}</p>
      <p className="mt-2 text-[19px] tabular-nums">{dose.target ? show.range(t.activity, dose.target) : `${x.byFeel}, ${x.effortOf(...dose.rpe)}`}</p>
      {work && (
        <>
          <div className="mt-5 flex h-13 items-end gap-[2px]" aria-hidden>
            {[{ size: warm, fast: false }, ...parts, { size: cool, fast: false }].map((y, i) => <span key={i} className={y.fast ? 'h-full rounded-md bg-violet' : 'h-5 rounded-md bg-track'} style={{ flex: `${y.size} 1 0` }} />)}
          </div>
          <div className="mt-2 flex justify-between gap-2 text-[14px] text-muted"><span>{x.warmShort(warm)}</span><span className="font-semibold text-violet-ink">{x.fast}</span><span>{x.coolShort(cool)}</span></div>
          <p className="mt-3 text-[15px] text-muted">{x.between}: {x.betweenText(mmss(work.rest * 1000))}</p>
        </>
      )}
    </section>
  );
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

function LiftDetails({ t, dose, s }: { t: StrengthTrack; dose: StrengthDose; s: PlannedDay }) {
  const p = useP();
  const x = p.session;
  const f = useFormat();
  const show = useShow();
  const { plan } = useProgression();
  const [editing, setEditing] = useState(false);
  const { window } = strengthWindow({ rir: dose.rir, sets: dose.sets, level: t.level, fresh: false, fast: dose.variant === 'fast' });
  const k = plan.world.factors[t.region];
  const warm = show.warm(t, dose);
  const low = roundLoad(dose.load * 0.9, t.step);
  return (
    <>
      <Facts rows={[
        ...(warm ? [[x.warm, warm] as [string, string]] : []),
        [x.rir, x.rirValue(dose.rir)], [x.tempo, dose.variant === 'fast' ? x.tempoFast : x.tempoSlow], [x.pct, `${Math.round(dose.pct * 100)}%`], [x.volume, `${f.num(dose.volume)} ${p.units.kg}`],
      ]} />
      {s.notes.includes('check') && dose.variant !== 'fast' && <div className="mt-3"><Note>{x.checkStrength}</Note></div>}
      {dose.variant === 'fast' ? <p className="mt-5 text-[15px] leading-relaxed text-muted">{x.fastRule}</p> : <When up={t.goal === 'maintain' ? x.strengthMaintain : x.strengthUp(dose.rir)} keep={x.strengthKeep} down={x.strengthDown} />}
      <After s={s} id={t.id} systems={p.systems[t.region]} window={[window[0] * k, window[1] * k]} />
      {!dose.light && <p className="mt-3 text-[15px] leading-relaxed text-muted"><b className="text-ink">{x.lighter}.</b> {x.lighterStrength(`${Math.max(1, Math.round(dose.sets / 2))} × ${Math.min(dose.reps, dose.range[0])}, ${show.load(t, low)}`)}</p>}
      {s.exact && <Button variant="quiet" className="mt-2 px-0" onClick={() => setEditing(true)}>{x.manual}</Button>}
      <Sheet open={editing} onClose={() => setEditing(false)} title={x.manualTitle}><Manual t={t} dose={dose} onDone={() => setEditing(false)} set={s.notes.includes('manual')} /></Sheet>
    </>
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

function RunDetails({ t, dose, s }: { t: AerobicTrack; dose: AerobicDose; s: PlannedDay }) {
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
    <>
      <Facts rows={[
        [x.effort, x.effortOf(...dose.rpe)],
        ...(dose.hr ? [[x.hr, `${dose.hr[0]}–${dose.hr[1]} ${p.units.bpm}`] as [string, string]] : []),
        [x.whole, `${dose.minutes} ${p.units.min}`],
        ...(dose.metres ? [[x.distance, `≈ ${show.distance(dose.metres)}`] as [string, string]] : []),
      ]} />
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
    </>
  );
}
export const yesterdayOf = (today: string) => shiftDay(today, -1);
