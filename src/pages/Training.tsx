import { Calculator, ChevronRight, Dumbbell, GitFork, Goal, type LucideIcon, Plus, Repeat, Timer } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { moduleProgress, reachedLevel } from '@/analytics/stats';
import { ModuleIcon } from '@/components/ModuleIcon';
import { ProgramCard } from '@/components/ProgramCard';
import { exercisesOf, moduleColor, MODULES } from '@/config/exercises';
import { PROGRAMS } from '@/config/programs';
import { Button, PageHead, Ring, Section } from '@/design-system/ui';
import { useData, useT } from '@/hooks/useData';
import type { ModuleId } from '@/types';
import { NotFound } from './NotFound';

const Tile = ({ icon: Icon }: { icon: LucideIcon }) => <span className="grid size-13 shrink-0 place-items-center rounded-[18px] bg-violet/12 text-violet-ink" aria-hidden><Icon size={25} strokeWidth={1.9} /></span>;
const Row = ({ href, icon, title, note, end }: { href: string; icon: ReactNode; title: string; note: string; end?: ReactNode }) => (
  <li className="border-b border-line last:border-0">
    <Link href={href} className="flex items-center gap-4 py-3">
      {icon}
      <span className="min-w-0 flex-1 leading-snug"><b className="block text-[18px] tracking-tight">{title}</b><span className="text-[15px] text-muted">{note}</span></span>
      {end ?? <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />}
    </Link>
  </li>
);

/** Everything to train, in three groups. The calculator is here too, its plan lives in its own tab. */
export function Training() {
  const t = useT();
  const { results, programs } = useData();
  const [, go] = useLocation();
  const g = t.training.groups;
  return (
    <main className="screen">
      <h1 className="mt-2 text-[36px] leading-tight">{t.training.title}</h1>
      <Section title={g.brain} className="mt-5">
        <ul>
          {MODULES.map((m) => {
            const p = moduleProgress(results, m.id);
            return <Row key={m.id} href={`/module/${m.id}`} icon={<ModuleIcon id={m.id} size={52} />} title={t.modules[m.id].name} note={t.modules[m.id].kind} end={<Ring value={p / 100} size={46} stroke={4} color={m.color} label={`${t.training.progress}: ${p}%`}><span className="text-[14px] font-bold tabular-nums">{p}</span></Ring>} />;
          })}
          <Row href="/reactive" icon={<Tile icon={GitFork} />} title={t.training.reactive} note={t.training.reactiveNote} />
        </ul>
      </Section>
      <Section title={g.ball}><ul><Row href="/solo" icon={<Tile icon={Goal} />} title={t.training.solo} note={t.training.soloNote} /></ul></Section>
      <Section title={g.body}>
        <ul>
          <Row href="/aerobic" icon={<Tile icon={Timer} />} title={t.training.running} note={t.training.runningNote} />
          <Row href="/strength" icon={<Tile icon={Dumbbell} />} title={t.training.strength} note={t.training.strengthNote} />
          <Row href="/progression/new" icon={<Tile icon={Calculator} />} title={t.training.calculator} note={t.training.calculatorNote} />
          <Row href="/intervals" icon={<Tile icon={Repeat} />} title={t.training.intervals} note={t.training.intervalsNote} />
        </ul>
      </Section>
      {programs.length > 0 && (
        <Section title={t.training.mine}><div className="grid grid-cols-2 gap-3">{programs.map((p) => <ProgramCard key={p.id} p={p} />)}</div></Section>
      )}
      <Section title={t.training.programs} action={<Link href="/programs" className="grid min-h-12 place-items-center px-1 font-semibold text-violet-ink">{t.training.programCount(PROGRAMS.length)}</Link>}>
        <div className="grid grid-cols-2 gap-3">{PROGRAMS.slice(0, 4).map((p) => <ProgramCard key={p.id} p={p} />)}</div>
      </Section>
      <Button variant="outline" className="mt-4 w-full" onClick={() => go('/builder')}><Plus size={20} />{t.training.create}</Button>
    </main>
  );
}

export function Programs() {
  const t = useT();
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={t.training.programs} onBack={() => go('/training')} />
      <div className="mt-5 grid grid-cols-2 gap-3">{PROGRAMS.map((p) => <ProgramCard key={p.id} p={p} />)}</div>
    </main>
  );
}

export function ModulePage({ id }: { id: string }) {
  const t = useT();
  const { results } = useData();
  const [, go] = useLocation();
  if (!MODULES.some((m) => m.id === id)) return <NotFound />;
  const m = id as ModuleId;
  return (
    <main className="screen screen-plain">
      <PageHead title={t.modules[m].name} onBack={() => go('/training')} />
      <p className="mt-2 mb-5 max-w-[58ch] leading-relaxed text-muted">{t.modules[m].desc}</p>
      <ul>
        {exercisesOf(m).map((e) => {
          const { level } = reachedLevel(results, e.id);
          return (
            <li key={e.id} className="border-b border-line last:border-0">
              <Link href={`/exercise/${e.id}`} className="flex items-center gap-4 py-4">
                <Ring value={level / 5} color={moduleColor(m)} label={level ? t.progress.reached(level) : t.progress.notTried}><span className="text-[15px] font-bold tabular-nums">{level || '–'}</span></Ring>
                <span className="flex-1"><b className="block text-[18px] tracking-tight">{t.exercises[e.id].name}</b><span className="mt-0.5 block text-[15px] leading-snug text-muted">{t.exercises[e.id].short}</span></span>
                <ChevronRight size={20} className="shrink-0 text-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
