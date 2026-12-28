import { Play } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { db } from '@/database/db';
import { Button, PageHead, Section, Segmented, Stepper } from '@/design-system/ui';
import { useData } from '@/hooks/useData';
import { useWakeLock } from '@/hooks/useWakeLock';
import { NotFound } from '@/pages/NotFound';
import { sound } from '@/services/sound';
import { speech } from '@/services/speech';
import { mmss } from '@/utils/date';
import { screen, SCREEN_QUESTIONS, type ScreenQuestion } from '../core/health';
import { compareTests, progressAt, scoreTest, testScript, TESTS } from '../core/tests';
import { type AerobicTest, TEST_IDS, type TestId, type TestInput } from '../core/types';
import { saveTest } from '../service';
import { BottomBar, Fold, Note, NumberField, pulse, SourceList, YesNo } from '../ui/parts';
import { useA, useAero, useFormat } from '../ui/useAero';
import { useTimer, type TimerEvent } from '../ui/useTimer';

const isTestId = (id: string): id is TestId => (TEST_IDS as readonly string[]).includes(id);
const isYoyo = (id: TestId) => id === 'yoyo1' || id === 'yoyo2';
const TRIALS = [1200, 1600, 2000] as const;

export function useTestValue() {
  const a = useA();
  const f = useFormat();
  return (t: Pick<AerobicTest, 'testId' | 'value'>) => (isYoyo(t.testId) ? `${f.num(t.value)} ${a.units.m}` : `${f.num(t.value)} ${a.units.kmh}`);
}

export function Tests() {
  const a = useA();
  const t = a.test;
  const f = useFormat();
  const { tests } = useAero();
  const [, go] = useLocation();
  const value = useTestValue();
  return (
    <main className="screen screen-plain">
      <PageHead title={t.list} onBack={() => go('/aerobic')} />
      <p className="mt-2 leading-relaxed text-muted">{t.listNote}</p>
      <ul className="mt-4">
        {TEST_IDS.map((id) => {
          const last = tests.find((x) => x.testId === id);
          return (
            <li key={id} className="border-b border-line last:border-0">
              <Link href={`/aerobic/test/${id}`} className="flex items-center justify-between gap-4 py-4">
                <span className="leading-snug"><b className="block text-[18px] tracking-tight">{a.tests[id].name}</b><span className="mt-0.5 block text-[15px] text-muted">{a.tests[id].short}</span></span>
                <span className="shrink-0 text-right text-[14px] text-muted">{last ? <><b className="block text-[16px] text-ink tabular-nums">{value(last)}</b>{f.short(last.day)}</> : t.gives[TESTS[id].gives ?? 'none']}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Section title={t.which}><p className="leading-relaxed text-muted">{t.whichText}</p></Section>
    </main>
  );
}

type Step = 'info' | 'screen' | 'run' | 'result' | 'saved';

export function TestPage({ id }: { id: string }) {
  return isTestId(id) ? <TestFlow key={id} id={id} /> : <NotFound />;
}

function TestFlow({ id }: { id: TestId }) {
  const [step, setStep] = useState<Step>('info');
  const [from, setFrom] = useState(8);
  const [metres, setMetres] = useState<number>(2000);
  const [input, setInput] = useState<TestInput>({});
  const [saved, setSaved] = useState<{ test: AerobicTest; before?: AerobicTest } | null>(null);
  const move = (s: Step) => {
    scrollTo(0, 0);
    setStep(s);
  };
  if (step === 'screen') return <Screening onBack={() => move('info')} onClear={() => move('run')} />;
  if (step === 'run') return <TestRun id={id} from={from} metres={metres} onDone={(x) => { setInput(x); move('result'); }} onDrop={() => move('info')} />;
  if (step === 'result') return <TestResult id={id} input={input} onBack={() => move('info')} onSaved={(x) => { setSaved(x); move('saved'); }} />;
  if (step === 'saved' && saved) return <TestSaved {...saved} />;
  return <Info id={id} from={from} setFrom={setFrom} metres={metres} setMetres={setMetres} onStart={() => move('screen')} onManual={() => { setInput(id === 'mas' ? { metres } : {}); move('result'); }} />;
}

function Info({ id, from, setFrom, metres, setMetres, onStart, onManual }: { id: TestId; from: number; setFrom: (v: number) => void; metres: number; setMetres: (v: number) => void; onStart: () => void; onManual: () => void }) {
  const a = useA();
  const t = a.test;
  const f = useFormat();
  const text = a.tests[id];
  const def = TESTS[id];
  const { tests } = useAero();
  const { prefs } = useData();
  const [, go] = useLocation();
  const value = useTestValue();
  const last = tests.find((x) => x.testId === id);
  return (
    <main className="screen pb-36!">
      <PageHead title={text.name} onBack={() => go('/aerobic/tests')} />
      <p className="mt-1.5 text-[17px] leading-normal text-muted">{text.short}</p>
      <p className="mt-3 text-[15px]">{t.minutes(def.minutes)}. {def.error === null ? t.noError : t.error(def.error)}.{last && <> {t.last}: <b className="tabular-nums">{value(last)}</b>, {f.short(last.day)}.</>}</p>
      <Section title={t.how} className="mt-7"><ol className="list-decimal space-y-2 pl-6 leading-snug marker:font-bold marker:text-violet-ink">{text.steps.map((s) => <li key={s}>{s}</li>)}</ol></Section>
      <Section title={t.stop} className="mt-7"><ul className="list-disc space-y-1.5 pl-5 leading-snug marker:text-violet-ink">{text.stop.map((s) => <li key={s}>{s}</li>)}</ul></Section>
      {id === 'ift' && <div className="mt-6"><p className="mb-1.5 text-[15px] text-muted">{t.from}</p><Segmented label={t.from} value={from} options={[8, 10, 12].map((v) => ({ value: v, label: `${v} ${a.units.kmh}` }))} onChange={setFrom} /></div>}
      {id === 'mas' && <div className="mt-6"><p className="mb-1.5 text-[15px] text-muted">{t.distance}</p><Segmented label={t.distance} value={metres} options={TRIALS.map((v) => ({ value: v as number, label: `${v} ${a.units.m}` }))} onChange={setMetres} /></div>}
      {def.mode === 'beeps' && <div className="mt-5"><Note tone={prefs.sounds && prefs.volume > 0 ? 'plain' : 'warn'}>{prefs.sounds && prefs.volume > 0 ? t.volume : a.run.soundOff}</Note></div>}
      <div className="mt-6 border-t border-line">
        {([['course', text.course], ['equipment', text.equipment], ['record', text.record], ['limits', text.limits]] as const).map(([k, v]) => <Fold key={k} title={t[k]}><p className="leading-relaxed text-muted">{v}</p></Fold>)}
        <Fold title={t.science}><SourceList ids={def.sources} evidence={def.evidence} /></Fold>
      </div>
      <BottomBar><Button variant="outline" className="flex-1 px-2!" onClick={onManual}>{t.manual}</Button><Button className="flex-1 px-2!" onClick={onStart}>{t.start}</Button></BottomBar>
    </main>
  );
}

function Screening({ onBack, onClear }: { onBack: () => void; onClear: () => void }) {
  const a = useA();
  const s = a.screen;
  const { profile } = useData();
  const [, go] = useLocation();
  const [answers, setAnswers] = useState<Partial<Record<ScreenQuestion, boolean>>>(() => (profile.age ? { youth: profile.age < 18 } : {}));
  const result = screen(answers);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) box.current?.scrollIntoView({ block: 'nearest' });
  }, [result]);
  const go2 = result === 'clear' || result === 'adult';
  return (
    <main className="screen pb-36!">
      <PageHead title={s.title} onBack={onBack} />
      <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
      <div className="mt-2">{SCREEN_QUESTIONS.filter((q) => q !== 'youth' || !profile.age).map((q) => <YesNo key={q} question={s.questions[q]} value={answers[q]} onChange={(v) => setAnswers({ ...answers, [q]: v })} />)}</div>
      <div ref={box} className="mt-4 scroll-mb-28" aria-live="polite">{result && <Note tone={result === 'clear' ? 'good' : result === 'doctor' ? 'bad' : 'warn'}><b className="block text-[17px]">{s.results[result][0]}</b>{s.results[result][1]}</Note>}</div>
      <BottomBar>
        {result && !go2 ? <><Button variant="outline" className="flex-1" onClick={onBack}>{s.back}</Button>{result === 'build' && <Button className="flex-1 px-2!" onClick={() => go('/aerobic/protocol/easy')}>{s.easy}</Button>}</> : <Button className="w-full" disabled={!go2} onClick={onClear}>{s.go}</Button>}
      </BottomBar>
    </main>
  );
}

const SIX = 360_000;
const HOUR = 3_600_000;
const COUNTDOWN = 5000;

function TestRun({ id, from, metres, onDone, onDrop }: { id: TestId; from: number; metres: number; onDone: (x: TestInput) => void; onDrop: () => void }) {
  const a = useA();
  const t = a.test;
  const f = useFormat();
  const script = useMemo(() => testScript(id, from), [id, from]);
  const [started, setStarted] = useState(false);
  const total = COUNTDOWN + (script ? (script.stages.at(-1)!.start + script.stages.at(-1)!.runSec) * 1000 : id === 'six' ? SIX : HOUR);
  const events = useMemo<TimerEvent[]>(() => {
    const count: TimerEvent[] = [3, 2, 1].map((n) => ({ at: COUNTDOWN - n * 1000, cue: 'count' }));
    if (script) return [...count, ...script.beeps.map((b) => ({ at: b.at + COUNTDOWN, cue: b.cue }))];
    const list: TimerEvent[] = [...count, { at: COUNTDOWN, cue: 'go' }];
    if (id === 'six') {
      for (let m = 1; m < 6; m++) list.push({ at: COUNTDOWN + m * 60_000, cue: 'scan' });
      list.push({ at: COUNTDOWN + SIX - 30_000, cue: 'approach' }, ...[3, 2, 1].map((n) => ({ at: COUNTDOWN + SIX - n * 1000, cue: 'count' as const })), { at: COUNTDOWN + SIX, cue: 'finish' });
    }
    return list;
  }, [script, id]);
  const timer = useTimer(events, total, () => stop(total));
  useWakeLock(started);
  const sec = (timer.elapsed - COUNTDOWN) / 1000;
  const state = script ? progressAt(script, Math.max(0, sec)) : null;

  const stop = (ms: number) => {
    speech.stop();
    const s = Math.max(0, (ms - COUNTDOWN) / 1000);
    if (!script) return onDone(id === 'mas' ? { metres, seconds: Math.round(s) } : {});
    const { completed } = progressAt(script, s);
    const last = script.stages[completed - 1];
    if (isYoyo(id)) return onDone({ metres: last?.total ?? 0 });
    const next = script.stages[completed];
    onDone({ stage: last?.speed ?? 0, ...(id === 'vameval' && { extraSec: next ? Math.max(0, Math.floor(s - next.start)) : 0 }) });
  };

  // Words come only where the runner is walking or the pace is steady
  const said = useRef('');
  useEffect(() => {
    if (!timer.running || sec < 0) return;
    let key = '';
    let words = '';
    if (id === 'ift' && state?.resting) {
      const next = script!.stages[script!.stages.indexOf(state.current) + 1];
      if (next) [key, words] = [next.label, `${t.line(next.startLine!)}. ${f.speed(next.speed)}`];
    } else if (id === 'vameval' && state && state.into > 1) [key, words] = [state.current.label, `${f.speed(state.current.speed)}`];
    else if (id === 'six') {
      const m = Math.floor(sec / 60);
      if (m >= 1 && m < 6) [key, words] = [`${m}`, t.minutesLeft(6 - m)];
      if (sec >= 330) [key, words] = ['last', t.last30];
    }
    if (key && key !== said.current) {
      said.current = key;
      speech.say(words);
    }
  });

  if (!started) {
    return (
      <main className="screen pb-36!">
        <PageHead title={a.tests[id].name} onBack={onDrop} />
        <p className="mt-3 text-[17px] leading-relaxed">{a.tests[id].course}</p>
        <ul className="mt-5 list-disc space-y-1.5 pl-5 leading-snug marker:text-violet-ink">{a.tests[id].stop.map((s) => <li key={s}>{s}</li>)}</ul>
        <div className="mt-6"><Note>{a.run.keep}</Note></div>
        <BottomBar><Button className="w-full" onClick={() => { setStarted(true); timer.start(); }}><Play size={20} strokeWidth={2.4} />{t.begin}</Button></BottomBar>
      </main>
    );
  }

  const waiting = sec < 0;
  const running = !waiting && (!state || !state.resting);
  let big = '';
  let top = a.tests[id].name;
  let bottom = '';
  if (waiting) big = String(Math.ceil(-sec));
  else if (state) {
    const s = state.current;
    const next = script!.stages[script!.stages.indexOf(s) + 1];
    big = f.speed(state.resting && next ? next.speed : s.speed);
    top = isYoyo(id) ? t.level(s.label) : t.stage(s.label);
    if (state.resting) bottom = id === 'ift' && next ? t.nextLine(next.startLine!) : t.jog;
    else bottom = id === 'ift' ? t.line(s.startLine!) : '';
  } else big = mmss(id === 'six' ? Math.ceil(360 - sec) * 1000 : Math.floor(sec) * 1000);
  const total2 = state && !waiting ? (state.completed ? script!.stages[state.completed - 1]!.total : 0) : 0;
  const label = waiting ? a.run.kinds.ready : state?.resting ? (id === 'ift' ? t.walk : t.jog) : t.run;

  return (
    <main className={`stage text-white transition-colors duration-300 ${running ? 'bg-[#5433d6]' : 'bg-stage'}`} data-testid="test-stage">
      <header className="flex justify-between gap-4 px-5 pt-5 text-[18px] font-medium tabular-nums"><span>{top}</span><span>{mmss(Math.max(0, sec) * 1000)}</span></header>
      <div className="grid min-h-0 content-center justify-items-center px-5 text-center">
        <h1 className="text-[clamp(28px,8vw,44px)] leading-tight wide-low:text-[24px]" aria-live="polite">{label}</h1>
        <p className="text-[clamp(88px,min(30vw,34vh),220px)] wide-low:text-[72px] leading-none font-bold tracking-[-0.04em] tabular-nums">{big}</p>
        {state && !waiting && <p className="mt-1 text-[22px] font-medium">{state.resting ? t.kmhNext : a.units.kmh}</p>}
        {bottom && !waiting && <p className="mt-3 text-[26px] wide-low:mt-1 wide-low:text-[20px] font-bold">{bottom}</p>}
        {state && !waiting && <p className="mt-3 text-[17px] opacity-85 tabular-nums wide-low:mt-0">{t.total}: {f.num(Math.round(total2))} {a.units.m}</p>}
        {timer.wasHidden && <p className="mt-3 text-[15px] opacity-85">{a.run.hidden}</p>}
      </div>
      <footer className="mx-auto w-full max-w-[560px] px-5 pb-5">
        <button type="button" onClick={() => (waiting ? onDrop() : stop(timer.pause()))} className="min-h-18 w-full rounded-control bg-white text-[22px] font-bold text-[#151622]">{id === 'mas' && !waiting ? t.finish : t.stopNow}</button>
      </footer>
    </main>
  );
}

function TestResult({ id, input, onBack, onSaved }: { id: TestId; input: TestInput; onBack: () => void; onSaved: (x: { test: AerobicTest; before?: AerobicTest }) => void }) {
  const a = useA();
  const t = a.test;
  const f = useFormat();
  const { tests } = useAero();
  const script = useMemo(() => testScript(id), [id]);
  const nothing = input.stage === 0 || (isYoyo(id) && input.metres === 0);
  const [stage, setStage] = useState(input.stage || 12);
  const [extra, setExtra] = useState(input.extraSec ?? 0);
  const [metres, setMetres] = useState(input.metres ? String(input.metres) : isYoyo(id) ? '1000' : '');
  const [time, setTime] = useState({ min: input.seconds ? String(Math.floor(input.seconds / 60)) : '', sec: input.seconds ? String(input.seconds % 60) : '' });
  const [hr, setHr] = useState('');
  const [error, setError] = useState('');
  const saving = useRef(false);
  const values: TestInput = id === 'ift' ? { stage } : id === 'vameval' ? { stage, extraSec: extra } : id === 'mas' ? { metres: Number(metres), seconds: Number(time.min) * 60 + Number(time.sec) } : { metres: Number(metres) };
  const score = scoreTest(id, values);
  const save = async () => {
    if (!score) return setError(t.wrong);
    if (saving.current) return;
    saving.current = true;
    try {
      const before = tests.find((x) => x.testId === id);
      sound.unlock();
      onSaved({ test: await saveTest(db, id, values, pulse(hr)), before });
    } catch {
      setError(a.report.error);
      saving.current = false;
    }
  };
  if (nothing) {
    return <main className="screen"><PageHead title={t.resultTitle} onBack={onBack} /><p className="my-6 leading-relaxed">{t.noStage}</p><Button className="w-full" onClick={onBack}>{a.screen.back}</Button></main>;
  }
  const speeds = script ? [...new Set(script.stages.map((s) => s.speed))] : [];
  return (
    <main className="screen pb-36!">
      <PageHead title={t.resultTitle} onBack={onBack} />
      <p className="mt-1 mb-6 text-muted">{a.tests[id].name}. {a.tests[id].record}</p>
      <div className="space-y-5">
        {(id === 'ift' || id === 'vameval') && <Stepper label={t.lastStage} value={stage} options={speeds} format={(v) => `${f.speed(v)}`} onChange={setStage} />}
        {id === 'vameval' && <Stepper label={t.extra} value={extra} options={Array.from({ length: 12 }, (_, i) => i * 5)} format={(v) => `${v} ${a.units.sec}`} onChange={setExtra} />}
        {isYoyo(id) && (
          <label className="block"><span className="mb-1.5 block text-[15px] text-muted">{t.lastRun}</span>
            <select value={metres} onChange={(e) => setMetres(e.target.value)} className="min-h-13 w-full rounded-control bg-surface px-4 pr-11 font-semibold tabular-nums">{script!.stages.map((s) => <option key={s.total} value={s.total}>{s.label}, {f.num(s.total)} {a.units.m}</option>)}</select>
          </label>
        )}
        {id === 'mas' && <Segmented label={t.distance} value={Number(metres) || 2000} options={TRIALS.map((v) => ({ value: v as number, label: `${v} ${a.units.m}` }))} onChange={(v) => setMetres(String(v))} />}
        {id === 'six' && <NumberField label={t.metres} value={metres} onChange={setMetres} />}
        {id === 'mas' && <fieldset><legend className="mb-2 font-semibold">{t.time}</legend><div className="grid grid-cols-2 gap-3"><NumberField label={t.timeMin} max={2} value={time.min} onChange={(min) => setTime({ ...time, min })} /><NumberField label={t.timeSec} max={2} value={time.sec} onChange={(s) => setTime({ ...time, sec: s })} /></div></fieldset>}
        <NumberField label={t.hr} max={3} value={hr} onChange={setHr} />
        <div className="rounded-[26px] bg-surface p-5" aria-live="polite"><p className="text-[15px] text-muted">{a.tests[id].result}</p><p className="text-[36px] leading-tight font-bold tracking-tight tabular-nums">{score ? f.num(score.value) : '–'}</p></div>
      </div>
      <BottomBar><div className="w-full">{error && <p role="alert" className="mb-2 text-center text-[15px] text-red-ink">{error}</p>}<Button className="w-full" onClick={() => void save()}>{t.save}</Button></div></BottomBar>
    </main>
  );
}

function TestSaved({ test, before }: { test: AerobicTest; before?: AerobicTest }) {
  const a = useA();
  const t = a.test;
  const f = useFormat();
  const [, go] = useLocation();
  const value = useTestValue();
  const change = before && compareTests(test, before);
  return (
    <main className="screen pb-36!" data-testid="test-saved">
      <p className="mt-6 text-muted" role="status">{t.saved}. {a.tests[test.testId].name}</p>
      <h1 className="mt-1 text-[44px] leading-tight tabular-nums">{value(test)}</h1>
      {before && change && (
        <div className="mt-4 space-y-3">
          <p className="tabular-nums">{t.before}: {value(before)}, {f.short(before.day)} <b className="ml-2">{change.percent > 0 && '+'}{f.num(change.percent)}%</b></p>
          <Note tone={change.verdict === 'better' ? 'good' : change.verdict === 'worse' ? 'warn' : 'plain'}>{t.change[change.verdict]}</Note>
          {Math.abs(change.percent) > 15 && <Note tone="warn">{t.big}</Note>}
        </div>
      )}
      <p className="mt-5 leading-relaxed">{TESTS[test.testId].gives ? t.applied : t.notApplied}</p>
      {!TESTS[test.testId].gives && <p className="mt-2 leading-relaxed text-muted">{a.tests[test.testId].limits}</p>}
      <BottomBar><Button className="w-full" onClick={() => go('/aerobic', { replace: true })}>{t.toHome}</Button></BottomBar>
    </main>
  );
}
