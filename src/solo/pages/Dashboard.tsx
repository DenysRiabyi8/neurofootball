import { BookOpen, CalendarDays, ChartNoAxesColumn, ClipboardCheck, Footprints, Gauge, Infinity as Endless, Layers, MapPin, Play, SlidersHorizontal, SquarePen, Zap } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { Fold, Note, RowLink } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { Button, IconButton, PageHead, Ring, Section } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { useR } from '@/reactive/ui/useReactive';
import { READY } from '../core/programs';
import { HELPS, hintOf, levelShare, nextTraining } from '../core/stats';
import { SCENARIO_IDS } from '../core/types';
import { ScenarioSign } from '../ui/ScenarioSign';
import { nextInCycle, useS, useSolo, useWhy } from '../ui/useSolo';

export function Dashboard() {
  const s = useS();
  const d = s.dashboard;
  const { more } = useT().training;
  const r = useR();
  const f = useFormat();
  const data = useSolo();
  const { profile, ready, rows, tests, cycle, today } = data;
  const [, go] = useLocation();
  const planned = nextInCycle(data);
  const hint = hintOf(rows, today);
  return (
    <main className="screen screen-plain">
      <PageHead title={s.title} onBack={() => go('/training')} action={<IconButton label={d.calibration} onClick={() => go('/solo/calibration')}><SlidersHorizontal size={24} /></IconButton>} />
      {!rows.length && <p className="mt-2 leading-relaxed text-muted">{d.intro}</p>}
      {!ready && <Link href="/solo/calibration" className="mt-4 block"><Note tone="warn">{d.calibrate} <b className="underline">{d.calibration}</b></Note></Link>}
      <NextCard />

      <Link href="/solo/mode/match" className="mt-3 flex items-center gap-4 rounded-[26px] bg-stage p-5 text-white" data-testid="match">
        <span className="min-w-0 flex-1"><span className="block text-[22px] leading-tight font-semibold">{d.match}</span><span className="mt-1 block leading-snug text-white/75">{d.matchText}</span></span>
        <span className="grid size-13 shrink-0 place-items-center rounded-full bg-white text-[#151622]" aria-hidden><Play size={22} fill="currentColor" /></span>
      </Link>
      <Link href="/solo/calibration" className="mt-3 flex min-h-14 items-center justify-between gap-4 border-b border-line"><span>{d.position}: <b>{s.positions[profile.position][0]}</b></span><span className="font-semibold text-violet-ink">{d.change}</span></Link>

      <Section title={d.scenarios}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {SCENARIO_IDS.map((id) => {
            const x = profile.levels[id];
            return (
              <li key={id}>
                <Link href={`/solo/scenario/${id}`} className="flex h-full items-center gap-4 rounded-[20px] border-[1.5px] border-line p-4">
                  <ScenarioSign id={id} />
                  <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{s.scenarios[id].name}</span><span className="block text-[14px] text-muted">{s.scenarios[id].short}</span></span>
                  <Ring value={levelShare(x) / 100} size={46} stroke={4} color="var(--violet)" label={`${r.level} ${x.level}`}><b className="text-[17px] tabular-nums">{x.level}</b></Ring>
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>

      <nav className="mt-7 border-t border-line" aria-label={s.title}>
        <RowLink href="/solo/programs" icon={<Layers size={24} />} title={d.programs} />
        <RowLink href="/solo/plan" icon={<CalendarDays size={24} />} title={d.plan} note={cycle ? (planned ? `${f.short(planned.day)}: ${s.plan.kinds[planned.kind]}` : r.plan.legend.done) : undefined} />
        <RowLink href="/solo/progress" icon={<ChartNoAxesColumn size={24} />} title={d.progress} />
      </nav>
      <div className="border-t border-line">
        <Fold title={more}>
          <RowLink href="/solo/test" icon={<ClipboardCheck size={24} />} title={d.test} note={tests[0] && f.short(tests[0].day)} />
          <RowLink href="/solo/builder" icon={<SquarePen size={24} />} title={d.builder} />
          <RowLink href="/solo/science" icon={<BookOpen size={24} />} title={d.science} />
          <Section title={d.modes}>
            <ul>
              {([['position', MapPin], ['free', Endless], ['high-pressure', Gauge], ['technical', Footprints], ['activation', Zap]] as const).map(([id, Icon]) => <li key={id} className="border-b border-line last:border-0"><RowLink href={`/solo/mode/${id}`} icon={<Icon size={24} />} title={s.modes[id][0]} note={s.modes[id][1]} /></li>)}
            </ul>
          </Section>
        </Fold>
      </div>
      {hint && <Section title={d.hint}><p className="leading-relaxed">{d.hintText(s.problems[hint])} <Link href={HELPS[hint]} className="font-semibold text-violet-ink underline">{s.helps[hint]}</Link>. <span className="text-muted">{d.hintNote}</span></p></Section>}
    </main>
  );
}

/** One suggestion with its reason. The day comes first, then the cycle, then what lags behind. */
function NextCard() {
  const s = useS();
  const d = s.dashboard;
  const r = useR();
  const { profile, rows, tests, load, today, cycle, done } = useSolo();
  const [, go] = useLocation();
  const why = useWhy();
  const planned = cycle?.sessions.find((x) => x.day === today && !done.has(x.id));
  const next = nextTraining({ profile, rows, tests, load });

  let head = d.next;
  let name: string;
  let text: string;
  let action = r.start;
  let href: string;
  let second: [string, string] | null = null;
  if (planned && load.matchTo !== 0) {
    const near = planned.notes.includes('matchNear');
    head = d.today;
    name = planned.kind === 'test' ? s.test.title : near ? s.ready.activation[0] : planned.scenarios.map((x) => s.scenarios[x].name).join(', ');
    text = [s.plan.kinds[planned.kind], ...planned.notes.map((n) => s.plan.notes[n])].join('. ');
    href = planned.kind === 'test' ? '/solo/test' : `/solo-run/cycle/${planned.id}`;
    if (planned.kind === 'test') action = d.assessGo;
  } else if (next.kind === 'assess') {
    [name, text, action, href] = [d.assess, d.assessText, d.assessGo, '/solo/test'];
    second = [d.skipAssess, '/solo/scenario/pressure-escape'];
  } else if (next.kind === 'ready') {
    [name, text, href] = [s.ready[next.id][0], `${s.ready[next.id][1]} ${why ? d.because(why) : ''}`, `/solo-run/ready/${next.id}`];
    head = `${d.next}, ${r.minutes(READY[next.id].minutes)}`;
  } else {
    [name, text, href] = [next.list.map((x) => s.scenarios[x].name).join(', '), d.why[next.why], `/solo-run/personal/now?min=15&list=${next.list.join(',')}`];
    head = `${d.next}, ${r.minutes(15)}`;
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
