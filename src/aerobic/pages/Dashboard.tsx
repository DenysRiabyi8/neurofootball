import { BookOpen, CalendarDays, ChartNoAxesColumn, FlaskConical, Library, Settings2, Timer } from 'lucide-react';
import { useLocation } from 'wouter';
import { Button, IconButton, PageHead } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { doseAfterBreak } from '../core/adapt';
import { daysBetween } from '../core/days';
import { plannedDose } from '../core/plan';
import { prescribe } from '../core/prescribe';
import { PROTOCOLS } from '../core/protocols';
import { planEnd } from '../core/stats';
import type { PlannedSession } from '../core/types';
import { Facts, Fold, Note, RowLink } from '../ui/parts';
import { useDoseLabel } from '../ui/SessionInfo';
import { type AeroData, useA, useAero, useFormat } from '../ui/useAero';

/** Tests older than this are worth repeating. Our own limit, no study sets one. */
const TEST_OLD = 56;

export const nextSession = ({ plan, done, today }: AeroData) => plan?.sessions.find((s) => s.day >= today && !done.has(s.id)) ?? null;
/** The dose drops after a break before the next session is shown. */
export function useDose() {
  const { profile, logs, today } = useAero();
  return (s: PlannedSession) => {
    const { family } = PROTOCOLS[s.protocolId!];
    const last = logs.find((l) => l.kind === 'run')?.day ?? null;
    const level = doseAfterBreak(profile.dose[family], last, today);
    return { ...plannedDose(s, { ...profile, dose: { ...profile.dose, [family]: level } }), afterBreak: level < profile.dose[family] };
  };
}

export function Dashboard() {
  const a = useA();
  const d = a.dashboard;
  const t = useT().training;
  const f = useFormat();
  const data = useAero();
  const { profile, ready, fitness, tests, plan, today } = data;
  const [, go] = useLocation();
  const next = nextSession(data);
  const speedDay = [fitness.masDay, fitness.viftDay].filter((x) => x !== null).sort().at(-1);
  const age = speedDay ? daysBetween(speedDay, today) : 0;

  return (
    <main className="screen screen-plain">
      <PageHead title={a.title} onBack={() => go('/training')} action={ready && <IconButton label={d.settings} onClick={() => go('/aerobic/setup')}><Settings2 size={24} /></IconButton>} />
      {!ready ? (
        <section className="mt-5 rounded-[26px] bg-surface p-5">
          <p className="mb-5 leading-relaxed">{d.intro}</p>
          <Button className="w-full" onClick={() => go('/aerobic/setup')}>{d.setup}</Button>
        </section>
      ) : profile.hold ? (
        <section className="mt-5 rounded-[26px] bg-red/12 p-5 text-red-ink">
          <h2 className="text-[21px]">{d.hold}</h2>
          <p className="mt-1.5 mb-4 leading-relaxed">{d.holdText}</p>
          <Button variant="outline" className="w-full" onClick={() => go('/aerobic/setup')}>{d.holdAction}</Button>
        </section>
      ) : next ? <NextCard s={next} /> : (
        <section className="mt-5 rounded-[26px] bg-surface p-5">
          <h2 className="text-[21px]">{plan && today > planEnd(plan) ? d.done : d.noPlan}</h2>
          <p className="mt-1.5 mb-4 leading-normal text-muted">{plan ? d.doneText : d.noPlanText}</p>
          <Button className="w-full" onClick={() => go('/aerobic/plan/new')}>{d.create}</Button>
        </section>
      )}

      {ready && (
        <div className="mt-4 space-y-2 empty:hidden">
          {!speedDay && <Note tone="warn"><b className="block">{d.noSpeed}</b>{d.noSpeedText}</Note>}
          {age >= TEST_OLD && <Note tone="warn">{d.old(age)}</Note>}
        </div>
      )}

      <nav className="mt-6 border-t border-line" aria-label={a.title}>
        {ready && <RowLink href="/aerobic/plan" icon={<CalendarDays size={24} />} title={d.program} note={plan && today >= plan.start && today <= planEnd(plan) ? a.weekOf(Math.floor(daysBetween(plan.start, today) / 7) + 1, plan.weeks) : undefined} />}
        <RowLink href="/aerobic/tests" icon={<Timer size={24} />} title={d.tests} note={tests[0] ? `${a.tests[tests[0].testId].name}, ${f.short(tests[0].day)}` : a.test.never} />
        <RowLink href="/aerobic/progress" icon={<ChartNoAxesColumn size={24} />} title={d.progress} />
      </nav>
      <div className="border-t border-line">
        {ready && (
          <Fold title={d.fitness}>
            <Facts rows={[
              [d.mas, fitness.mas ? `${f.speed(fitness.mas)} ${a.units.kmh}` : d.none],
              [d.vift, fitness.vift ? `${f.speed(fitness.vift)} ${a.units.kmh}` : d.none],
              [d.hrMax, fitness.hrMax ? `${fitness.hrMax} ${a.units.bpm}` : d.none, !!fitness.hrMax && fitness.hrEstimated && d.hrEst],
            ]} />
          </Fold>
        )}
        <Fold title={t.more}>
          <RowLink href="/aerobic/protocols" icon={<Library size={24} />} title={d.library} />
          <RowLink href="/aerobic/science" icon={<BookOpen size={24} />} title={d.science} />
        </Fold>
      </div>
    </main>
  );
}

function NextCard({ s }: { s: PlannedSession }) {
  const a = useA();
  const d = a.dashboard;
  const f = useFormat();
  const { fitness, profile, today } = useAero();
  const [, go] = useLocation();
  const doseLabel = useDoseLabel();
  const doseOf = useDose();
  const when = s.day === today ? d.today : f.day(s.day);
  if (s.kind === 'test') {
    return (
      <section className="mt-5 rounded-[26px] bg-surface p-5">
        <p className="text-[15px] text-muted">{when}</p>
        <h2 className="mt-0.5 flex items-center gap-2 text-[24px]"><FlaskConical size={22} className="text-violet-ink" aria-hidden />{a.tests[s.testId!].name}</h2>
        <p className="mt-1.5 mb-4 leading-normal text-muted">{a.tests[s.testId!].short}</p>
        <Button className="w-full" onClick={() => go(`/aerobic/test/${s.testId}`)}>{d.openTest}</Button>
      </section>
    );
  }
  const swap = s.kind === 'key' && profile.swapNext;
  const shown = swap ? { ...s, protocolId: 'easy' as const, light: true } : s;
  const { dose, afterBreak } = doseOf(shown);
  const p = prescribe(PROTOCOLS[shown.protocolId!], dose, fitness, profile.shuttle);
  return (
    <section className="mt-5 rounded-[26px] bg-surface p-5">
      <p className="text-[15px] text-muted">{when}</p>
      <h2 className="mt-0.5 text-[24px]">{a.protocols[shown.protocolId!].name}</h2>
      <p className="mt-1 text-[18px] font-semibold tabular-nums">{doseLabel(shown.protocolId!, dose)}{p?.speed && `, ${f.speed(p.speed)} ${a.units.kmh}`}</p>
      {p && <p className="mt-0.5 text-muted">{a.protocol.total}: {Math.round(p.totalSec / 60)} {a.units.min}</p>}
      <div className="mt-3 space-y-2 empty:hidden">{swap && <Note tone="warn">{d.swap}</Note>}{afterBreak && <Note tone="warn">{d.break}</Note>}</div>
      <Button className="mt-4 w-full" onClick={() => go(`/aerobic/session/${s.id}`)}>{d.open}</Button>
    </section>
  );
}
