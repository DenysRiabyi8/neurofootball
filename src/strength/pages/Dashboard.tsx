import { BookOpen, CalendarDays, ChartNoAxesColumn, Dumbbell, FlaskConical, Library, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { daysBetween } from '@/aerobic/core/days';
import { Fold, Note, RowLink } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, Confirm, IconButton, PageHead } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { EXERCISE_IDS } from '../core/exercises';
import { relative } from '../core/formulas';
import { sessionMinutes } from '../core/program';
import { strengthEnd } from '../core/stats';
import type { PlannedStrength } from '../core/types';
import { dropDraft } from '../service';
import { nextStrength, useBuilder, useS, useStrength } from '../ui/useStrength';

export function Dashboard() {
  const s = useS();
  const d = s.dashboard;
  const t = useT().training;
  const f = useFormat();
  const data = useStrength();
  const { profile, ready, calendar, plan, tests, draft, today } = data;
  const [, go] = useLocation();
  const next = nextStrength(data);
  const lifts = EXERCISE_IDS.filter((id) => profile.lifts[id]?.max);

  return (
    <main className="screen screen-plain">
      <PageHead title={s.title} onBack={() => go('/training')} action={ready && <IconButton label={d.settings} onClick={() => go('/strength/setup')}><Settings2 size={24} /></IconButton>} />
      {draft && !calendar.hold && <Unfinished />}
      {!ready ? (
        <section className="mt-5 rounded-[26px] bg-surface p-5"><p className="mb-5 leading-relaxed">{d.intro}</p><Button className="w-full" onClick={() => go('/strength/setup')}>{d.setup}</Button></section>
      ) : calendar.hold ? <Hold /> : next ? <NextCard s={next} /> : (
        <section className="mt-5 rounded-[26px] bg-surface p-5">
          <h2 className="text-[21px]">{plan && today > strengthEnd(plan) ? d.done : d.none}</h2>
          <p className="mt-1.5 mb-4 leading-normal text-muted">{plan ? d.doneText : d.noneText}</p>
          <Button className="w-full" onClick={() => go('/strength/plan/new')}>{d.create}</Button>
        </section>
      )}

      <nav className="mt-7 border-t border-line" aria-label={s.title}>
        {ready && <RowLink href="/strength/plan" icon={<CalendarDays size={24} />} title={d.program} note={plan && today >= plan.start && today <= strengthEnd(plan) ? s.plan.week(Math.floor(daysBetween(plan.start, today) / 7) + 1, plan.weeks) : undefined} />}
        {ready && !calendar.hold && <RowLink href="/strength/session/free" icon={<Dumbbell size={24} />} title={d.free} />}
        <RowLink href="/strength/tests" icon={<FlaskConical size={24} />} title={d.tests} note={tests[0] ? `${s.tests[tests[0].testId].name}, ${f.short(tests[0].day)}` : undefined} />
        <RowLink href="/strength/progress" icon={<ChartNoAxesColumn size={24} />} title={d.progress} />
      </nav>
      <div className="border-t border-line">
        {ready && (
          <Fold title={d.lifts}>
            {lifts.length ? (
              <>
                <dl>
                  {lifts.map((id) => {
                    const max = profile.lifts[id]!.max!;
                    return (
                      <div key={id} className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-0">
                        <dt className="leading-snug">{s.exercises[id].name}</dt>
                        <dd className="shrink-0 text-right font-semibold tabular-nums">{f.num(Math.round(max))} {s.units.kg}<span className="block text-[14px] font-normal text-muted">{f.num(relative(max, profile.bodyMass))} {s.progress.kgKg}</span></dd>
                      </div>
                    );
                  })}
                </dl>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{d.liftsNote}</p>
              </>
            ) : <p className="leading-relaxed text-muted">{d.noLifts}</p>}
          </Fold>
        )}
        <Fold title={t.more}>
          <RowLink href="/strength/exercises" icon={<Library size={24} />} title={d.library} />
          <RowLink href="/strength/science" icon={<BookOpen size={24} />} title={d.science} />
        </Fold>
      </div>
    </main>
  );
}

export function Hold() {
  const x = useS().session;
  const [, go] = useLocation();
  return (
    <section className="mt-5 rounded-[26px] bg-red/12 p-5 text-red-ink">
      <h2 className="text-[21px]">{x.hold}</h2>
      <p className="mt-1.5 mb-4 leading-relaxed">{x.holdText}</p>
      <Button variant="outline" className="w-full" onClick={() => go('/strength/setup')}>{x.holdAction}</Button>
    </section>
  );
}

function Unfinished() {
  const d = useS().dashboard;
  const { draft } = useStrength();
  const [, go] = useLocation();
  const [asking, setAsking] = useState(false);
  const all = draft!.items.reduce((n, i) => n + i.sets, 0);
  return (
    <section className="mt-5 rounded-[26px] border-[1.5px] border-violet p-5">
      <h2 className="text-[21px]">{d.resume}</h2>
      <p className="mt-1 mb-4 text-muted">{d.resumeText(draft!.done.reduce((n, x) => n + x.length, 0), all)}</p>
      <Button className="w-full" onClick={() => go('/strength-run')}>{d.resumeGo}</Button>
      <Button variant="quiet" className="mt-1 w-full" onClick={() => setAsking(true)}>{d.drop}</Button>
      <Confirm open={asking} onClose={() => setAsking(false)} title={d.dropTitle} text={d.dropText} confirm={d.drop} danger onConfirm={() => { setAsking(false); void dropDraft(db); }} />
    </section>
  );
}

function NextCard({ s: x }: { s: PlannedStrength }) {
  const s = useS();
  const d = s.dashboard;
  const f = useFormat();
  const { today, profile } = useStrength();
  const { build, broke } = useBuilder();
  const [, go] = useLocation();
  const when = x.day === today ? d.today : f.day(x.day);
  if (x.kind === 'test') {
    return (
      <section className="mt-5 rounded-[26px] bg-surface p-5">
        <p className="text-[15px] text-muted">{when}</p>
        <h2 className="mt-0.5 text-[24px]">{d.testDay}</h2>
        <p className="mt-1.5 mb-4 leading-normal text-muted">{d.testDayText}</p>
        <Button className="w-full" onClick={() => go('/strength/tests')}>{d.openTest}</Button>
      </section>
    );
  }
  const { items } = build(x);
  return (
    <section className="mt-5 rounded-[26px] bg-surface p-5">
      <p className="text-[15px] text-muted">{when}</p>
      <h2 className="mt-0.5 text-[24px]">{s.templates[x.template]}</h2>
      <p className="mt-1 text-muted">{s.phases[x.phase]}{(x.light || profile.easyNext) && `, ${s.plan.light}`}. {s.session.about(sessionMinutes(items))}</p>
      <p className="mt-3 leading-relaxed">{items.map((i) => s.exercises[i.exerciseId].name).join(', ')}</p>
      <div className="mt-3 space-y-2 empty:hidden">{profile.easyNext && <Note tone="warn">{s.session.easyNext}</Note>}{broke && <Note tone="warn">{s.session.broke}</Note>}</div>
      <Button className="mt-4 w-full" onClick={() => go(`/strength/session/${x.id}`)}>{d.open}</Button>
    </section>
  );
}
