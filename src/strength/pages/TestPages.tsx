import { useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { screen, SCREEN_QUESTIONS, type ScreenQuestion } from '@/aerobic/core/health';
import { BottomBar, Fold, Note, SourceList, YesNo } from '@/aerobic/ui/parts';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section, Segmented, Stepper } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { estimateMax, MAX_REPS, roundLoad } from '../core/formulas';
import { SOURCES } from '../core/sources';
import { batteryFor, compareStrength, mayGoMax, RAMP, scoreStrength, STRENGTH_TESTS } from '../core/tests';
import { STRENGTH_TEST_IDS, type StrengthTest, type StrengthTestId, type StrengthTestInput } from '../core/types';
import { saveStrengthTest } from '../service';
import { DecimalField, restLabel, toNumber, useStrengthValue } from '../ui/parts';
import { useS, useStrength } from '../ui/useStrength';

const isTestId = (id: string): id is StrengthTestId => (STRENGTH_TEST_IDS as readonly string[]).includes(id);

export function StrengthTests() {
  const s = useS();
  const t = s.test;
  const { profile } = useStrength();
  const [, go] = useLocation();
  const mine = batteryFor(profile);
  return (
    <main className="screen screen-plain">
      <PageHead title={t.title} onBack={() => go('/strength')} />
      <p className="mt-2 leading-relaxed text-muted">{t.text}</p>
      <Section title={t.suggested} className="mt-6"><TestRows ids={mine} /></Section>
      {(['max', 'jump', 'iso'] as const).map((g) => {
        const rest = STRENGTH_TEST_IDS.filter((id) => STRENGTH_TESTS[id].group === g && !mine.includes(id));
        return rest.length > 0 && <Section key={g} title={t.groups[g]}><TestRows ids={rest} /></Section>;
      })}
    </main>
  );
}

function TestRows({ ids }: { ids: StrengthTestId[] }) {
  const s = useS();
  const f = useFormat();
  const value = useStrengthValue();
  const { tests } = useStrength();
  return (
    <ul>
      {ids.map((id) => {
        const last = tests.find((x) => x.testId === id);
        return (
          <li key={id} className="border-b border-line last:border-0">
            <Link href={`/strength/test/${id}`} className="flex items-center justify-between gap-4 py-3.5">
              <span className="leading-snug"><b className="block text-[17px] tracking-tight">{s.tests[id].name}</b><span className="mt-0.5 block text-[15px] text-muted">{s.tests[id].short}</span></span>
              <span className="shrink-0 text-right text-[14px] text-muted">{last ? <><b className="block text-[16px] text-ink tabular-nums">{value(last)}</b>{f.short(last.day)}</> : STRENGTH_TESTS[id].device && s.test.device}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

type Step = 'info' | 'gate' | 'prepare' | 'enter';
export function StrengthTestPage({ id }: { id: string }) {
  return isTestId(id) ? <TestFlow key={id} id={id} /> : <NotFound />;
}

function TestFlow({ id }: { id: StrengthTestId }) {
  const [step, setStep] = useState<Step>('info');
  const [saved, setSaved] = useState<{ test: StrengthTest; before?: StrengthTest } | null>(null);
  const move = (x: Step) => {
    scrollTo(0, 0);
    setStep(x);
  };
  if (saved) return <Saved {...saved} />;
  if (step === 'gate') return <Gate onBack={() => move('info')} onClear={() => move(STRENGTH_TESTS[id].kind === 'rm' ? 'prepare' : 'enter')} />;
  if (step === 'prepare') return <Prepare id={id} onBack={() => move('info')} onNext={() => move('enter')} />;
  if (step === 'enter') return <Enter id={id} onBack={() => move('info')} onSaved={(x) => { scrollTo(0, 0); setSaved(x); }} />;
  return <TestInfo id={id} onCheck={() => move('gate')} onEnter={() => move('enter')} />;
}

function TestInfo({ id, onCheck, onEnter }: { id: StrengthTestId; onCheck: () => void; onEnter: () => void }) {
  const s = useS();
  const t = s.test;
  const f = useFormat();
  const text = s.tests[id];
  const def = STRENGTH_TESTS[id];
  const { profile } = useStrength();
  const [, go] = useLocation();
  const full = def.kind !== 'rm' || def.submax || mayGoMax(profile, id);
  // The last step of a maximum test describes single attempts
  const steps = full || id === 'pullup' ? text.steps : text.steps.slice(0, -1);
  const error = full ? (def.error ?? def.estimatedError) : def.estimatedError;
  return (
    <main className="screen pb-36!">
      <PageHead title={text.name} onBack={() => go('/strength/tests')} />
      <p className="mt-1.5 text-[17px] leading-normal text-muted">{text.short}</p>
      <p className="mt-3 text-[15px]">{t.minutes(def.minutes)}. {error === null ? t.noError : t.error(f.num(error))}.{def.device && ` ${t.device}.`}</p>
      {!full && <div className="mt-4"><Note tone="warn">{t.onlySub}</Note></div>}
      <Section title={t.equipment} className="mt-7"><p className="leading-relaxed">{text.equipment}</p></Section>
      <Section title={t.steps} className="mt-7"><ol className="list-decimal space-y-2 pl-6 leading-snug marker:font-bold marker:text-violet-ink">{steps.map((x) => <li key={x}>{x}</li>)}</ol></Section>
      <Section title={t.valid} className="mt-7"><ul className="list-disc space-y-1.5 pl-5 leading-snug marker:text-violet-ink">{text.valid.map((x) => <li key={x}>{x}</li>)}</ul></Section>
      <Section title={t.safety} className="mt-7"><p className="leading-relaxed">{text.safety}</p></Section>
      <div className="mt-6 border-t border-line">
        <Fold title={t.limits}><p className="leading-relaxed text-muted">{text.limits}</p></Fold>
        <Fold title={t.sources}><SourceList ids={def.sources} evidence={def.evidence} table={SOURCES} /></Fold>
      </div>
      <BottomBar><Button variant="outline" className="flex-1 px-2!" onClick={onEnter}>{t.enter}</Button><Button className="flex-1 px-2!" onClick={onCheck}>{t.check}</Button></BottomBar>
    </main>
  );
}

function Gate({ onBack, onClear }: { onBack: () => void; onClear: () => void }) {
  const s = useS();
  const g = s.gate;
  const a = useA().screen;
  const { profile } = useStrength();
  const [, go] = useLocation();
  const [answers, setAnswers] = useState<Partial<Record<ScreenQuestion, boolean>>>({ youth: profile.youth });
  const result = screen(answers);
  const can = result === 'clear' || result === 'adult';
  const text = result && (result === 'build' ? g.build : result === 'adult' ? g.adult : a.results[result]);
  return (
    <main className="screen pb-36!">
      <PageHead title={g.title} onBack={onBack} />
      <p className="mt-2 leading-relaxed text-muted">{a.text}</p>
      <div className="mt-2">{SCREEN_QUESTIONS.filter((q) => q !== 'youth').map((q) => <YesNo key={q} question={q === 'injury' ? g.injury : q === 'inactive' ? g.inactive : a.questions[q]} value={answers[q]} onChange={(v) => setAnswers({ ...answers, [q]: v })} />)}</div>
      <div className="mt-4" aria-live="polite">{text && <Note tone={result === 'clear' ? 'good' : result === 'doctor' ? 'bad' : 'warn'}><b className="block text-[17px]">{text[0]}</b>{text[1]}</Note>}</div>
      <BottomBar>
        {result && !can ? <><Button variant="outline" className="flex-1" onClick={onBack}>{g.back}</Button>{result === 'build' && <Button className="flex-1 px-2!" onClick={() => go('/strength/exercises')}>{g.library}</Button>}</> : <Button className="w-full" disabled={!can} onClick={onClear}>{g.go}</Button>}
      </BottomBar>
    </main>
  );
}

/** Lighter sets before a maximum test, in kilograms for this player. */
function Prepare({ id, onBack, onNext }: { id: StrengthTestId; onBack: () => void; onNext: () => void }) {
  const s = useS();
  const t = s.test;
  const f = useFormat();
  const { tests, profile } = useStrength();
  const last = tests.find((x) => x.testId === id);
  const [expected, setExpected] = useState(last ? String(Math.round(last.value)) : '');
  const kg = toNumber(expected);
  const step = STRENGTH_TESTS[id].submax ? 1 : profile.step;
  const body = id === 'pullup' ? profile.bodyMass : 0;
  return (
    <main className="screen pb-36!">
      <PageHead title={t.ramp} onBack={onBack} />
      <ol className="mt-4 list-decimal space-y-1.5 pl-6 leading-snug marker:font-bold marker:text-violet-ink">{s.session.warmupSteps.map((x) => <li key={x}>{x}</li>)}</ol>
      <div className="mt-6"><DecimalField label={s.gate.expected} value={expected} max={5} onChange={setExpected} /></div>
      <ul className="mt-4">
        {RAMP.map(([share, reps, rest]) => (
          <li key={share} className="border-b border-line py-3 last:border-0">
            {kg > 0 && <b className="block text-[22px] tracking-tight tabular-nums">{f.num(Math.max(0, roundLoad(kg * share - body, step)))} {s.units.kg}</b>}
            <span className="text-muted">{t.rampRow(share * 100, reps, restLabel(rest))}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 leading-relaxed">{s.gate.attempt}</p>
      <BottomBar><Button className="w-full" onClick={onNext}>{t.enter}</Button></BottomBar>
    </main>
  );
}

const BOXES = [30, 45, 60];
const numbers = (xs: string[]) => xs.map(toNumber).filter((x) => !Number.isNaN(x));

function Enter({ id, onBack, onSaved }: { id: StrengthTestId; onBack: () => void; onSaved: (x: { test: StrengthTest; before?: StrengthTest }) => void }) {
  const s = useS();
  const t = s.test;
  const f = useFormat();
  const def = STRENGTH_TESTS[id];
  const { tests, profile } = useStrength();
  const single = def.kind === 'rm' && mayGoMax(profile, id);
  const count = id === 'isosplit' || id === 'imtp' ? 2 : id === 'calf' ? 1 : 3;
  const empty = Array.from({ length: count }, () => '');
  const [load, setLoad] = useState('');
  const [reps, setReps] = useState(5);
  const [body, setBody] = useState(String(profile.bodyMass));
  const [mode, setMode] = useState(def.modes[0]!.id);
  const [trials, setTrials] = useState(empty);
  const [left, setLeft] = useState(empty);
  const [right, setRight] = useState(empty);
  const [drops, setDrops] = useState([{ box: 30, contact: '', flight: '' }]);
  const [error, setError] = useState('');
  const saving = useRef(false);

  const bodyMass = toNumber(body);
  const input: StrengthTestInput = {
    mode, ...(bodyMass > 0 && { bodyMass }),
    ...(def.kind === 'rm' && { load: load === '' && id === 'pullup' ? 0 : toNumber(load), reps }),
    ...(def.kind === 'trials' && { trials: numbers(trials) }),
    ...(def.kind === 'sides' && { left: numbers(left), right: numbers(right) }),
    ...(def.kind === 'drops' && { drops: drops.map((d) => ({ box: d.box, contact: toNumber(d.contact), flight: toNumber(d.flight) })) }),
  };
  const broken = def.kind === 'drops' && input.drops!.some((d) => Number.isNaN(d.contact) || Number.isNaN(d.flight));
  const score = broken || (def.kind === 'rm' && Number.isNaN(input.load)) ? null : scoreStrength(id, input);
  const spread = score?.estimated ? estimateMax(id === 'pullup' ? input.load! + bodyMass : input.load!, reps) : null;
  const value = useStrengthValue();
  const unitLabel = def.modes[0]!.id === 'cm' && def.modes.length === 1 ? t.distance : t.modes[mode]!;

  const save = async () => {
    if (!score) return setError(t.wrong);
    if (saving.current) return;
    saving.current = true;
    try {
      const before = tests.find((x) => x.testId === id);
      onSaved({ test: await saveStrengthTest(db, id, input), before });
    } catch {
      setError(s.common.error);
      saving.current = false;
    }
  };
  const Trials = ({ title, xs, set }: { title: string; xs: string[]; set: (v: string[]) => void }) => (
    <fieldset>
      <legend className="mb-2 font-semibold">{title}</legend>
      <div className="grid grid-cols-3 gap-2.5">{xs.map((v, i) => <DecimalField key={i} label={t.trial(i + 1)} value={v} max={6} onChange={(n) => set(xs.map((o, j) => (j === i ? n : o)))} />)}</div>
    </fieldset>
  );
  return (
    <main className="screen pb-36!">
      <PageHead title={t.result} onBack={onBack} />
      <p className="mt-1 mb-6 text-muted">{s.tests[id].name}</p>
      <div className="space-y-6">
        {def.modes.length > 1 && <Segmented label={t.mode} value={mode} options={def.modes.map((m) => ({ value: m.id, label: t.modes[m.id]! }))} onChange={setMode} />}
        {def.kind === 'rm' && (
          <>
            <DecimalField label={def.submax ? t.loadHand : id === 'pullup' ? t.loadBelt : t.load} value={load} onChange={setLoad} />
            <Stepper label={t.reps} value={reps} options={Array.from({ length: MAX_REPS - (single ? 0 : 2) }, (_, i) => i + (single ? 1 : 3))} format={String} onChange={setReps} />
          </>
        )}
        {def.kind === 'trials' && Trials({ title: unitLabel, xs: trials, set: setTrials })}
        {def.kind === 'sides' && <>{Trials({ title: `${s.common.left}. ${unitLabel}`, xs: left, set: setLeft })}{Trials({ title: `${s.common.right}. ${unitLabel}`, xs: right, set: setRight })}</>}
        {def.kind === 'drops' && (
          <>
            {drops.map((d, i) => {
              const set = (patch: Partial<typeof d>) => setDrops(drops.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              return (
                <fieldset key={i}>
                  <legend className="mb-2 font-semibold">{t.box}: {d.box}</legend>
                  <div className="grid grid-cols-2 gap-2.5"><DecimalField label={t.contact} value={d.contact} max={4} onChange={(contact) => set({ contact })} /><DecimalField label={t.flight} value={d.flight} max={4} onChange={(flight) => set({ flight })} /></div>
                </fieldset>
              );
            })}
            {id === 'rsi' && drops.length < BOXES.length && <Button variant="soft" className="w-full" onClick={() => setDrops([...drops, { box: BOXES[drops.length]!, contact: '', flight: '' }])}>{t.addBox}</Button>}
          </>
        )}
        {(def.kind === 'rm' || mode === 'N') && <DecimalField label={t.body} value={body} max={5} onChange={setBody} />}
        <div className="rounded-[26px] bg-surface p-5" aria-live="polite">
          <p className="text-[15px] text-muted first-letter:uppercase">{score && def.kind === 'rm' ? (score.estimated ? t.estimated : t.measured) : t.result}</p>
          <p className="text-[36px] leading-tight font-bold tracking-tight tabular-nums">{score ? value(score) : '–'}</p>
          {spread && <p className="mt-1 text-[15px] text-muted tabular-nums">{t.spread(f.num(spread.low), f.num(spread.high))}</p>}
        </div>
      </div>
      <BottomBar><div className="w-full">{error && <p role="alert" className="mb-2 text-center text-[15px] text-red-ink">{error}</p>}<Button className="w-full" onClick={() => void save()}>{s.common.save}</Button></div></BottomBar>
    </main>
  );
}

function Saved({ test, before }: { test: StrengthTest; before?: StrengthTest }) {
  const s = useS();
  const t = s.test;
  const f = useFormat();
  const [, go] = useLocation();
  const value = useStrengthValue();
  const change = before && before.unit === test.unit ? compareStrength(test, before) : null;
  const lift = STRENGTH_TESTS[test.testId].kind === 'rm';
  return (
    <main className="screen pb-36!" data-testid="strength-test-saved">
      <p className="mt-6 text-muted" role="status">{t.saved}. {s.tests[test.testId].name}</p>
      <h1 className="mt-1 text-[44px] leading-tight tabular-nums">{value(test)}</h1>
      {test.relative !== null && <p className="mt-1 text-muted tabular-nums">{t.relative(`${f.num(test.relative)} ${s.units[test.unit]}`)}</p>}
      <div className="mt-4 space-y-3">
        {before && change && (
          <>
            <p className="tabular-nums">{t.before}: {value(before)}, {f.short(before.day)} <b className="ml-2">{change.percent > 0 && '+'}{f.num(change.percent)}%</b></p>
            <Note tone={change.verdict === 'better' ? 'good' : change.verdict === 'worse' ? 'warn' : 'plain'}>{t.verdicts[change.verdict]}</Note>
          </>
        )}
        {test.asymmetry !== null && <><p className="tabular-nums">{s.common.left}: <b>{f.num(test.left!)}</b>, {s.common.right.toLowerCase()}: <b>{f.num(test.right!)}</b>. {t.diff(f.num(test.asymmetry))}</p><Note>{t.diffNote}</Note></>}
        {test.bestBox && <p>{t.bestBox(test.bestBox)}</p>}
        {lift && <p className="leading-relaxed">{t.applied}</p>}
      </div>
      <BottomBar><Button className="w-full" onClick={() => go('/strength/tests', { replace: true })}>{t.toTests}</Button></BottomBar>
    </main>
  );
}
