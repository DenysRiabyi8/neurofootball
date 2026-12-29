import { type ReactNode, useState } from 'react';
import { useLocation } from 'wouter';
import type { Symptom } from '@/aerobic/core/types';
import { BottomBar, Choice, Fold, NumberField, Scale, SymptomPicker } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button, cx, IconButton, PageHead, Segmented, Toggle } from '@/design-system/ui';
import { DecimalField } from '@/strength/ui/parts';
import { Minus, Plus } from 'lucide-react';
import { useFormat } from '@/aerobic/ui/useAero';
import { startDay } from '../core/engine';
import type { AerobicTrack, Pain, PgLog, PlannedDay, Scale5, SetLog } from '../core/types';
import { parseNumber, parseTime, within } from '../core/validate';
import { logSession, type Report } from '../service';
import { DecisionLine, Hold, TextField } from '../ui/parts';
import { paceToSpeed } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';
import { useWhy } from '../ui/useWhy';
import { Gone, yesterdayOf } from './SessionPage';

interface SetText { load: string; reps: string }
interface LiftText { on: boolean; sets: SetText[]; pain: Pain; velocity: string }

export function LogPage({ id }: { id: string }) {
  const p = useP();
  const { plan, hold } = useProgression();
  const [, go] = useLocation();
  // The plan changes as soon as the record is saved, the page keeps what it was opened with
  const [s] = useState(() => plan.days.find((d) => d.key === id && d.exact));
  const [saved, setSaved] = useState<PgLog | null>(null);
  if (saved) return <Saved log={saved} />;
  if (hold) return <main className="screen"><PageHead title={p.title} onBack={() => go('/progression')} /><Hold /></main>;
  return s ? <Form s={s} onSaved={setSaved} /> : <Gone />;
}

function Form({ s, onSaved }: { s: PlannedDay; onSaved: (l: PgLog) => void }) {
  const p = useP();
  const x = p.log;
  const f = useFormat();
  const why = useWhy();
  const name = useNames();
  const { input, today } = useProgression();
  const track = (id: string) => input.tracks.find((t) => t.id === id)!;
  const run = s.aerobic && (track(s.aerobic.trackId) as AerobicTrack);
  const dose = s.aerobic?.dose;
  const [yesterday, setYesterday] = useState(false);
  const [planned] = useState((): Record<string, LiftText> => Object.fromEntries(s.strength.map(({ trackId, dose: d }) => [trackId, { on: true, pain: 0, velocity: '', sets: Array.from({ length: d.sets }, () => ({ load: f.num(d.load).replace(/\s/g, ''), reps: String(d.reps) })) }])));
  const [lifts, setLifts] = useState(planned);
  const [minutes, setMinutes] = useState(String(dose?.minutes ?? 45));
  const [done, setDone] = useState(dose?.work?.reps ?? 1);
  const [pain, setPain] = useState<Pain>(0);
  const [extra, setExtra] = useState({ metres: '', pace: '', watts: '', hr: '' });
  const [rpe, setRpe] = useState<number>();
  // Nothing is assumed about the plan's own numbers until the person says it went differently
  const [changed, setChanged] = useState(false);
  const [left, setLeft] = useState<Record<string, number>>({});
  const [bad, setBad] = useState<boolean>();
  const [fatigue, setFatigue] = useState<Scale5>();
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const day = yesterdayOf(today);
  const canBackdate = input.tracks.every((t) => startDay(t) <= day) && !input.logs.some((l) => l.day >= day && l.kind === s.kind);

  const save = async () => {
    const strength: Report['strength'] = [];
    for (const { trackId } of s.strength) {
      const l = lifts[trackId]!;
      if (l.on && left[trackId] === undefined) return setError(x.needLeft);
      const sets = l.on ? l.sets.map((y): SetLog => ({ load: parseNumber(y.load) ?? NaN, reps: parseNumber(y.reps) ?? NaN, rir: left[trackId]! })) : [];
      if (sets.some((y) => !within('load', y.load) || !(Number.isInteger(y.reps) && y.reps >= 0 && y.reps <= 30))) return setError(x.needSets);
      const velocity = parseNumber(l.velocity);
      if (l.velocity.trim() && !within('velocity', velocity)) return setError(p.problems.range);
      strength.push({ trackId, sets, pain: bad ? l.pain : 0, ...(velocity && { velocity }) });
    }
    const time = Number(minutes);
    if (!within('minutes', time)) return setError(x.needMinutes);
    if (rpe === undefined) return setError(x.need);
    if (bad === undefined) return setError(x.needBad);
    if (bad && !symptoms.length && !pain && !s.strength.some(({ trackId }) => lifts[trackId]!.pain)) return setError(x.needWhat);
    const metres = parseNumber(extra.metres);
    const watts = parseNumber(extra.watts);
    const hr = parseNumber(extra.hr);
    const pace = parseTime(extra.pace);
    const workSpeed = pace && run ? paceToSpeed(run.activity, pace) : null;
    if ((extra.pace.trim() && !(workSpeed && workSpeed > 1 && workSpeed < 40)) || (watts && !within('watts', watts)) || (hr && !(hr >= 60 && hr <= 230)) || (metres && metres > 400_000)) return setError(p.problems.range);
    setBusy(true);
    try {
      onSaved(await logSession(db, s, {
        yesterday, rpe, minutes: time, fatigue: fatigue ?? null, symptoms: bad ? symptoms : [], strength,
        // Without intervals the share of planned minutes counts
        aerobic: dose ? { minutes: time, pain: bad ? pain : 0, done: dose.work ? done / dose.work.reps : Math.min(1, time / dose.minutes), ...(metres && { metres }), ...(watts && { watts }), ...(workSpeed && { workSpeed }), ...(hr && { hrAvg: hr }) } : null,
      }));
      scrollTo(0, 0);
    } catch {
      setBusy(false);
      setError(x.error);
    }
  };
  const set = (id: string, patch: Partial<LiftText>) => setLifts({ ...lifts, [id]: { ...lifts[id]!, ...patch } });
  /** Back to the numbers of the plan. */
  const asPlanned = () => {
    setChanged(false);
    setLifts(planned);
    setMinutes(String(dose?.minutes ?? 45));
    setDone(dose?.work?.reps ?? 1);
  };
  const many = s.strength.length > 1;
  const target = dose && FEEL.flatMap((v, i) => (v >= dose.rpe[0] && v <= dose.rpe[1] ? [x.feel[i]!.toLowerCase()] : []));

  return (
    <main className="screen pb-36!" onClick={() => error && setError('')}>
      <PageHead title={x.title} onBack={() => history.back()} />
      <p className="mt-1 leading-relaxed text-muted">{why.title(s)}: {why.brief(s)}</p>
      {canBackdate && <div className="mt-4"><Segmented label={x.when} value={yesterday ? 1 : 0} onChange={(v) => setYesterday(v === 1)} options={[{ value: 0, label: x.today }, { value: 1, label: x.yesterday }]} /></div>}
      <div role="radiogroup" aria-label={x.title} className="mt-5 grid gap-2">
        <Choice on={!changed} onClick={asPlanned}>{x.asPlanned}</Choice>
        <Choice on={changed} onClick={() => setChanged(true)}>{x.different}</Choice>
      </div>

      {changed && s.strength.map(({ trackId }) => {
        const l = lifts[trackId]!;
        return (
          <section key={trackId} className="mt-6">
            <h2 className="mb-2 text-[19px]">{many ? name(track(trackId)) : x.whatDone}</h2>
            {l.on && (
              <>
                <div className="mb-1 grid grid-cols-[28px_1fr_1fr] gap-2 text-[14px] text-muted" aria-hidden><span /><span>{p.units.kg}</span><span>{p.form.reps}</span></div>
                {l.sets.map((y, i) => {
                  const change = (patch: Partial<SetText>) => set(trackId, { sets: l.sets.map((z, j) => (j === i ? { ...z, ...patch } : z)) });
                  return (
                    <div key={i} role="group" aria-label={x.set(i + 1)} className="mb-2 grid grid-cols-[28px_1fr_1fr] items-center gap-2">
                      <span className="text-muted tabular-nums" aria-hidden>{i + 1}</span>
                      <DecimalField hideLabel label={p.form.weight} value={y.load} onChange={(load) => change({ load })} />
                      <DecimalField hideLabel label={p.form.reps} value={y.reps} max={2} onChange={(reps) => change({ reps })} />
                    </div>
                  );
                })}
                <div className="mt-2 flex gap-2">
                  <IconButton label={x.removeSet} disabled={l.sets.length < 2} onClick={() => set(trackId, { sets: l.sets.slice(0, -1) })} className="bg-surface"><Minus size={20} /></IconButton>
                  <IconButton label={x.addSet} disabled={l.sets.length > 11} onClick={() => set(trackId, { sets: [...l.sets, { ...l.sets.at(-1)! }] })} className="bg-surface"><Plus size={20} /></IconButton>
                </div>
              </>
            )}
            {many && <Toggle checked={!l.on} onChange={(off) => set(trackId, { on: !off })} label={x.skip} />}
          </section>
        );
      })}
      {changed && (
        <div className="mt-6 space-y-6">
          {dose?.work && <fieldset><legend className="mb-2 font-semibold">{x.done}</legend><div role="radiogroup" aria-label={x.done} className="grid grid-cols-6 gap-2">{Array.from({ length: dose.work.reps + 1 }, (_, n) => <Choice key={n} on={n === done} onClick={() => setDone(n)}>{n}</Choice>)}</div></fieldset>}
          <NumberField label={x.minutes} value={minutes} max={3} onChange={setMinutes} />
        </div>
      )}

      {s.strength.filter(({ trackId }) => lifts[trackId]!.on).map(({ trackId }) => (
        <Ask key={trackId} title={many ? `${name(track(trackId))}: ${x.left.toLowerCase()}` : x.left} note={x.leftNote} className="grid-cols-5">
          {[0, 1, 2, 3, 4].map((n) => <Choice key={n} on={left[trackId] === n} onClick={() => setLeft({ ...left, [trackId]: n })} label={n === 4 ? '4+' : String(n)}>{n === 4 ? '4+' : n}</Choice>)}
        </Ask>
      ))}
      <Ask title={x.rpe} note={target && x.shouldBe(target)} className="grid-cols-2">
        {FEEL.map((v, i) => <Choice key={v} on={rpe === v} onClick={() => setRpe(v)}>{x.feel[i]}</Choice>)}
      </Ask>
      <Ask title={x.bad} note={x.painNote} className="grid-cols-2">
        <Choice on={bad === false} onClick={() => setBad(false)}>{x.no}</Choice>
        <Choice on={bad === true} onClick={() => setBad(true)}>{x.yes}</Choice>
      </Ask>
      {bad && (
        <div className="mt-6 space-y-6">
          {s.strength.map(({ trackId }) => <PainPicker key={trackId} name={many ? name(track(trackId)) : undefined} value={lifts[trackId]!.pain} onChange={(v) => set(trackId, { pain: v })} />)}
          {run && <PainPicker value={pain} onChange={setPain} />}
          <SymptomPicker label={x.symptoms} value={symptoms} onChange={setSymptoms} />
        </div>
      )}
      <div className="mt-7 border-t border-line">
        <Fold title={x.more}>
          <div className="space-y-5">
            <Scale text={x.fatigue} value={fatigue} onChange={setFatigue} />
            {run && (
              <div className="grid grid-cols-2 items-end gap-3">
                {run.activity !== 'bike' && <NumberField label={x.metres} value={extra.metres} max={6} onChange={(metres) => setExtra({ ...extra, metres })} />}
                {dose?.work && run.activity === 'bike' && <NumberField label={x.workWatts} value={extra.watts} onChange={(watts) => setExtra({ ...extra, watts })} />}
                {dose?.work && dose.target && run.activity !== 'bike' && <TextField label={x.workPace} value={extra.pace} max={6} numeric onChange={(pace) => setExtra({ ...extra, pace })} />}
                <NumberField label={x.hr} value={extra.hr} max={3} onChange={(hr) => setExtra({ ...extra, hr })} />
              </div>
            )}
            {s.strength.map(({ trackId }) => <div key={trackId}><DecimalField label={`${name(track(trackId))}: ${x.velocity.toLowerCase()}`} value={lifts[trackId]!.velocity} onChange={(velocity) => set(trackId, { velocity })} /><p className="mt-1 text-[14px] text-muted">{x.velocityNote}</p></div>)}
          </div>
        </Fold>
      </div>
      <BottomBar><div className="flex-1">{error && <p role="alert" className="mb-2 text-[15px] leading-snug text-red-ink">{error}</p>}<Button className="w-full" disabled={busy} onClick={() => void save()}>{x.save}</Button></div></BottomBar>
    </main>
  );
}
const FEEL = [2, 3, 5, 7, 9, 10];
const Ask = ({ title, note, className, children }: { title: string; note?: string; className: string; children: ReactNode }) => (
  <fieldset className="mt-8">
    <legend className="text-[19px] leading-snug font-semibold tracking-tight">{title}</legend>
    {note && <p className="mt-1 text-[14px] leading-snug text-muted">{note}</p>}
    <div role="radiogroup" aria-label={title} className={cx('mt-3 grid gap-2', className)}>{children}</div>
  </fieldset>
);
function PainPicker({ name, value, onChange }: { name?: string; value: Pain; onChange: (p: Pain) => void }) {
  const p = useP();
  return (
    <fieldset>
      <legend className="font-semibold">{name ? `${p.log.pain}: ${name.toLowerCase()}` : p.log.pain}</legend>
      <div role="radiogroup" aria-label={p.log.pain} className="mt-2 grid grid-cols-3 gap-2">{([0, 1, 2] as const).map((v) => <Choice key={v} on={v === value} onClick={() => onChange(v)} className="px-1! text-[14px]! leading-tight">{p.pains[v]}</Choice>)}</div>
    </fieldset>
  );
}

/** What was decided about each part, right after saving. */
function Saved({ log }: { log: PgLog }) {
  const p = useP();
  const name = useNames();
  const { input, hold } = useProgression();
  const [, go] = useLocation();
  const track = (id: string) => input.tracks.find((t) => t.id === id);
  const parts = [...log.strength, ...(log.aerobic ? [log.aerobic] : [])];
  const check = log.aerobic?.planned.type === 'check' && !hold && log.aerobic.trackId;
  return (
    <main className="screen">
      <PageHead title={p.log.resultTitle} onBack={() => go('/progression', { replace: true })} />
      {hold && <Hold />}
      <div className="mt-5 space-y-5 rounded-[26px] bg-surface p-5">{parts.map((e) => <DecisionLine key={e.trackId} d={e.decision} track={track(e.trackId)} name={name(track(e.trackId))} />)}</div>
      {check && <Button className="mt-5 w-full" onClick={() => go(`/progression/track/${check}/result`, { replace: true })}>{p.log.checkDone}</Button>}
      <Button variant={check ? 'outline' : 'primary'} className="mt-3 w-full" onClick={() => go('/progression', { replace: true })}>{p.back}</Button>
    </main>
  );
}
