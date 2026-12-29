import { useDeferredValue, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { estimatedHrMax } from '@/aerobic/core/formulas';
import { currentFitness } from '@/aerobic/core/tests';
import type { Weekday } from '@/aerobic/core/types';
import { saveCalendar } from '@/aerobic/service';
import { BottomBar, Choice, Facts, Fold, Note, NumberField } from '@/aerobic/ui/parts';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section, Segmented } from '@/design-system/ui';
import { useData } from '@/hooks/useData';
import { NotFound } from '@/pages/NotFound';
import { EXERCISES, type ExerciseId, isExerciseId } from '@/strength/core/exercises';
import { Days, DecimalField, WeightField } from '@/strength/ui/parts';
import { useS } from '@/strength/ui/useStrength';
import { uid } from '@/utils/date';
import { buildPlan, forecast } from '../core/engine';
import { distanceOf, raceNow } from '../core/aerobic';
import { raceSeconds } from '../core/models';
import { regionOf } from '../core/recovery';
import { ACTIVITIES, type Activity, type AerobicGoal, type AerobicTrack, type Cycle, CYCLES, type Effort, type Level, LEVELS, type Muscle, MUSCLES, type PgSettings, type StrengthGoal, type StrengthTrack, TIMES, type Track } from '../core/types';
import { checkEffort, checkEfforts, checkHeart, checkStrength, checkVolume, farEffort, type InputProblem, parseNumber, parseTime, within } from '../core/validate';
import { addAerobicResult, addStrengthResult, addTrack, updateTrack } from '../service';
import { answered, type Health, HealthQuestions, risky, Select, TextField } from '../ui/parts';
import { clock, HALF, MARATHON, useShow } from '../ui/show';
import { TargetCard } from '../ui/Target';
import { LOADED, useBack, useP, useProgression } from '../ui/useProgression';

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const number = (s: string) => (s.trim() ? parseNumber(s) ?? NaN : null);
const RIR = [0, 1, 2, 3, 4, 5];

function LevelPicker({ value, onChange }: { value: Level; onChange: (l: Level) => void }) {
  const p = useP();
  return (
    <div role="radiogroup" aria-label={p.form.level} className="grid grid-cols-2 gap-2">
      {LEVELS.map((l) => <Choice key={l} on={value === l} onClick={() => onChange(l)} className="py-3 text-[16px]! leading-snug">{p.levels[l]}<span className="mt-0.5 block text-[13px] leading-snug font-normal opacity-80">{p.levelNotes[l]}</span></Choice>)}
    </div>
  );
}
function Goals<G extends string>({ value, names, onChange }: { value: G; names: Record<G, string>; onChange: (g: G) => void }) {
  return <div role="radiogroup" aria-label={useP().form.goal} className="grid grid-cols-2 gap-2">{(Object.keys(names) as G[]).map((g) => <Choice key={g} on={g === value} onClick={() => onChange(g)}>{names[g]}</Choice>)}</div>;
}
function Reserve({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const { form } = useP();
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{form.rir}</legend>
      <div role="radiogroup" aria-label={form.rir} className="grid grid-cols-6 gap-2">
        {RIR.map((n) => <Choice key={n} on={value === n} onClick={() => onChange(n)} label={n === 5 ? '5+' : String(n)}>{n === 5 ? '5+' : n}</Choice>)}
        <Choice on={value === null} onClick={() => onChange(null)} className="col-span-6 text-[16px]!">{form.rirUnknown}</Choice>
      </div>
    </fieldset>
  );
}

/** The first session and the end of the cycle, counted with the same rules as the real plan. */
function Preview({ track, settings }: { track: Track; settings: PgSettings }) {
  const p = useP();
  const f = useFormat();
  const show = useShow();
  const { input } = useProgression();
  const later = useDeferredValue(track);
  const result = useMemo(() => {
    const tracks = [...input.tracks.filter((t) => t.id !== later.id && !(t.kind === 'aerobic' && later.kind === 'aerobic')), later];
    // The records made before a change of the goal keep their meaning, as after saving
    const was = input.tracks.find((t) => t.id === later.id);
    const changes = was ? [...input.changes, { id: 'preview', at: input.now, day: input.today, type: 'edit' as const, trackId: was.id, was }] : input.changes;
    const x = { ...input, tracks, changes, settings: { ...settings, ...(!input.tracks.length && { start: input.today }) } };
    const plan = buildPlan(x);
    const day = plan.days.find((d) => d.aerobic?.trackId === later.id || d.strength.some((s) => s.trackId === later.id));
    return { x, plan, day, end: forecast(x, plan.world, later).at(-1), now: forecast(x, plan.world, later)[0] };
  }, [input, later, settings]);
  const { x, plan, day, end, now } = result;
  const lift = day?.strength.find((s) => s.trackId === later.id)?.dose;
  // Before a race its time says more than a pace
  const metres = later.kind === 'aerobic' && raceNow(later, plan.world.aerobic[later.id]?.anchor) ? later.raceMetres : null;
  const time = (v: number) => clock(Math.round(raceSeconds(v, metres!)));
  const value = (v: number) => (later.kind === 'strength' ? `${show.kg(Math.round(v))} ${p.units.kg}` : metres ? time(v) : show.rate(later.activity, v));
  return (
    <Section title={p.form.preview}>
      <div className="rounded-[26px] bg-surface p-5">
        <Facts rows={[
          ...(day ? [[p.form.first, lift && later.kind === 'strength' ? show.lift(later, lift) : day.aerobic ? `${p.types[day.aerobic.dose.type]}, ${show.run(day.aerobic.dose)}` : '', f.day(day.day)] as [string, string, string]] : []),
          ...(now ? [[later.kind === 'strength' ? p.track.max : metres ? `${show.race(metres)}, ${p.track.now.toLowerCase()}` : p.track.anchor, value(now.value)] as [string, string]] : []),
          ...(end && later.goal !== 'maintain' ? [[p.form.forecast(p.weeks(settings.weeks)), later.kind === 'strength' ? `${show.kg(Math.round(end.low))}–${value(end.high)}` : metres ? `${time(end.high)}–${time(end.low)}` : show.range(later.activity, [end.low, end.high])] as [string, string]] : []),
        ]} />
      </div>
      <TargetCard x={x} plan={plan} track={later} />
      {end && later.goal !== 'maintain' && <p className="mt-2 text-[14px] leading-relaxed text-muted">{p.form.limit}</p>}
    </Section>
  );
}

/** Shared end of both forms: available days, health questions, errors and saving. */
function useSave() {
  const p = useP();
  const { cleared } = useProgression();
  const [, go] = useLocation();
  const [health, setHealth] = useState<Health>({});
  const [error, setError] = useState('');
  const save = async (problem: InputProblem | null, run: () => Promise<unknown>, to = '/progression/plan') => {
    if (problem) return setError(p.problems[problem]);
    if (!cleared && !answered(health)) return setError(p.healthNeed);
    try {
      if (!cleared) await saveCalendar(db, { hold: risky(health) });
      await run();
      go(to, { replace: true });
    } catch {
      setError(p.log.error);
    }
  };
  return { save, error, fail: (x: InputProblem) => setError(p.problems[x]), clear: () => setError(''), questions: !cleared && <HealthQuestions value={health} onChange={(v) => { setHealth(v); setError(''); }} /> };
}
/** Creating goes in four short steps. A change of an existing goal stays on one page. */
const STEPS = 4;
/** The plan is one for all goals. Another term starts it from today, the same one lets a new goal join it. */
function useTerm() {
  const { input, plan, today } = useProgression();
  const { settings, tracks } = input;
  const [weeks, setWeeks] = useState<Cycle>(settings.weeks);
  const restart = !!tracks.length && (weeks !== settings.weeks || today > plan.end);
  return { weeks, setWeeks, restart, joins: !!tracks.length && !restart, patch: { weeks, ...(restart && { start: today }) } };
}
function Term({ term }: { term: ReturnType<typeof useTerm> }) {
  const p = useP();
  const x = p.form;
  const { plan } = useProgression();
  return (
    <Section title={x.term}>
      <Segmented label={x.term} value={term.weeks} onChange={term.setWeeks} options={CYCLES.map((n) => ({ value: n, label: String(n) }))} />
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{term.restart ? x.termRestart(p.weeks(term.weeks)) : term.joins ? x.termJoin(plan.week + 1, term.weeks) : p.weeks(term.weeks)}</p>
    </Section>
  );
}
/** One limit for every session of the plan. */
export function SessionTime({ value, onChange, long }: { value: number | null; onChange: (v: number | null) => void; long?: boolean }) {
  const x = useP().form;
  return (
    <Section title={x.time0}>
      <Segmented label={x.time0} value={value ?? 0} onChange={(n) => onChange(n || null)} options={[...TIMES.map((n) => ({ value: n as number, label: String(n) })), { value: 0, label: x.noLimit }]} />
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{x.timeNote}{long && value !== null && ` ${x.timeLong}`}</p>
    </Section>
  );
}
function useSteps(whole: boolean, problems: (InputProblem | null)[], fail: (p: InputProblem) => void) {
  const [step, setStep] = useState(0);
  const last = whole || step === STEPS - 1;
  const next = () => {
    const problem = problems[step];
    if (problem) return fail(problem);
    setStep(step + 1);
    scrollTo(0, 0);
  };
  return { on: (n: number) => whole || step === n, first: step === 0, last, next, back: () => { setStep(step - 1); scrollTo(0, 0); }, step };
}
function StepHead({ step }: { step: number }) {
  const x = useP().form;
  return (
    <>
      <div className="mt-2 grid grid-cols-4 gap-1.5" role="img" aria-label={x.stepOf(step + 1, STEPS)}>{Array.from({ length: STEPS }, (_, i) => <span key={i} className={`h-1.5 rounded-full ${i <= step ? 'bg-violet' : 'bg-track'}`} />)}</div>
      <h2 className="mt-5 text-[24px] leading-tight" aria-live="polite">{x.stepTitles[step]}</h2>
    </>
  );
}
const Footer = ({ error, text, onSave }: { error: string; text: string; onSave: () => void }) => (
  <BottomBar><div className="flex-1">{error && <p role="alert" className="mb-2 text-[15px] leading-snug text-red-ink">{error}</p>}<Button className="w-full" onClick={onSave}>{text}</Button></div></BottomBar>
);

export function StrengthForm({ id }: { id?: string }) {
  const p = useP();
  const x = p.form;
  const s = useS();
  const a = useA();
  const f = useFormat();
  const { input, raw } = useProgression();
  const old = input.tracks.find((t): t is StrengthTrack => t.id === id && t.kind === 'strength');
  const { save, error, clear, fail, questions } = useSave();
  const back = useBack();
  const term = useTerm();
  const [newId] = useState(uid);
  const [createdAt] = useState(() => Date.now());
  const taken = input.tracks.flatMap((t) => (t.kind === 'strength' && t.id !== id && t.exerciseId ? [t.exerciseId] : []));
  const free = LOADED.filter((e) => !taken.includes(e));
  const [exercise, setExercise] = useState<ExerciseId | 'own'>(old ? old.exerciseId ?? 'own' : free[0] ?? 'own');
  const [name, setName] = useState(old?.name ?? '');
  const [muscle, setMuscle] = useState<Muscle>(old?.muscle ?? 'front');
  const [target, setTarget] = useState(old?.target ? String(old.target) : '');
  const [kind, setKind] = useState(old?.load ?? 'bar');
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('5');
  const [rir, setRir] = useState<number | null>(2);
  const [sets, setSets] = useState('3');
  const [max, setMax] = useState('');
  const [goal, setGoal] = useState<StrengthGoal>(old?.goal ?? 'strength');
  const [level, setLevel] = useState<Level>(old?.level ?? (raw.strProfile?.experience ?? 'some'));
  const [perWeek, setPerWeek] = useState<1 | 2 | 3>(old?.perWeek ?? 2);
  const [step, setStep] = useState(old?.step ?? raw.strProfile?.step ?? 2.5);
  const [body, setBody] = useState(input.settings.bodyMass ? String(input.settings.bodyMass) : '');
  const [days, setDays] = useState(input.settings.days);
  const [time, setTime] = useState(input.settings.sessionMinutes ?? null);
  if (id && !old) return <NotFound />;

  const load = exercise === 'own' ? kind : (EXERCISES[exercise].load as StrengthTrack['load']);
  const known = exercise !== 'own' ? raw.strProfile?.lifts[exercise]?.max : null;
  const result = { load: number(weight) ?? NaN, reps: number(reps) ?? NaN, rir, sets: number(sets) ?? 3 };
  const tested = number(max);
  const mass = number(body);
  const noDays: InputProblem | null = days.length < perWeek ? 'days' : null;
  const badResult: InputProblem | null = exercise === 'own' && !name.trim() ? 'required'
      : old ? null
        : !weight.trim() || !reps.trim() ? 'required'
          : checkStrength({ load: result.load, reps: result.reps, rir, max: tested }, load === 'belt') ?? (!within('sets', result.sets) || !Number.isInteger(result.reps) || (load === 'belt' && mass === null) || (mass !== null && !within('bodyMass', mass)) ? 'range' : null);
  const wanted = goal === 'maintain' ? null : number(target);
  const badTarget: InputProblem | null = wanted !== null && !within('max', wanted) ? 'range' : null;
  const problem = badResult ?? badTarget ?? noDays;
  const steps = useSteps(!!old, [badResult, badTarget, noDays], fail);
  const track: StrengthTrack = {
    id: old?.id ?? newId, kind: 'strength', createdAt: old?.createdAt ?? createdAt, exerciseId: exercise === 'own' ? null : exercise, name: exercise === 'own' ? name.trim() : '', 
    region: exercise !== 'own' ? regionOf(exercise) : old && !old.muscle ? old.region : muscle === 'push' || muscle === 'pull' ? 'upper' : 'legs', ...(exercise === 'own' && (!old || old.muscle) && { muscle }),
    load, level, goal, perWeek, step, result: old?.result ?? result, max: old ? old.max : tested, target: wanted,
  };
  const settings: PgSettings = { ...input.settings, ...(!old && term.patch), days, sessionMinutes: time, bodyMass: mass && within('bodyMass', mass) ? mass : input.settings.bodyMass };
  const submit = () => save(problem, async () => {
    if (old) {
      await updateTrack(db, track);
      if (days !== input.settings.days) await db.pgSettings.update('me', { days });
    } else await addTrack(db, track, settings);
  }, old ? `/progression/track/${old.id}` : undefined);

  return (
    <main className="screen pb-40!" onChange={clear}>
      <PageHead title={old ? p.track.edit : x.strengthTitle} onBack={() => (old ? history.back() : steps.first ? back() : steps.back())} />
      {!old && <StepHead step={steps.step} />}
      {!old && steps.on(0) && (
        <div className="mt-5 space-y-5">
          <Select label={x.exercise} value={exercise} onChange={(v) => { setExercise(isExerciseId(v) ? v : 'own'); setWeight(''); }}>
            {free.map((e) => <option key={e} value={e}>{s.exercises[e].name}</option>)}
            <option value="own">{x.ownExercise}</option>
          </Select>
          {exercise === 'own' && (
            <>
              <TextField label={x.name} value={name} onChange={setName} />
              <Select label={x.region} value={muscle} onChange={(v) => setMuscle(v as Muscle)}>{MUSCLES.map((m) => <option key={m} value={m}>{p.muscles[m]}</option>)}</Select>
              <Select label={x.loadType} value={kind} onChange={(v) => setKind(v as typeof kind)}>{(['bar', 'hand', 'belt'] as const).map((k) => <option key={k} value={k}>{x.loads[k]}</option>)}</Select>
            </>
          )}
          <p className="leading-relaxed text-muted">{x.resultStrength}</p>
          <WeightField label={`${x.weight}${load === 'bar' ? '' : ` (${load === 'hand' ? p.session.perHand : p.session.added})`}`} value={weight} step={step} onChange={(v) => { setWeight(v); clear(); }} />
          {!!known && <Button variant="outline" className="w-full" onClick={() => { setWeight(f.num(Math.round(known))); setReps('1'); setRir(0); }}>{x.take(f.num(Math.round(known)))}</Button>}
          <WeightField label={x.reps} value={reps} step={1} onChange={(v) => { setReps(v); clear(); }} />
          {result.reps > 10 && <Note>{x.manyReps}</Note>}
          <Reserve value={rir} onChange={setRir} />
          {load === 'belt' && <DecimalField label={x.bodyMass} value={body} onChange={setBody} />}
        </div>
      )}
      {steps.on(1) && (
        <>
          <Section title={x.goal}><Goals value={goal} names={p.strengthGoals} onChange={setGoal} />
            {goal !== 'maintain' && <div className="mt-4"><DecimalField label={x.target} value={target} onChange={setTarget} /><p className="mt-2 text-[14px] leading-relaxed text-muted">{x.targetNote}</p></div>}
          </Section>
          <Section title={x.level}><LevelPicker value={level} onChange={setLevel} /></Section>
        </>
      )}
      {steps.on(2) && (
        <>
          {!old && <Term term={term} />}
          <Section title={x.perWeek}><Segmented label={x.perWeek} value={perWeek} onChange={setPerWeek} options={([1, 2, 3] as const).map((n) => ({ value: n, label: String(n) }))} /></Section>
          <Section title={x.days}><Days label={x.days} value={days} names={a.setup.weekdays} full={a.setup.weekdaysFull} order={WEEK} onChange={setDays} /></Section>
          {!old && <SessionTime value={time} onChange={setTime} />}
        </>
      )}
      {steps.on(0) && (
        <div className="mt-7 border-t border-line">
          <Fold title={x.precise}>
            <p className="mb-4 text-[15px] text-muted">{x.preciseNote}</p>
            <div className="space-y-4">
              <Select label={x.step} value={String(step)} onChange={(v) => setStep(Number(v))}>{[0.5, 1, 1.25, 2, 2.5, 5].map((n) => <option key={n} value={n}>{f.num(n)} {p.units.kg}</option>)}</Select>
              {!old && <NumberField label={x.sets} value={sets} max={2} onChange={setSets} />}
              {!old && <DecimalField label={x.max} value={max} onChange={setMax} />}
              {!old && load !== 'belt' && <DecimalField label={x.bodyMass} value={body} onChange={setBody} />}
            </div>
          </Fold>
        </div>
      )}
      {steps.last && (
        <>
          {!problem && <Preview track={track} settings={settings} />}
          {input.settings.youth && <div className="mt-4"><Note>{x.youth}</Note></div>}
          {questions}
        </>
      )}
      <Footer error={error} text={old ? x.saveEdit : steps.last ? x.save : x.next} onSave={steps.last ? submit : steps.next} />
    </main>
  );
}

interface EffortText { metres: string; time: string; watts: string }
const EMPTY: EffortText = { metres: '', time: '', watts: '' };
const isEmpty = (e: EffortText, activity: Activity) => !e.time.trim() && !(activity === 'bike' ? e.watts : e.metres).trim();
function toEffort(e: EffortText, activity: Activity): Effort | null {
  const seconds = parseTime(e.time);
  const amount = number(activity === 'bike' ? e.watts : e.metres);
  return seconds && amount ? { seconds, ...(activity === 'bike' ? { watts: amount } : { metres: amount }) } : null;
}
function EffortFields({ activity, value, onChange }: { activity: Activity; value: EffortText; onChange: (e: EffortText) => void }) {
  const x = useP().form;
  return (
    <div className="grid grid-cols-2 items-end gap-3">
      {activity === 'bike' ? <NumberField label={x.watts} value={value.watts} max={4} onChange={(watts) => onChange({ ...value, watts })} /> : <NumberField label={x.distance} value={value.metres} max={6} onChange={(metres) => onChange({ ...value, metres })} />}
      <TextField label={x.time} hint={x.timeHint} value={value.time} max={8} numeric onChange={(time) => onChange({ ...value, time })} />
    </div>
  );
}

/** Usual races of each sport, metres. */
const RACES: Partial<Record<Activity, number[]>> = { run: [800, 1500, 5000, 10_000, HALF, MARATHON], row: [2000, 5000, 6000], swim: [400, 1500, 5000] };
function RacePicker({ activity, value, onChange }: { activity: Activity; value: string; onChange: (v: string) => void }) {
  const x = useP().form;
  const show = useShow();
  const list = RACES[activity] ?? [];
  const [other, setOther] = useState(!list.includes(Number(value)));
  return (
    <div className="mt-5">
      {!!list.length && (
        <div role="radiogroup" aria-label={x.race} className="grid grid-cols-[repeat(auto-fit,minmax(98px,1fr))] gap-2">
          {list.map((m) => <Choice key={m} on={!other && Number(value) === m} onClick={() => { setOther(false); onChange(String(m)); }} className="text-[15px]!">{show.race(m)}</Choice>)}
          <Choice on={other} onClick={() => { setOther(true); onChange(''); }} className="text-[15px]!">{x.otherDistance}</Choice>
        </div>
      )}
      {(other || !list.length) && <div className="mt-3"><NumberField label={x.race} value={value} max={6} onChange={onChange} /></div>}
    </div>
  );
}

export function AerobicForm({ id }: { id?: string }) {
  const p = useP();
  const x = p.form;
  const a = useA();
  const { input, raw } = useProgression();
  const { profile: user } = useData();
  const old = input.tracks.find((t): t is AerobicTrack => t.id === id && t.kind === 'aerobic');
  const current = input.tracks.find((t) => t.kind === 'aerobic');
  const { save, error, clear, fail, questions } = useSave();
  const back = useBack();
  const term = useTerm();
  const [newId] = useState(uid);
  const [createdAt] = useState(() => Date.now());
  const fitness = currentFitness(raw.aeroTests, raw.calendar.hrMax, user.age ? estimatedHrMax(user.age) : null);
  const text = (n: number | null | undefined) => (n ? String(Math.round(n * 10) / 10) : '');
  const [activity, setActivity] = useState<Activity>(old?.activity ?? 'run');
  const [first, setFirst] = useState(EMPTY);
  const [second, setSecond] = useState(EMPTY);
  const [without, setWithout] = useState(false);
  const [goal, setGoal] = useState<AerobicGoal>(old?.goal ?? 'base');
  const [level, setLevel] = useState<Level>(old?.level ?? (raw.calendar.updatedAt ? raw.calendar.experience : 'some'));
  const [perWeek, setPerWeek] = useState<AerobicTrack['perWeek']>(old?.perWeek ?? 3);
  const [days, setDays] = useState(input.settings.days);
  const [week, setWeek] = useState('90');
  const [longest, setLongest] = useState('40');
  const [race, setRace] = useState(old?.raceMetres ? String(old.raceMetres) : '10000');
  const [target, setTarget] = useState(old?.target ? clock(old.target) : '');
  const [time, setTime] = useState(input.settings.sessionMinutes ?? null);
  const [mas, setMas] = useState(text(fitness.mas));
  const [vo2, setVo2] = useState('');
  const [heart, setHeart] = useState({ hrRest: text(input.settings.hrRest), hrThreshold: text(input.settings.hrThreshold), hrMax: text(input.settings.hrMax) });
  if (id && !old) return <NotFound />;

  const byFeel = without || activity === 'other';
  const texts = byFeel ? [] : [first, second].filter((e, i) => i === 0 || !isEmpty(e, activity));
  // With a measured aerobic speed a run result is not needed
  const speed = activity === 'run' && !byFeel;
  const parsed = texts.filter((e) => !isEmpty(e, activity)).map((e) => toEffort(e, activity));
  const efforts = parsed.filter((e) => e !== null);
  const hr = { hrRest: number(heart.hrRest), hrThreshold: number(heart.hrThreshold), hrMax: number(heart.hrMax) };
  const masNow = speed ? number(mas) : null;
  const vo2Now = speed ? number(vo2) : null;
  const distance = goal === 'race' ? number(race) : null;
  const volume = { weekMinutes: number(week) ?? NaN, longest: number(longest) ?? NaN };
  const noDays: InputProblem | null = days.length < perWeek ? 'days' : null;
  const badRace: InputProblem | null = goal === 'race' && !(distance && distance >= (activity === 'swim' ? 200 : 800) && distance <= 100_000) ? 'range' : null;
  const timed = goal === 'race' && activity !== 'bike' && !byFeel && (!old || old.efforts.length > 0 || !!old.mas || !!old.vo2max);
  const wanted = timed && target.trim() ? parseTime(target) : null;
  const badTarget: InputProblem | null = !timed || !target.trim() || badRace ? null : wanted ? checkEffort(activity, { seconds: wanted, metres: distance! }) : 'duration';
  const badResult: InputProblem | null = checkHeart(hr) ?? (old ? null
        : parsed.length !== efforts.length ? 'required'
          : !byFeel && !efforts.length && !masNow && !vo2Now ? 'required'
            : checkEfforts(activity, efforts) ?? ((masNow !== null && !within('mas', masNow)) || (vo2Now !== null && !within('vo2max', vo2Now)) ? 'range' : checkVolume(volume.weekMinutes, volume.longest)));
  const problem = badResult ?? badRace ?? badTarget ?? noDays;
  const steps = useSteps(!!old, [badResult, badRace ?? badTarget, noDays], fail);
  const track: AerobicTrack = {
    id: old?.id ?? newId, kind: 'aerobic', createdAt: old?.createdAt ?? createdAt, activity, level, goal, perWeek, raceMetres: distance, target: wanted,
    // The smallest week the plan can work with
    ...(old ? { efforts: old.efforts, mas: old.mas, vo2max: old.vo2max, weekMinutes: old.weekMinutes, longest: old.longest } : { efforts, mas: masNow, vo2max: vo2Now, weekMinutes: Math.max(volume.weekMinutes || 0, perWeek * 15), longest: Math.max(volume.longest || 0, 15) }),
  };
  const settings: PgSettings = { ...input.settings, ...(!old && term.patch), ...hr, days, sessionMinutes: time };
  const long = ['half', 'marathon'].includes(distanceOf(track) ?? '');
  const submit = () => save(problem, async () => {
    if (old) {
      await updateTrack(db, track);
      await db.pgSettings.update('me', { days, ...hr });
    } else await addTrack(db, track, settings);
  }, old ? `/progression/track/${old.id}` : undefined);

  return (
    <main className="screen pb-40!" onChange={clear}>
      <PageHead title={old ? p.track.edit : x.aerobicTitle} onBack={() => (old ? history.back() : steps.first ? back() : steps.back())} />
      {!old && <StepHead step={steps.step} />}
      {!old && steps.on(0) && (
        <div className="mt-5 space-y-5">
          {current && <Note tone="warn">{x.replace}</Note>}
          <Select label={x.activity} value={activity} onChange={(v) => { setActivity(v as Activity); setFirst(EMPTY); setSecond(EMPTY); setTarget(''); setRace(String(RACES[v as Activity]?.[1] ?? 10_000)); }}>{ACTIVITIES.map((k) => <option key={k} value={k}>{p.activities[k]}</option>)}</Select>
          {!byFeel && <><p className="leading-relaxed text-muted">{x.resultAerobic}</p><EffortFields activity={activity} value={first} onChange={setFirst} /></>}
          {efforts.some(farEffort) && efforts.length === 1 && <Note>{x.far}</Note>}
          {activity !== 'other' && <Choice on={without} onClick={() => setWithout(!without)} className="w-full text-[16px]!">{x.noResult}</Choice>}
          {byFeel && <p className="text-[15px] leading-relaxed text-muted">{x.noResultNote}</p>}
          <div className="grid grid-cols-2 items-end gap-3"><NumberField label={x.weekMinutes} value={week} onChange={setWeek} /><NumberField label={x.longest} value={longest} max={3} onChange={setLongest} /></div>
        </div>
      )}
      {steps.on(1) && (
        <>
          <Section title={x.goal}>
            <Goals value={goal} names={p.aerobicGoals} onChange={setGoal} />
            {goal === 'race' && <RacePicker key={activity} activity={activity} value={race} onChange={(v) => { setRace(v); setTarget(''); clear(); }} />}
            {timed && <div className="mt-4"><TextField label={x.targetTime} hint={x.timeHint} value={target} max={8} numeric onChange={setTarget} /><p className="mt-2 text-[14px] leading-relaxed text-muted">{x.targetNote}</p></div>}
          </Section>
          <Section title={x.level}><LevelPicker value={level} onChange={setLevel} /></Section>
        </>
      )}
      {steps.on(2) && (
        <>
          {!old && <Term term={term} />}
          <Section title={x.perWeek}><Segmented label={x.perWeek} value={perWeek} onChange={setPerWeek} options={([1, 2, 3, 4, 5, 6] as const).map((n) => ({ value: n, label: String(n) }))} /></Section>
          <Section title={x.days}><Days label={x.days} value={days} names={a.setup.weekdays} full={a.setup.weekdaysFull} order={WEEK} onChange={setDays} /></Section>
          {!old && <SessionTime value={time} onChange={setTime} long={long} />}
        </>
      )}
      {steps.on(0) && (
        <div className="mt-7 border-t border-line">
          <Fold title={x.precise}>
            <p className="mb-4 text-[15px] text-muted">{x.preciseNote}</p>
            <div className="space-y-4">
              {!old && !byFeel && <fieldset><legend className="font-semibold">{x.second}</legend><p className="mt-1 mb-3 text-[14px] leading-relaxed text-muted">{x.secondNote}</p><EffortFields activity={activity} value={second} onChange={setSecond} /></fieldset>}
              {!old && speed && <div className="grid grid-cols-2 items-end gap-3"><DecimalField label={x.mas} value={mas} onChange={setMas} /><DecimalField label={x.vo2} value={vo2} onChange={setVo2} /></div>}
              <HeartFields value={heart} onChange={setHeart} />
            </div>
          </Fold>
        </div>
      )}
      {steps.last && <>{!problem && <Preview track={track} settings={settings} />}{questions}</>}
      <Footer error={error} text={old ? x.saveEdit : steps.last ? x.save : x.next} onSave={steps.last ? submit : steps.next} />
    </main>
  );
}
type Heart = Record<'hrRest' | 'hrThreshold' | 'hrMax', string>;
export function HeartFields({ value, onChange }: { value: Heart; onChange: (h: Heart) => void }) {
  const x = useP().form;
  return <div className="grid grid-cols-3 items-end gap-3">{(['hrRest', 'hrThreshold', 'hrMax'] as const).map((k) => <NumberField key={k} label={x[k]} value={value[k]} max={3} onChange={(v) => onChange({ ...value, [k]: v })} />)}</div>;
}

/** A fresh result moves the estimate, and the plan is counted again from it. */
export function ResultForm({ id }: { id: string }) {
  const { input } = useProgression();
  const track = input.tracks.find((t) => t.id === id);
  if (!track) return <NotFound />;
  return track.kind === 'strength' ? <StrengthResultForm track={track} /> : <AerobicResultForm track={track} />;
}
function StrengthResultForm({ track }: { track: StrengthTrack }) {
  const p = useP();
  const { save, error, questions } = useSave();
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('5');
  const [rir, setRir] = useState<number | null>(1);
  const r = { load: number(weight) ?? NaN, reps: number(reps) ?? NaN, rir };
  const problem = weight.trim() ? checkStrength({ ...r, max: null }, track.load === 'belt') ?? (Number.isInteger(r.reps) ? null : 'reps' as const) : 'required' as const;
  return (
    <main className="screen pb-40!">
      <PageHead title={p.track.newResult} onBack={() => history.back()} />
      <p className="mt-3 mb-5 leading-relaxed text-muted">{p.form.resultStrength}</p>
      <div className="space-y-5"><WeightField label={p.form.weight} value={weight} step={track.step} onChange={setWeight} /><WeightField label={p.form.reps} value={reps} step={1} onChange={setReps} /><Reserve value={rir} onChange={setRir} /></div>
      {questions}
      <Footer error={error} text={p.form.saveEdit} onSave={() => save(problem, () => addStrengthResult(db, track.id, r), `/progression/track/${track.id}`)} />
    </main>
  );
}
function AerobicResultForm({ track }: { track: AerobicTrack }) {
  const p = useP();
  const { save, error, questions } = useSave();
  const [text, setText] = useState(EMPTY);
  const effort = toEffort(text, track.activity);
  const problem = effort ? checkEffort(track.activity, effort) : 'required' as const;
  return (
    <main className="screen pb-40!">
      <PageHead title={p.track.newResult} onBack={() => history.back()} />
      <p className="mt-3 mb-5 leading-relaxed text-muted">{p.form.resultAerobic}</p>
      <EffortFields activity={track.activity} value={text} onChange={setText} />
      {effort && !problem && farEffort(effort) && <div className="mt-3"><Note>{p.form.far}</Note></div>}
      {questions}
      <Footer error={error} text={p.form.saveEdit} onSave={() => save(problem, () => addAerobicResult(db, track.id, effort!), `/progression/track/${track.id}`)} />
    </main>
  );
}
