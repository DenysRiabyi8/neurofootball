import { Check } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Facts, Note } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section } from '@/design-system/ui';
import { Missing } from '@/reactive/ui/Missing';
import { useR } from '@/reactive/ui/useReactive';
import { comparable } from '../core/assessment';
import { SCENARIO_IDS, type SoloFootballAssessmentResult } from '../core/types';
import { applyLevels } from '../service';
import { useSelfRows } from '../ui/ResultView';
import { useS, useSolo } from '../ui/useSolo';

export function TestsPage() {
  const s = useS();
  const x = s.test;
  const r = useR();
  const f = useFormat();
  const { tests, ready, reactiveLevel } = useSolo();
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={x.title} onBack={() => go('/solo')} />
      <p className="mt-2 text-[18px] leading-relaxed">{x.intro}</p>
      <p className="mt-3 leading-relaxed text-muted">{x.conditions}</p>
      <div className="mt-4 grid gap-2">
        {!ready && <Link href="/solo/calibration" className="block"><Note tone="warn">{s.dashboard.calibrate} <b className="underline">{s.dashboard.calibration}</b></Note></Link>}
        <Note>{x.honest}</Note>
      </div>
      <Button className="mt-5 w-full" onClick={() => go('/solo-run/test/start')}>{tests.length ? x.again : x.start}</Button>
      {reactiveLevel !== null && <Section title={x.context}><p className="leading-relaxed">{x.contextReactive(reactiveLevel)}</p></Section>}
      <Section title={x.history}>
        {tests.length ? <ul>{tests.map((t) => <li key={t.id}><Link href={`/solo/test/${t.id}`} className="flex min-h-14 items-center justify-between gap-4 border-b border-line"><span>{f.day(t.day)}</span><span className="text-muted">{r.level} {SCENARIO_IDS.map((id) => t.levels[id]).join(' ')}</span></Link></li>)}</ul> : <p className="text-muted">{x.none}</p>}
      </Section>
    </main>
  );
}

export function TestResultPage({ id }: { id: string }) {
  const { tests } = useSolo();
  const test = tests.find((t) => t.id === id);
  return test ? <Result key={id} test={test} before={comparable(test, tests)} /> : <Missing />;
}

function Result({ test, before }: { test: SoloFootballAssessmentResult; before: SoloFootballAssessmentResult | null }) {
  const s = useS();
  const x = s.test;
  const r = useR();
  const f = useFormat();
  const selfRows = useSelfRows();
  const { profile, tests } = useSolo();
  const [, go] = useLocation();
  const [failed, setFailed] = useState(false);
  const same = SCENARIO_IDS.every((id) => profile.levels[id].level === test.levels[id]);
  const earlier = tests.some((t) => t.at < test.at);
  return (
    <main className="screen screen-plain" data-testid="solo-test-result">
      <PageHead title={x.result} onBack={() => go('/solo/test')} />
      <p className="mt-1 text-muted">{f.day(test.day)}</p>
      <section className="mt-6 rounded-[26px] bg-surface p-5">
        <h2 className="mb-1 text-[21px]">{x.levels}</h2>
        <Facts rows={SCENARIO_IDS.map((id) => [s.scenarios[id].name, <span key={id} className="whitespace-nowrap">{test.levels[id]}, {r.levels[test.levels[id] - 1]!.toLowerCase()}</span>])} />
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{x.max}</p>
        {failed && <div className="mt-3"><Note tone="bad" role="alert">{r.error}</Note></div>}
        {same ? <p className="mt-4 flex items-center gap-2 font-semibold text-mint-ink" role="status"><Check size={20} aria-hidden />{x.applied}</p> : <Button className="mt-4 w-full" onClick={() => void applyLevels(db, test.levels).catch(() => setFailed(true))}>{x.apply}</Button>}
      </section>
      <Section title={s.results.self}>
        <p className="mb-4 leading-relaxed text-muted">{before ? `${x.compare} ${f.short(before.day)}.` : earlier ? x.cannot : s.self.note}</p>
        {test.blocks.map(({ scenario, round }) => {
          const old = new Map(selfRows(before?.blocks.filter((b) => b.scenario === scenario).map((b) => b.round) ?? []).map(([label, v]) => [label, v]));
          const rows = selfRows([round]);
          return (
            <div key={scenario} className="mb-6">
              <h3 className="text-[18px]">{s.scenarios[scenario].name}</h3>
              {rows.length ? <Facts rows={rows.map(([label, v]) => (old.has(label) ? [label, v, `${x.before} ${String(old.get(label)).toLowerCase()}`] : [label, v]))} /> : <p className="text-muted">{x.skipped}</p>}
            </div>
          );
        })}
      </Section>
      <div className="mt-6"><Note>{x.honest}</Note></div>
    </main>
  );
}
