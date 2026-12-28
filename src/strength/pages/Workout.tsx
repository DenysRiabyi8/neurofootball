import { Check, Ellipsis, Info, Play, Square } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { BottomBar, Choice, Effort, Note, Scale, SymptomPicker } from '@/aerobic/ui/parts';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { type TimerEvent, useTimer } from '@/aerobic/ui/useTimer';
import { speech } from '@/services/speech';
import { db } from '@/database/db';
import { Button, cx, Section, Sheet, Stepper } from '@/design-system/ui';
import { useData } from '@/hooks/useData';
import { useWakeLock } from '@/hooks/useWakeLock';
import { NotFound } from '@/pages/NotFound';
import { sound } from '@/services/sound';
import { mmss } from '@/utils/date';
import { nextSet } from '../core/adapt';
import { EXERCISES } from '../core/exercises';
import type { Item, ItemLog, Scale5, SetLog, StrengthDraft, StrengthLog, Symptom } from '../core/types';
import { saveDraft, saveStrengthSession } from '../service';
import { toNumber, useKg, WeightField } from '../ui/parts';
import { useS, useStrength } from '../ui/useStrength';

type View = 'set' | 'log' | 'rest' | 'report';
/** The top answer means "many": people cannot tell 7 repetitions from 10 (Halperin 2022). */
const RESERVE = [0, 1, 2, 3, 4, 5, 6, 7];

export function Workout() {
  const { calendar } = useStrength();
  // Read once from the disk: the live copy may be late after the start and changes after every set
  const [first, setFirst] = useState<StrengthDraft | null | undefined>();
  useEffect(() => {
    db.strDraft.get('me').then((d) => setFirst(d ?? null), () => setFirst(null));
  }, []);
  const [saved, setSaved] = useState<StrengthLog | null>(null);
  const [, go] = useLocation();
  if (saved) return <DecisionView log={saved} onDone={() => go('/strength', { replace: true })} />;
  if (first === undefined) return null;
  return first && !calendar.hold ? <Flow first={first} onSaved={setSaved} /> : <NotFound />;
}

/** The next exercise with sets left, starting from `from`. */
const following = (d: StrengthDraft, from: number) => d.items.findIndex((item, i) => i >= from && !d.pain[i] && d.done[i]!.length < item.sets);

function Flow({ first, onSaved }: { first: StrengthDraft; onSaved: (l: StrengthLog) => void }) {
  const s = useS();
  const [draft, setDraft] = useState(first);
  const [view, setView] = useState<View>(() => (following(first, first.index) < 0 ? 'report' : 'set'));
  const [hint, setHint] = useState('');
  const [seconds, setSeconds] = useState<number | null>(null);
  const [rest, setRest] = useState(0);
  const [failed, setFailed] = useState(false);
  const f = useFormat();
  const { profile } = useStrength();
  const [, go] = useLocation();
  useWakeLock(view !== 'report');

  const index = Math.max(0, following(draft, draft.index));
  const item = draft.items[index]!;
  const sets = draft.done[index]!;

  const keep = (d: StrengthDraft) => {
    setDraft(d);
    saveDraft(db, d).then(() => setFailed(false), () => setFailed(true));
  };
  const open = (v: View) => {
    scrollTo(0, 0);
    setView(v);
  };
  const record = (log: SetLog) => {
    const d = { ...draft, done: draft.done.map((x, i) => (i === index ? [...x, log] : x)), index };
    const next = following(d, index);
    const again = next === index ? nextSet(item, log, profile.step) : null;
    setHint(again ? s.run[again.why](f.num(again.load)) : '');
    setSeconds(null);
    keep(d);
    if (next < 0) return open('report');
    setRest(item.rest);
    open('rest');
  };
  const leaveItem = (pain: boolean) => {
    // A skipped exercise keeps its sets; the index moves on, so it is not offered again
    const d = { ...draft, pain: draft.pain.map((p, i) => (i === index ? pain || p : p)), index: index + 1 };
    setHint('');
    setSeconds(null);
    keep(d);
    open(following(d, d.index) < 0 ? 'report' : 'set');
  };
  const undo = () => {
    const at = sets.length ? index : draft.done.findLastIndex((x) => x.length > 0);
    if (at < 0) return;
    setHint('');
    keep({ ...draft, index: at, done: draft.done.map((x, i) => (i === at ? x.slice(0, -1) : x)) });
    open('set');
  };

  if (view === 'report') return <Report draft={draft} onSaved={onSaved} />;
  if (view === 'log') return <LogForm key={`${index}-${sets.length}`} item={item} last={sets.at(-1)} seconds={seconds} onBack={() => open('set')} onSave={record} />;
  if (view === 'rest') return <Rest key={`${index}-${sets.length}`} sec={rest} item={item} set={sets.length + 1} hint={hint} failed={failed} onDone={() => open('set')} />;
  return (
    <SetView key={`${index}-${sets.length}`} item={item} index={index} count={draft.items.length} sets={sets} canUndo={draft.done.some((x) => x.length > 0)}
      onDone={(sec) => {
        if (EXERCISES[item.exerciseId].jump) return record({ load: item.load, reps: item.reps, rir: null });
        if (sec === item.reps) return record({ load: null, reps: sec, rir: null });
        setSeconds(sec);
        open('log');
      }}
      onPain={() => leaveItem(true)} onSkip={() => leaveItem(false)} onUndo={undo} onFinish={() => open('report')} onLeave={() => go('/strength', { replace: true })} />
  );
}

/** Follows the last set and its hint. Before the first set it is the planned weight. */
const loadNow = (item: Item, last: SetLog | undefined, step: number) => (last ? (nextSet(item, last, step)?.load ?? last.load) : item.load);

const STAGE = 'stage text-white transition-colors duration-300';

function SetView({ item, index, count, sets, canUndo, onDone, onPain, onSkip, onUndo, onFinish, onLeave }: {
  item: Item; index: number; count: number; sets: SetLog[]; canUndo: boolean; onDone: (seconds: number | null) => void; onPain: () => void; onSkip: () => void; onUndo: () => void; onFinish: () => void; onLeave: () => void;
}) {
  const s = useS();
  const r = s.run;
  const kg = useKg();
  const [sheet, setSheet] = useState<'more' | 'how' | 'pain' | null>(null);
  // A sheet reports its closing late, when the next one may already be open
  const close = (which: typeof sheet) => () => setSheet((now) => (now === which ? null : now));
  const [holding, setHolding] = useState(false);
  const x = EXERCISES[item.exerciseId];
  const text = s.exercises[item.exerciseId];
  const { profile } = useStrength();
  const load = loadNow(item, sets.at(-1), profile.step);
  if (holding) return <HoldView item={item} onDone={onDone} />;
  return (
    <>
      <main className={cx(STAGE, 'bg-[#5433d6]')} data-testid="strength-set">
        <header className="flex items-start justify-between gap-4 px-5 pt-4 text-[17px] font-medium tabular-nums">
          <span><span className="block">{r.set(sets.length + 1, item.sets)}</span><span className="block opacity-80">{r.exercise(index + 1, count)}</span></span>
          <span className="flex gap-2">
            <button type="button" aria-label={r.howTo} title={r.howTo} onClick={() => setSheet('how')} className="grid size-12 place-items-center rounded-control bg-white/15"><Info size={24} /></button>
            <button type="button" aria-label={r.more} title={r.more} onClick={() => setSheet('more')} className="grid size-12 place-items-center rounded-control bg-white/15"><Ellipsis size={24} /></button>
          </span>
        </header>
        <div className="grid min-h-0 content-center justify-items-center px-5 text-center">
          <h1 className="max-w-[16ch] text-[clamp(26px,7.4vw,40px)] leading-tight text-balance wide-low:max-w-none wide-low:text-[24px]">{text.name}</h1>
          <p className="mt-3 text-[clamp(88px,min(30vw,28vh),190px)] leading-none font-bold tracking-[-0.04em] tabular-nums wide-low:text-[72px]">{item.reps}{item.unit === 'sec' && <small className="text-[0.4em] font-medium"> {r.sec}</small>}</p>
          {item.unit === 'reps' && <p className="text-[19px] font-medium">{s.reps(item.reps).replace(/^\d+\s*/, '')}</p>}
          {x.load !== 'none' && <p className="mt-2 text-[clamp(26px,8vw,38px)] leading-tight font-bold tabular-nums wide-low:text-[24px]">{load === null ? r.find : kg(item.exerciseId, load)}</p>}
          <p className="mt-2 text-[17px] leading-snug opacity-85">{[x.sided && s.perSide, load && x.load === 'hand' && s.perHand, item.rir && s.session.reserve(...item.rir), x.jump && r.fast].filter(Boolean).join(', ')}</p>
        </div>
        <footer className="mx-auto w-full max-w-[560px] px-5 pb-5">
          <button type="button" onClick={() => { sound.unlock(); if (item.unit === 'sec') setHolding(true); else onDone(null); }} className="flex min-h-18 w-full items-center justify-center gap-2.5 rounded-control bg-white text-[21px] font-bold text-[#151622]">{item.unit === 'sec' ? <><Play size={24} />{r.hold}</> : <><Check size={24} strokeWidth={3} />{r.finishSet}</>}</button>
        </footer>
      </main>
      <Sheet open={sheet === 'how'} onClose={close('how')} title={text.name}><Technique id={item.exerciseId} /></Sheet>
      <Sheet open={sheet === 'more'} onClose={close('more')} title={r.more}>
        <div className="flex flex-col gap-3">
          <Button variant="soft" onClick={onSkip}>{r.skip}</Button>
          <Button variant="soft" onClick={() => setSheet('pain')}>{r.pain}</Button>
          {canUndo && <Button variant="soft" onClick={onUndo}>{r.undo}</Button>}
          <Button variant="outline" onClick={onLeave}>{r.leave}</Button>
          <Button variant="quiet" disabled={!canUndo} onClick={onFinish}>{r.finish}</Button>
        </div>
      </Sheet>
      <Sheet open={sheet === 'pain'} onClose={close('pain')} title={r.pain}><p className="mb-5 leading-relaxed text-muted">{r.painText}</p><Button className="w-full" onClick={onPain}>{r.pain}</Button></Sheet>
    </>
  );
}

export function Technique({ id }: { id: Item['exerciseId'] }) {
  const s = useS();
  const x = s.exercises[id];
  return (
    <div className="space-y-5">
      <ol className="list-decimal space-y-2 pl-6 leading-snug marker:font-bold marker:text-violet-ink">{x.how.map((h) => <li key={h}>{h}</li>)}</ol>
      <div><h3 className="mb-1.5 text-[17px]">{s.library.mistakes}</h3><ul className="list-disc space-y-1.5 pl-5 leading-snug text-muted marker:text-violet-ink">{x.mistakes.map((m) => <li key={m}>{m}</li>)}</ul></div>
      {x.note && <Note>{x.note}</Note>}
    </div>
  );
}

const PREP = 5;
/** Planks and holds: a countdown, and a pause to change sides. */
function HoldView({ item, onDone }: { item: Item; onDone: (seconds: number) => void }) {
  const s = useS();
  const r = s.run;
  const { sided } = EXERCISES[item.exerciseId];
  const parts = useMemo(() => {
    const list: { kind: 'ready' | 'go' | 'switch'; from: number; sec: number }[] = [{ kind: 'ready', from: 0, sec: PREP }, { kind: 'go', from: PREP, sec: item.reps }];
    if (sided) list.push({ kind: 'switch', from: PREP + item.reps, sec: PREP }, { kind: 'go', from: 2 * PREP + item.reps, sec: item.reps });
    return list;
  }, [item.reps, sided]);
  const events = useMemo<TimerEvent[]>(() => parts.flatMap((p): TimerEvent[] => (p.kind === 'go' ? [{ at: p.from * 1000, cue: 'go' }, { at: (p.from + p.sec) * 1000, cue: 'finish' }] : [3, 2, 1].map((n) => ({ at: (p.from + p.sec - n) * 1000, cue: 'count' as const })))), [parts]);
  const total = parts.at(-1)!.from + parts.at(-1)!.sec;
  const timer = useTimer(events, total * 1000, () => onDone(item.reps));
  const { start } = timer;
  useEffect(() => void start(), [start]);
  const sec = timer.elapsed / 1000;
  const now = parts.findLast((p) => sec >= p.from)!;
  const stop = () => {
    const t = timer.pause() / 1000;
    const p = parts.findLast((y) => t >= y.from)!;
    onDone(p.kind === 'go' ? Math.floor(t - p.from) : 0);
  };
  return (
    <main className={cx(STAGE, now.kind === 'go' ? 'bg-[#5433d6]' : 'bg-stage')} data-testid="strength-hold">
      <header className="px-5 pt-5 text-[18px] font-medium">{s.exercises[item.exerciseId].name}</header>
      <div className="grid min-h-0 content-center justify-items-center px-5 text-center">
        <h1 className="text-[clamp(28px,8vw,44px)] leading-tight" aria-live="assertive">{{ ready: r.holdReady, go: r.holdGo, switch: r.holdSwitch }[now.kind]}</h1>
        <p className="text-[clamp(96px,min(34vw,34vh),240px)] leading-none font-bold tracking-[-0.04em] tabular-nums wide-low:text-[80px]" role="timer">{Math.max(0, Math.ceil(now.from + now.sec - sec - 0.001))}</p>
      </div>
      <footer className="mx-auto w-full max-w-[560px] px-5 pb-5"><button type="button" onClick={stop} className="flex min-h-18 w-full items-center justify-center gap-2.5 rounded-control bg-white text-[21px] font-bold text-[#151622]"><Square size={22} />{r.holdStop}</button></footer>
    </main>
  );
}

function LogForm({ item, last, seconds, onBack, onSave }: { item: Item; last?: SetLog; seconds: number | null; onBack: () => void; onSave: (s: SetLog) => void }) {
  const s = useS();
  const r = s.run;
  const f = useFormat();
  const { profile } = useStrength();
  const { load: kind } = EXERCISES[item.exerciseId];
  const loaded = kind !== 'none';
  const start = loadNow(item, last, profile.step);
  const [load, setLoad] = useState(start === null ? '' : f.num(start).replace(/\s/g, ''));
  const [reps, setReps] = useState(seconds ?? item.reps);
  const [rir, setRir] = useState<number>();
  const kg = toNumber(load);
  const ok = (!loaded || (kg >= 0 && kg <= 500 && (kind === 'belt' || kg > 0))) && (rir !== undefined || !item.rir || reps === 0);
  return (
    <main className="screen pb-36!" data-testid="strength-log">
      <h1 className="mt-4 text-[28px] leading-tight">{s.exercises[item.exerciseId].name}</h1>
      <div className="mt-6 space-y-7">
        {loaded && <WeightField label={kind === 'hand' ? s.test.loadHand : kind === 'belt' ? s.test.loadBelt : r.weight} value={load} step={kind === 'hand' ? 1 : profile.step} onChange={setLoad} />}
        <Stepper label={item.unit === 'sec' ? r.doneSec : r.done} value={reps} options={Array.from({ length: Math.max(31, item.reps + 11) }, (_, i) => i)} format={String} onChange={setReps} />
        {item.rir && reps > 0 && (
          <fieldset>
            <legend className="font-semibold">{r.reserve}</legend>
            <p className="mt-1 mb-2.5 text-[14px] text-muted">{r.reserveNote}</p>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={r.reserve}>{RESERVE.map((v) => <Choice key={v} on={v === rir} onClick={() => setRir(v)}>{v === 7 ? r.many : v}</Choice>)}</div>
          </fieldset>
        )}
      </div>
      <BottomBar><Button variant="outline" onClick={onBack}>{s.common.back}</Button><Button className="flex-1" disabled={!ok} onClick={() => { sound.unlock(); onSave({ load: loaded ? kg : null, reps, rir: item.rir && reps > 0 ? rir! : null }); }}>{r.saveSet}</Button></BottomBar>
    </main>
  );
}

function Rest({ sec, item, set, hint, failed, onDone }: { sec: number; item: Item; set: number; hint: string; failed: boolean; onDone: () => void }) {
  const s = useS();
  const r = s.run;
  const kg = useKg();
  const { prefs } = useData();
  const [extra, setExtra] = useState(0);
  const total = (sec + extra) * 1000;
  const events = useMemo<TimerEvent[]>(() => [...[3, 2, 1].map((n) => ({ at: total - n * 1000, cue: 'count' as const })), { at: total, cue: 'go' }], [total]);
  const timer = useTimer(events, total, () => {
    speech.say(r.sayNext);
    onDone();
  });
  const { start, jump, now } = timer;
  useEffect(() => void start(), [start]);
  // More rest moves the signals too
  const added = useRef(0);
  useEffect(() => {
    if (extra !== added.current) {
      added.current = extra;
      jump(now());
    }
  }, [extra, jump, now]);
  const left = Math.max(0, Math.ceil((total - timer.elapsed) / 1000 - 0.001));
  const muted = !prefs.sounds || prefs.volume === 0;
  return (
    <main className={cx(STAGE, 'bg-stage')} data-testid="strength-rest">
      <header className="px-5 pt-4"><div className="h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden><div className="h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${Math.min(1, timer.elapsed / total)})` }} /></div></header>
      <div className="grid min-h-0 content-center justify-items-center px-5 text-center">
        <h1 className="text-[clamp(28px,8vw,44px)] leading-tight wide-low:text-[24px]">{r.restTitle}</h1>
        <p className="text-[clamp(88px,min(30vw,32vh),220px)] leading-none font-bold tracking-[-0.04em] tabular-nums wide-low:text-[80px]" role="timer" data-testid="strength-left">{mmss(left * 1000)}</p>
        <p className="mt-4 text-[16px] opacity-85">{r.next}, {r.set(set, item.sets).toLowerCase()}</p>
        <p className="text-[22px] leading-snug font-bold text-balance">{s.exercises[item.exerciseId].name}</p>
        {hint ? <p className="mt-2 max-w-80 text-[17px] leading-snug" role="status">{hint}</p> : item.load !== null && <p className="mt-1 text-[19px] font-semibold tabular-nums">{kg(item.exerciseId, item.load)}</p>}
        {(muted || failed) && <p className="mt-3 max-w-80 text-[15px] leading-snug opacity-85" role={failed ? 'alert' : undefined}>{failed ? r.saveFailed : r.soundOff}</p>}
      </div>
      <footer className="mx-auto grid w-full max-w-[560px] grid-cols-[1fr_2fr] gap-3 px-5 pb-5">
        <button type="button" onClick={() => setExtra(extra + 30)} className="min-h-16 rounded-control bg-white/15 text-[18px] font-bold">{r.add30}</button>
        <button type="button" onClick={onDone} className="min-h-16 rounded-control bg-white px-3 text-[18px] leading-tight font-bold text-[#151622]">{r.skipRest}</button>
      </footer>
    </main>
  );
}

function Report({ draft, onSaved }: { draft: StrengthDraft; onSaved: (l: StrengthLog) => void }) {
  const s = useS();
  const x = s.report;
  const a = useA();
  const [minutes, setMinutes] = useState(() => Math.min(150, Math.max(10, Math.round((Date.now() - draft.startedAt) / 300_000) * 5)));
  const [rpe, setRpe] = useState<number>();
  const [marks, setMarks] = useState<Partial<Record<'fatigue' | 'wellbeing' | 'recovery', Scale5>>>({});
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [error, setError] = useState('');
  const saving = useRef(false);
  // Chrome returns a promise here, and an effect may return only a function
  useEffect(() => void scrollTo(0, 0), []);
  const save = async () => {
    const { fatigue, wellbeing, recovery } = marks;
    if (rpe === undefined || !fatigue || !wellbeing || !recovery) return setError(a.report.need);
    if (saving.current) return;
    saving.current = true;
    try {
      const log = await saveStrengthSession(db, draft, { minutes, rpe, fatigue, wellbeing, recovery, symptoms });
      scrollTo(0, 0);
      onSaved(log);
    } catch {
      setError(s.common.error);
    } finally {
      saving.current = false;
    }
  };
  return (
    <main className="screen pb-36!">
      <h1 className="mt-4 mb-5 text-[32px] leading-tight">{x.title}</h1>
      <div className="space-y-7">
        <Stepper label={x.minutes} value={minutes} options={Array.from({ length: 29 }, (_, i) => (i + 2) * 5)} format={(v) => `${v} ${s.common.min}`} onChange={setMinutes} />
        <Effort label={x.rpe} note={x.note} value={rpe} onChange={setRpe} />
        {(['fatigue', 'wellbeing', 'recovery'] as const).map((k) => <Scale key={k} text={k === 'recovery' ? x.recovery : a.report[k]} value={marks[k]} onChange={(v) => setMarks({ ...marks, [k]: v })} />)}
        <div><SymptomPicker label={x.symptoms} pain={x.pain} value={symptoms} onChange={setSymptoms} /><p className="mt-2 text-[14px] leading-relaxed text-muted">{x.painNote}</p></div>
      </div>
      <BottomBar><div className="w-full">{error && <p role="alert" className="mb-2 text-center text-[15px] text-red-ink">{error}</p>}<Button className="w-full" onClick={() => void save()}>{s.common.save}</Button></div></BottomBar>
    </main>
  );
}

function DecisionView({ log, onDone }: { log: StrengthLog; onDone: () => void }) {
  const s = useS();
  const d = s.decision;
  const a = useA();
  const x = log.decision;
  useEffect(() => void sound.play('ok'), []);
  return (
    <main className="screen pb-36!" data-testid="strength-decision">
      <p className="mt-6 text-muted" role="status">{d.title}. {d.load}: {a.load(log.load)}</p>
      <h1 className={cx('mt-1 text-[32px] leading-tight', x.action === 'pause' && 'text-red-ink')}>{d.sessionActions[x.action]}</h1>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{x.reasons.map((k) => <li key={k}>{d.sessionReasons[k]}</li>)}</ul>
      <Section title={d.next} className="mt-7"><ul>{log.items.map((i) => <ItemDecision key={i.slot} item={i} />)}</ul></Section>
      <p className="mt-6 text-[14px] leading-relaxed text-muted">{d.own}</p>
      <BottomBar><Button className="w-full" onClick={onDone}>{d.done}</Button></BottomBar>
    </main>
  );
}

export function ItemDecision({ item }: { item: ItemLog }) {
  const s = useS();
  const kg = useKg();
  const { action, reason, from, to, unit, next } = item.decision;
  const show = (v: number) => (unit === 'kg' ? kg(item.exerciseId, v) : unit === 'sec' ? `${v} ${s.run.sec}` : s.reps(v));
  const tone = action === 'up' || action === 'harder' || action === 'start' ? 'text-mint-ink' : action === 'down' || action === 'pain' ? 'text-amber-ink' : 'text-muted';
  return (
    <li className="border-b border-line py-3.5 last:border-0">
      <div className="flex items-baseline justify-between gap-4"><h3 className="text-[17px] leading-snug">{s.exercises[item.exerciseId].name}</h3><span className={cx('shrink-0 text-[15px] font-semibold', tone)}>{s.decision.actions[action]}</span></div>
      {next ? <p className="mt-0.5 font-semibold">{s.exercises[next].name}</p> : to !== null && action !== 'pain' && (
        <p className="mt-0.5 font-semibold tabular-nums">{from !== null && from !== to && <s className="mr-2 font-normal text-muted">{show(from)}</s>}{show(to)}</p>
      )}
      <p className="mt-0.5 text-[15px] leading-snug text-muted">{s.decision.reasons[reason]}</p>
    </li>
  );
}
