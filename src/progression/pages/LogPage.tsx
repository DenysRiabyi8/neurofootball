import { useState } from 'react';
import { useLocation } from 'wouter';
import type { Symptom } from '@/aerobic/core/types';
import { Choice, Effort, Fold, Note, NumberField, Scale, SymptomPicker } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button, IconButton, PageHead, Section, Segmented, Toggle } from '@/design-system/ui';
import { DecimalField } from '@/strength/ui/parts';
import { Minus, Plus } from 'lucide-react';
import { useFormat } from '@/aerobic/ui/useAero';
import { startDay } from '../core/engine';
import type { AerobicTrack, Pain, PgLog, PlannedDay, Scale5, SetLog, StrengthTrack } from '../core/types';
import { parseNumber, parseTime, within } from '../core/validate';
import { logSession, type Report } from '../service';
import { DecisionLine, Hold, TextField } from '../ui/parts';
import { paceToSpeed, useShow } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';
import { Gone, yesterdayOf } from './SessionPage';

interface SetText { load: string; reps: string; rir: number }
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
  const show = useShow();
  const name = useNames();
  const { input, today } = useProgression();
  const track = (id: string) => input.tracks.find((t) => t.id === id)!;
  const run = s.aerobic && (track(s.aerobic.trackId) as AerobicTrack);
  const dose = s.aerobic?.dose;
  const [yesterday, setYesterday] = useState(false);
  const [lifts, setLifts] = useState<Record<string, LiftText>>(() => Object.fromEntries(s.strength.map(({ trackId, dose: d }) => [trackId, { on: true, pain: 0, velocity: '', sets: Array.from({ length: d.sets }, () => ({ load: f.num(d.load).replace(/\s/g, ''), reps: String(d.reps), rir: Math.min(5, d.rir) })) }])));
  const [minutes, setMinutes] = useState(String(dose?.minutes ?? 45));
  const [done, setDone] = useState(dose?.work?.reps ?? 1);
  const [pain, setPain] = useState<Pain>(0);
  const [extra, setExtra] = useState({ metres: '', pace: '', watts: '', hr: '' });
  const [rpe, setRpe] = useState<number>();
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
      const sets = l.on ? l.sets.map((y): SetLog => ({ load: parseNumber(y.load) ?? NaN, reps: parseNumber(y.reps) ?? NaN, rir: y.rir })) : [];
      if (sets.some((y) => !within('load', y.load) || !(Number.isInteger(y.reps) && y.reps >= 0 && y.reps <= 30))) return setError(x.needSets);
      const velocity = parseNumber(l.velocity);
      if (l.velocity.trim() && !within('velocity', velocity)) return setError(p.problems.range);
      strength.push({ trackId, sets, pain: l.pain, ...(velocity && { velocity }) });
    }
    const time = Number(minutes);
    if (!within('minutes', time)) return setError(x.needMinutes);
    if (rpe === undefined) return setError(x.need);
    const metres = parseNumber(extra.metres);
    const watts = parseNumber(extra.watts);
    const hr = parseNumber(extra.hr);
    const pace = parseTime(extra.pace);
    const workSpeed = pace && run ? paceToSpeed(run.activity, pace) : null;
    if ((extra.pace.trim() && !(workSpeed && workSpeed > 1 && workSpeed < 40)) || (watts && !within('watts', watts)) || (hr && !(hr >= 60 && hr <= 230)) || (metres && metres > 400_000)) return setError(p.problems.range);
    setBusy(true);
    try {
      onSaved(await logSession(db, s, {
        yesterday, rpe, minutes: time, fatigue: fatigue ?? null, symptoms, strength,
        // Without intervals the share of planned minutes counts
        aerobic: dose ? { minutes: time, pain, done: dose.work ? done / dose.work.reps : Math.min(1, time / dose.minutes), ...(metres && { metres }), ...(watts && { watts }), ...(workSpeed && { workSpeed }), ...(hr && { hrAvg: hr }) } : null,
      }));
      scrollTo(0, 0);
    } catch {
      setBusy(false);
      setError(x.error);
    }
  };
  const set = (id: string, patch: Partial<LiftText>) => setLifts({ ...lifts, [id]: { ...lifts[id]!, ...patch } });

  return (
    <main className="screen">
      <PageHead title={x.title} onBack={() => history.back()} />
      {canBackdate && <div className="mt-4"><Segmented label={x.when} value={yesterday ? 1 : 0} onChange={(v) => setYesterday(v === 1)} options={[{ value: 0, label: x.today }, { value: 1, label: x.yesterday }]} /></div>}
      {s.strength.map(({ trackId, dose: d }) => {
        const l = lifts[trackId]!;
        const t = track(trackId) as StrengthTrack;
        return (
          <Section key={trackId} title={name(t)}>
            <p className="-mt-1 mb-3 text-[15px] text-muted">{x.planned}: {show.lift(t, d)}</p>
            {l.on && (
              <>
                <div className="mb-1 grid grid-cols-[28px_1fr_1fr_1fr] gap-2 text-[14px] text-muted" aria-hidden><span /><span>{p.units.kg}</span><span>{p.form.reps}</span><span>{x.rir}</span></div>
                {l.sets.map((y, i) => {
                  const change = (patch: Partial<SetText>) => set(trackId, { sets: l.sets.map((z, j) => (j === i ? { ...z, ...patch } : z)) });
                  return (
                    <div key={i} role="group" aria-label={x.set(i + 1)} className="mb-2 grid grid-cols-[28px_1fr_1fr_1fr] items-center gap-2">
                      <span className="text-muted tabular-nums" aria-hidden>{i + 1}</span>
                      <DecimalField hideLabel label={p.form.weight} value={y.load} onChange={(load) => change({ load })} />
                      <DecimalField hideLabel label={p.form.reps} value={y.reps} max={2} onChange={(reps) => change({ reps })} />
                      <select aria-label={x.rir} value={y.rir} onChange={(e) => change({ rir: Number(e.target.value) })} className="min-h-13 w-full rounded-control bg-surface px-3 text-[18px] font-semibold">{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 5 ? '5+' : n}</option>)}</select>
                    </div>
                  );
                })}
                <p className="text-[14px] text-muted">{x.rir}: {x.rirHint.toLowerCase()}</p>
                <div className="mt-2 flex gap-2">
                  <IconButton label={x.removeSet} disabled={l.sets.length < 2} onClick={() => set(trackId, { sets: l.sets.slice(0, -1) })} className="bg-surface"><Minus size={20} /></IconButton>
                  <IconButton label={x.addSet} disabled={l.sets.length > 11} onClick={() => set(trackId, { sets: [...l.sets, { ...l.sets.at(-1)! }] })} className="bg-surface"><Plus size={20} /></IconButton>
                </div>
                <div className="mt-4"><PainPicker value={l.pain} onChange={(v) => set(trackId, { pain: v })} /></div>
              </>
            )}
            <Toggle checked={!l.on} onChange={(off) => set(trackId, { on: !off })} label={x.skip} />
          </Section>
        );
      })}
      {dose && run && (
        <Section title={p.types[dose.type]}>
          <p className="-mt-1 mb-4 text-[15px] text-muted">{x.planned}: {show.run(dose)}</p>
          {dose.work && <fieldset className="mb-5"><legend className="mb-2 font-semibold">{x.done}</legend><div role="radiogroup" aria-label={x.done} className="grid grid-cols-6 gap-2">{Array.from({ length: dose.work.reps + 1 }, (_, n) => <Choice key={n} on={n === done} onClick={() => setDone(n)}>{n}</Choice>)}</div></fieldset>}
          <PainPicker value={pain} onChange={setPain} />
        </Section>
      )}
      <section className="mt-8">
        <Effort label={x.rpe} note={x.rpeNote} value={rpe} onChange={setRpe} />
        <div className="mt-6"><NumberField label={x.minutes} value={minutes} max={3} onChange={setMinutes} /></div>
      </section>
      <section className="mt-8"><SymptomPicker label={x.symptoms} value={symptoms} onChange={setSymptoms} /></section>
      <div className="mt-6 border-t border-line">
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
      {error && <div className="mt-5"><Note tone="bad" role="alert">{error}</Note></div>}
      <Button className="mt-5 w-full" disabled={busy} onClick={() => void save()}>{x.save}</Button>
    </main>
  );
}
function PainPicker({ value, onChange }: { value: Pain; onChange: (p: Pain) => void }) {
  const p = useP();
  return (
    <fieldset>
      <legend className="font-semibold">{p.log.pain}</legend>
      <p className="mt-0.5 mb-2 text-[14px] text-muted">{p.log.painNote}</p>
      <div role="radiogroup" aria-label={p.log.pain} className="grid grid-cols-3 gap-2">{([0, 1, 2] as const).map((v) => <Choice key={v} on={v === value} onClick={() => onChange(v)} className="px-1! text-[14px]! leading-tight">{p.pains[v]}</Choice>)}</div>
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
