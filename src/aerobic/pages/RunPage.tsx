import { Pause, Play, SkipForward, Square } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { db } from '@/database/db';
import { Button, cx, PageHead, Section, Sheet, Stepper, Toggle } from '@/design-system/ui';
import { useData } from '@/hooks/useData';
import { useWakeLock } from '@/hooks/useWakeLock';
import { NotFound } from '@/pages/NotFound';
import { sound } from '@/services/sound';
import { speech } from '@/services/speech';
import { mmss } from '@/utils/date';
import { paceLabel } from '../core/formulas';
import { type Prescription, prescribe, type Segment, sessionSounds, timeline } from '../core/prescribe';
import { doseAt, isProtocolId, PROTOCOLS, topLevel } from '../core/protocols';
import type { AerobicLog, Scale5, Symptom } from '../core/types';
import { saveRun, type SessionMeta } from '../service';
import { BottomBar, Effort, Note, NumberField, pulse, Scale, SymptomPicker } from '../ui/parts';
import { useDoseLabel } from '../ui/SessionInfo';
import { useA, useAero, useFormat } from '../ui/useAero';
import { useTimer } from '../ui/useTimer';

export function AerobicRun({ protocol, level, light, planned }: { protocol: string; level: string; light: string; planned: string }) {
  const { fitness, profile, plan, ready } = useAero();
  const id = isProtocolId(protocol) ? protocol : null;
  const lvl = Number(level);
  const valid = id && ready && Number.isInteger(lvl) && lvl >= 0 && lvl <= topLevel(PROTOCOLS[id]) && (!profile.hold || PROTOCOLS[id].family === 'easy');
  const p = valid ? prescribe(PROTOCOLS[id], doseAt(PROTOCOLS[id], lvl, light === '1'), fitness, profile.shuttle) : null;
  // Fixed at the start: saving changes the profile, but not the session that is on the screen
  const [fixed] = useState(p);
  const [meta] = useState<SessionMeta>(() => {
    const s = plan?.sessions.find((x) => x.id === planned);
    return { level: lvl, light: light === '1', ...(s && plan && { planned: s, plan }) };
  });
  return fixed ? <Flow p={fixed} meta={meta} /> : <NotFound />;
}

function Flow({ p, meta }: { p: Prescription; meta: SessionMeta }) {
  const [, go] = useLocation();
  const [done, setDone] = useState<{ reps: number; seconds: number; running: number } | null>(null);
  const [saved, setSaved] = useState<AerobicLog | null>(null);
  if (saved) return <DecisionView log={saved} onDone={() => go('/aerobic', { replace: true })} />;
  if (done) return <Report p={p} meta={meta} done={done} onSaved={setSaved} />;
  return <TimerView p={p} onDone={setDone} onDrop={() => go('/aerobic', { replace: true })} />;
}

function TimerView({ p, onDone, onDrop }: { p: Prescription; onDone: (x: { reps: number; seconds: number; running: number }) => void; onDrop: () => void }) {
  const a = useA();
  const r = a.run;
  const { prefs } = useData();
  const [warmup, setWarmup] = useState(true);
  const [started, setStarted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Work segments the player skipped. */
  const skipped = useRef(new Map<number, number>());
  /** Wall time spent in the session without skipped parts. */
  const jumped = useRef(0);
  const segments = useMemo(() => timeline(p, warmup), [p, warmup]);
  const events = useMemo(() => sessionSounds(segments), [segments]);
  const total = segments.at(-1)!.start + segments.at(-1)!.sec;

  const summary = (ms: number) => {
    let reps = 0;
    let running = 0;
    segments.forEach((s, i) => {
      if (s.kind !== 'work') return;
      const ran = skipped.current.get(i) ?? Math.min(s.sec, Math.max(0, ms / 1000 - s.start));
      running += ran;
      // The last second is lost to reaction time, not to weakness
      if (ran >= s.sec - 1) reps++;
    });
    return { reps, running, seconds: (ms - jumped.current) / 1000 };
  };
  const finish = (ms: number) => {
    speech.stop();
    onDone(summary(ms));
  };
  const timer = useTimer(events, total * 1000, () => {
    speech.say(r.say.finish);
    onDone(summary(total * 1000));
  });
  useWakeLock(started);

  const sec = timer.elapsed / 1000;
  const index = Math.max(0, segments.findLastIndex((s) => sec >= s.start));
  const now = segments[index]!;
  const next = segments[index + 1];
  const reps = p.dose.sets * p.dose.reps;

  const spoken = useRef(-1);
  useEffect(() => {
    if (!timer.running || spoken.current === index) return;
    spoken.current = index;
    const s = segments[index]!;
    const last = s.kind === 'work' && reps > 1 && s.set === p.dose.sets && s.rep === p.dose.reps;
    // Short intervals have no time for words, the beeps say enough
    if (last) speech.say(r.say.last);
    else if (s.kind !== 'work' && (s.kind !== 'rest' || s.sec >= 60)) speech.say(r.say[s.kind]);
  }, [index, timer.running, segments, p, r, reps]);

  if (!started) {
    const muted = !prefs.sounds || prefs.volume === 0;
    return (
      <main className="screen pb-36!">
        <PageHead title={a.protocols[p.protocol.id].name} onBack={onDrop} />
        <DosePreview p={p} />
        <div className="mt-5 space-y-3">
          {muted && <Note tone="warn">{r.soundOff}</Note>}
          <Note>{r.keep}</Note>
          {p.metres !== null && p.protocol.family !== 'easy' && <Note>{r.gps}</Note>}
        </div>
        <div className="mt-4"><Toggle label={r.warmup} note={p.protocol.family === 'easy' ? r.warmupEasy : r.warmupHint} checked={warmup} onChange={setWarmup} /></div>
        <BottomBar><Button className="w-full" onClick={() => { setStarted(true); timer.start(); }}><Play size={20} strokeWidth={2.4} />{r.begin}</Button></BottomBar>
      </main>
    );
  }

  const work = now.kind === 'work';
  const left = Math.max(0, Math.ceil(now.start + now.sec - sec - 0.001));
  const skip = () => {
    if (!next) return finish(timer.now());
    const at = timer.now();
    if (work) skipped.current.set(index, Math.max(0, at / 1000 - now.start));
    jumped.current += next.start * 1000 - at;
    timer.jump(next.start * 1000);
  };
  const askLeave = () => {
    timer.pause();
    setLeaving(true);
  };
  const progress = summary(timer.elapsed);
  const hint = { ready: '', warmup: p.protocol.family === 'easy' ? r.warmupEasy : r.warmupHint, work: '', rest: p.protocol.restMode === 'jog' ? r.jogHint : p.protocol.restMode === 'walk' ? r.walkHint : r.restHint, setRest: r.restHint, cooldown: r.cooldownHint }[now.kind];

  return (
    <>
      <main className={cx('stage text-white transition-colors duration-300', work ? 'bg-[#5433d6]' : 'bg-stage')} data-testid="aerobic-stage" data-kind={now.kind}>
        <header className="px-5 pt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden><div className="h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${Math.min(1, sec / total)})` }} /></div>
          <div className="mt-3 flex justify-between gap-4 text-[17px] font-medium tabular-nums">
            <span>{now.set > 0 && reps > 1 ? <>{p.dose.sets > 1 && <span className="block">{r.set(now.set, p.dose.sets)}</span>}<span className="block">{r.rep(now.rep, p.dose.reps)}</span></> : a.protocols[p.protocol.id].name}</span>
            <span className="text-right"><span className="block opacity-80">{r.left}</span>{mmss((total - sec) * 1000)}</span>
          </div>
        </header>
        <div className="grid min-h-0 content-center justify-items-center px-5 text-center">
          <h1 className="text-[clamp(28px,8vw,44px)] leading-tight wide-low:text-[24px]" aria-live="assertive">{timer.running ? r.kinds[now.kind] : r.paused}</h1>
          <p className="text-[clamp(96px,min(34vw,34vh),240px)] wide-low:text-[80px] leading-none font-bold tracking-[-0.04em] tabular-nums" role="timer" data-testid="aerobic-left">{left >= 60 ? mmss(left * 1000) : left}</p>
          <Target p={p} segment={work ? now : next?.kind === 'work' ? next : null} current={work} />
          {hint && <p className="mt-2 max-w-80 text-[17px] leading-snug opacity-85">{hint}</p>}
          {timer.wasHidden && <p className="mt-3 text-[15px] opacity-85">{r.hidden}</p>}
        </div>
        <footer className="mx-auto grid w-full max-w-[560px] grid-cols-[64px_1fr_64px] gap-3 px-5 pb-5">
          <button type="button" aria-label={r.finish} title={r.finish} onClick={askLeave} className="grid min-h-16 place-items-center rounded-control bg-white/15"><Square size={24} /></button>
          <button type="button" onClick={() => (timer.running ? timer.pause() : timer.start())} className="flex min-h-16 items-center justify-center gap-2.5 rounded-control bg-white text-[20px] font-bold text-[#151622]">{timer.running ? <><Pause size={24} />{r.pause}</> : <><Play size={24} />{r.resume}</>}</button>
          <button type="button" aria-label={r.skip} title={r.skip} onClick={skip} className="grid min-h-16 place-items-center rounded-control bg-white/15"><SkipForward size={24} /></button>
        </footer>
      </main>
      <Sheet open={leaving} onClose={() => setLeaving(false)} title={r.exitTitle}>
        <p className="mb-6 text-muted">{r.exitText(progress.reps, reps)}</p>
          <div className="flex flex-col gap-3">
            <Button disabled={progress.running < 1} onClick={() => finish(timer.now())}>{r.exitSave}</Button>
            <Button variant="outline" onClick={() => setLeaving(false)}>{r.stay}</Button>
            <Button variant="quiet" onClick={() => { speech.stop(); onDrop(); }}>{r.exitDrop}</Button>
          </div>
      </Sheet>
    </>
  );
}

function DosePreview({ p }: { p: Prescription }) {
  const a = useA();
  const f = useFormat();
  const label = useDoseLabel();
  return (
    <div className="mt-4 rounded-[26px] bg-surface p-5">
      <p className="text-[28px] leading-tight font-bold tracking-tight tabular-nums">{label(p.protocol.id, p.dose)}</p>
      <p className="mt-1 text-[18px] tabular-nums">{p.speed !== null ? `${f.speed(p.speed)} ${a.units.kmh}, ${paceLabel(p.speed)} ${a.units.pace}` : `${a.protocol.rpe} ${p.rpe[0]}–${p.rpe[1]} / 10`}</p>
      {p.metres !== null && <p className="mt-0.5 text-muted tabular-nums">{a.protocol.metres}: {f.num(p.metres)} {a.units.m}{p.turns > 0 && `, ${a.protocol.turns(p.turns)}`}</p>}
    </div>
  );
}

/** Large enough to read on the run. During a rest it shows what is coming. */
function Target({ p, segment, current }: { p: Prescription; segment: Segment | null; current: boolean }) {
  const a = useA();
  const f = useFormat();
  if (!segment) return null;
  return (
    <div className="mt-3 wide-low:mt-1">
      {!current && <p className="text-[16px] opacity-85">{a.run.next}</p>}
      {p.speed !== null ? (
        <p className="flex flex-wrap items-baseline justify-center gap-x-5 text-[clamp(22px,6.4vw,32px)] wide-low:text-[24px] font-bold tabular-nums">
          <span>{f.speed(p.speed)} <small className="text-[0.6em] font-medium">{a.units.kmh}</small></span>
          <span>{paceLabel(p.speed)} <small className="text-[0.6em] font-medium">{a.units.pace}</small></span>
          <span>{f.num(p.metres!)} <small className="text-[0.6em] font-medium">{a.units.m}</small></span>
        </p>
      ) : <p className="text-[24px] font-bold">{a.protocol.rpe} {p.rpe[0]}–{p.rpe[1]} / 10</p>}
      {p.hr && <p className="mt-1 text-[18px] tabular-nums opacity-90">{p.hr[0]}–{p.hr[1]} {a.units.bpm}</p>}
    </div>
  );
}

function Report({ p, meta, done, onSaved }: { p: Prescription; meta: SessionMeta; done: { reps: number; seconds: number; running: number }; onSaved: (l: AerobicLog) => void }) {
  const a = useA();
  const r = a.report;
  const planned = p.dose.sets * p.dose.reps;
  const easy = p.protocol.family === 'easy';
  // An easy run is one long interval, so its share is counted in minutes
  const plannedMin = Math.round(p.dose.work / 60);
  const [reps, setReps] = useState(easy ? Math.min(plannedMin, Math.round(done.running / 60)) : done.reps);
  const [rpe, setRpe] = useState<number>();
  const [rpeLast, setRpeLast] = useState<number>();
  const [marks, setMarks] = useState<Partial<Record<'fatigue' | 'wellbeing' | 'recovery', Scale5>>>({});
  const [hr, setHr] = useState({ avg: '', peak: '' });
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const save = async () => {
    const { fatigue, wellbeing, recovery } = marks;
    if (rpe === undefined || !fatigue || !wellbeing || !recovery) return setError(r.need);
    if (saving.current) return;
    saving.current = true;
    try {
      const log = await saveRun(db, p, {
        doneReps: easy ? reps / plannedMin : reps, minutes: Math.max(1, Math.round(done.seconds / 60)), rpe, rpeLast, fatigue, wellbeing, recovery, symptoms, hrAvg: pulse(hr.avg) ?? undefined, hrPeak: pulse(hr.peak) ?? undefined,
      }, meta);
      scrollTo(0, 0);
      onSaved(log);
    } catch {
      setError(r.error);
    } finally {
      saving.current = false;
    }
  };
  useEffect(() => { scrollTo(0, 0); }, []);
  return (
    <main className="screen pb-36!">
      <h1 className="mt-4 mb-5 text-[32px] leading-tight">{r.title}</h1>
      <div className="space-y-7">
        <Stepper label={easy ? r.doneMinutes : r.done} value={reps} options={Array.from({ length: (easy ? plannedMin : planned) + 1 }, (_, i) => i)} format={(v) => (easy ? `${v} ${a.units.min}` : `${v} / ${planned}`)} onChange={setReps} />
        <Effort label={r.rpe} note={r.rpeNote} value={rpe} onChange={setRpe} />
        {!easy && <Effort label={r.rpeLast} value={rpeLast} onChange={setRpeLast} />}
        {(['fatigue', 'wellbeing', 'recovery'] as const).map((k) => <Scale key={k} text={r[k]} value={marks[k]} onChange={(v) => setMarks({ ...marks, [k]: v })} />)}
        <fieldset>
          <legend className="mb-2 font-semibold">{r.optional}</legend>
          <div className="grid grid-cols-2 items-end gap-3"><NumberField label={r.hrAvg} max={3} value={hr.avg} onChange={(avg) => setHr({ ...hr, avg })} /><NumberField label={r.hrPeak} max={3} value={hr.peak} onChange={(peak) => setHr({ ...hr, peak })} /></div>
        </fieldset>
        <SymptomPicker label={r.symptoms} value={symptoms} onChange={setSymptoms} />
      </div>
      <BottomBar><div className="w-full">{error && <p role="alert" className="mb-2 text-center text-[15px] text-red-ink">{error}</p>}<Button className="w-full" onClick={() => void save()}>{r.save}</Button></div></BottomBar>
    </main>
  );
}

function DecisionView({ log, onDone }: { log: AerobicLog; onDone: () => void }) {
  const a = useA();
  const d = a.decision;
  const label = useDoseLabel();
  const x = log.decision!;
  const protocol = PROTOCOLS[log.protocolId!];
  useEffect(() => { sound.play('ok'); }, []);
  return (
    <main className="screen pb-36!" data-testid="decision">
      <p className="mt-6 text-muted" role="status">{d.title}. {d.load}: {a.load(log.load)}</p>
      <h1 className={cx('mt-1 text-[32px] leading-tight', x.action === 'pause' && 'text-red-ink')}>{d.actions[x.action]}</h1>
      {x.action !== 'pause' && x.action !== 'easy' && (
        <Section title={d.next} className="mt-7">
          <p className="flex flex-wrap items-baseline gap-x-3 text-[24px] font-bold tabular-nums">
            {x.from !== x.to && <s className="text-[18px] font-medium text-muted">{label(protocol.id, doseAt(protocol, x.from))}</s>}{label(protocol.id, doseAt(protocol, x.to))}
          </p>
        </Section>
      )}
      <Section title={d.why} className="mt-7"><ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{x.reasons.map((k) => <li key={k}>{d.reasons[k]}</li>)}</ul></Section>
      <p className="mt-6 text-[14px] leading-relaxed text-muted">{d.own}</p>
      <BottomBar><Button className="w-full" onClick={onDone}>{d.done}</Button></BottomBar>
    </main>
  );
}

