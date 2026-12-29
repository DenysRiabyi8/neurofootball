import { BookOpen, CalendarDays, ChartNoAxesColumn, ChevronRight, ClipboardCheck, Footprints, Layers, SlidersHorizontal, SquarePen } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Fold, Note, RowLink } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { Button, IconButton, PageHead, Ring, Section, Segmented } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { READY } from '../core/programs';
import { levelShare, nextTraining, overallLevel, personalBests } from '../core/stats';
import { REACTIVE_IDS, type ReactiveMode } from '../core/types';
import { nextInCycle, useR, useReactive } from '../ui/useReactive';
import { ExerciseSign } from '../ui/ExerciseSign';

const KEY = 'nf.reactive.mode';
/** The last mode is kept, because the player usually returns to the same place. */
export function useMode(first?: ReactiveMode) {
  const [mode, set] = useState<ReactiveMode>(() => first ?? (localStorage.getItem(KEY) === 'ball' ? 'ball' : 'screen'));
  return [mode, (m: ReactiveMode) => {
    set(m);
    localStorage.setItem(KEY, m);
  }] as const;
}

export function Dashboard() {
  const r = useR();
  const d = r.dashboard;
  const { more } = useT().training;
  const f = useFormat();
  const data = useReactive();
  const { profile, ready, rows, tests } = data;
  const [, go] = useLocation();
  const [mode, setMode] = useMode();
  const bests = personalBests(rows).slice(0, 3);
  const last = tests[0];
  const own = overallLevel(profile.levels[mode]);
  return (
    <main className="screen screen-plain">
      <PageHead title={r.title} onBack={() => go('/training')} action={<IconButton label={d.settings} onClick={() => go('/reactive/calibration')}><SlidersHorizontal size={24} /></IconButton>} />
      {!rows.length && <p className="mt-2 leading-relaxed text-muted">{d.intro}</p>}
      <div className="mt-5"><Segmented label={r.programs.mode} value={mode} options={(['screen', 'ball'] as const).map((v) => ({ value: v, label: r.modes[v] }))} onChange={setMode} /></div>
      {mode === 'ball' && !ready && <Link href="/reactive/calibration" className="mt-3 block"><Note tone="warn">{d.calibrate} <b className="underline">{d.settings}</b></Note></Link>}
      <NextCard mode={mode} />

      <Section title={d.exercises}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {REACTIVE_IDS.map((id) => {
            const s = profile.levels[mode][id];
            return (
              <li key={id}>
                <Link href={`/reactive/exercise/${id}?mode=${mode}`} className="flex h-full items-center gap-4 rounded-[20px] border-[1.5px] border-line p-4">
                  <ExerciseSign id={id} />
                  <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{r.exercises[id].name}</span><span className="block text-[14px] text-muted">{r.exercises[id].short}</span></span>
                  <Ring value={levelShare(s) / 100} size={46} stroke={4} color="var(--violet)" label={`${r.level} ${s.level}`}><b className="text-[17px] tabular-nums">{s.level}</b></Ring>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 leading-relaxed"><b>{d.own}: {own}, {r.levels[own - 1]!.toLowerCase()}.</b> <span className="text-muted">{d.ownNote}</span></p>
      </Section>

      <nav className="mt-7 border-t border-line" aria-label={r.short}>
        <RowLink href="/reactive/programs" icon={<Layers size={24} />} title={d.programs} />
        <RowLink href="/reactive/plan" icon={<CalendarDays size={24} />} title={d.plan} note={data.cycle ? <CycleNote /> : undefined} />
        <RowLink href="/reactive/progress" icon={<ChartNoAxesColumn size={24} />} title={d.history} />
      </nav>
      <div className="border-t border-line">
        <Fold title={more}>
          <RowLink href="/reactive/test" icon={<ClipboardCheck size={24} />} title={d.test} note={last && `${last.part === 'screen' ? r.test.screen : r.test.ball}, ${f.short(last.day)}`} />
          <RowLink href="/reactive/builder" icon={<SquarePen size={24} />} title={d.builder} />
          <RowLink href="/reactive/actions" icon={<Footprints size={24} />} title={d.library} />
          <RowLink href="/reactive/science" icon={<BookOpen size={24} />} title={d.science} />
          {last?.screen && (
            <Section title={d.last} action={<Link href="/reactive/test/screen" className="inline-flex min-h-12 items-center text-violet-ink" aria-label={r.test.result}><ChevronRight size={22} /></Link>}>
              <p className="leading-relaxed text-muted">{f.day(last.day)}. {r.blocks.choice[0]}: {Math.round(last.screen.choice.accuracy)}%{last.screen.choice.rtMedian !== null && `, ${last.screen.choice.rtMedian} ${r.ms}`}.</p>
            </Section>
          )}
          <Section title={d.bests}>
            {bests.length ? <ul>{bests.map((b) => <li key={`${b.exercise}${b.level}`} className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-0"><span className="leading-snug">{r.exercises[b.exercise].name}<span className="block text-[14px] text-muted">{r.level} {b.level}, {f.short(b.day)}</span></span><b className="tabular-nums">{Math.round(b.accuracy)}%</b></li>)}</ul> : <p className="leading-relaxed text-muted">{d.noBests}</p>}
          </Section>
        </Fold>
      </div>
    </main>
  );
}
function CycleNote() {
  const r = useR();
  const f = useFormat();
  const next = nextInCycle(useReactive());
  return <>{next ? `${f.short(next.day)}: ${next.kind === 'test' ? r.plan.kinds.test : r.goals[next.goal][0]}` : r.plan.legend.done}</>;
}

/** One suggestion with its reason. The day comes first, then the cycle, then what lags behind. */
function NextCard({ mode }: { mode: ReactiveMode }) {
  const r = useR();
  const d = r.dashboard;
  const data = useReactive();
  const { profile, rows, tests, load, today, cycle, done } = data;
  const [, go] = useLocation();
  const planned = cycle?.sessions.find((s) => s.day === today && !done.has(s.id));
  const near = planned?.notes.includes('matchNear');
  const next = nextTraining({ profile, rows, mode, assessed: tests.some((t) => t.part === mode), load, today });
  const why = load.reasons.filter((x) => x !== 'team' && x !== 'inSeason' && x !== 'offSeason').map((x) => r.loadReasons[x]).join(', ');

  let head = d.next;
  let name: string;
  let text: string;
  let action = r.start;
  let href: string;
  let second: [string, string] | null = null;
  if (planned && load.matchTo !== 0) {
    head = d.today;
    name = planned.kind === 'test' ? r.plan.kinds.test : near ? r.ready.prematch[0] : r.goals[planned.goal][0];
    text = [planned.kind !== 'test' && !near && r.goals[planned.goal][1], ...planned.notes.map((n) => r.plan.notes[n])].filter(Boolean).join('. ');
    href = planned.kind === 'test' ? '/reactive/test' : `/reactive-run/cycle/${planned.id}`;
    if (planned.kind === 'test') action = d.assessGo;
  } else if (next.kind === 'assess') {
    [name, text, action, href] = [d.assess, d.assessText, d.assessGo, '/reactive/test'];
    second = [d.skipAssess, '/reactive/exercise/dynamic-space'];
  } else if (next.kind === 'recovery') {
    [name, text, href] = [d.recovery, d.recoveryText, '/reactive-run/ready/low-load'];
    action = r.ready['low-load'][0];
  } else if (next.kind === 'ready') {
    [name, text, href] = [r.ready[next.id][0], `${r.ready[next.id][1]} ${why ? d.because(why) : ''}`, `/reactive-run/ready/${next.id}`];
    head = `${d.next}, ${r.minutes(READY[next.id].minutes)}`;
  } else {
    [name, text, href] = [r.goals[next.goal][0], `${r.goals[next.goal][1]}. ${d.why[next.why]}`, `/reactive-run/goal/${next.goal}?min=10&mode=${mode}`];
    head = `${d.next}, ${r.minutes(10)}`;
  }
  return (
    <section className="mt-5 rounded-[26px] bg-surface p-5" data-testid="next">
      <p className="text-muted">{head}</p>
      <h2 className="mt-0.5 text-[24px] leading-tight">{name}</h2>
      <p className="mt-2 leading-relaxed">{text}</p>
      <Button className="mt-4 w-full" onClick={() => go(href)}>{action}</Button>
      {second && <Button variant="quiet" className="mt-1 w-full" onClick={() => go(second[1])}>{second[0]}</Button>}
    </section>
  );
}
