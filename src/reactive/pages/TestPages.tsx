import { Check, CircleGauge, Volleyball } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Facts, Note } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section } from '@/design-system/ui';
import { ASSESSMENT_BLOCKS, type AssessmentBlockId, REACTIVE_IDS, type ReactiveAssessmentResult, type ScreenMetrics } from '../core/types';
import { applyLevels } from '../service';
import { Missing } from '../ui/Missing';
import { useR, useReactive } from '../ui/useReactive';

export function TestsPage() {
  const r = useR();
  const x = r.test;
  const f = useFormat();
  const { tests, ready } = useReactive();
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={x.title} onBack={() => go('/reactive')} />
      <p className="mt-2 leading-relaxed text-muted">{x.intro}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {([['screen', x.screen, x.screenText, CircleGauge], ['ball', x.ball, x.ballText, Volleyball]] as const).map(([part, title, text, Icon]) => {
          const last = tests.find((t) => t.part === part);
          return (
            <section key={part} className="flex flex-col rounded-[26px] bg-surface p-5">
              <Icon size={30} className="text-violet-ink" aria-hidden />
              <h2 className="mt-2 text-[21px]">{title}</h2>
              <p className="mt-1.5 flex-1 leading-relaxed text-muted">{text}</p>
              {part === 'ball' && !ready && <Link href="/reactive/calibration" className="mt-2 flex min-h-12 items-center text-[15px] leading-snug text-amber-ink underline">{r.dashboard.calibrate}</Link>}
              <Button className="mt-4 w-full" onClick={() => go(`/reactive-run/test/${part}`)}>{last ? x.again : x.start}</Button>
              {last && <Link href={`/reactive/test/${part}`} className="mt-1 grid min-h-12 place-items-center font-semibold text-violet-ink">{x.result}, {f.short(last.day)}</Link>}
            </section>
          );
        })}
      </div>
      <div className="mt-6 space-y-2"><Note>{x.conditions}</Note><Note>{x.norms}</Note></div>
      <Section title={x.history}>
        {tests.length ? <ul>{tests.map((t) => <li key={t.id}><Link href={`/reactive/test/${t.id}`} className="flex min-h-14 items-center justify-between gap-4 border-b border-line"><span>{t.part === 'screen' ? x.screen : x.ball}</span><span className="text-muted">{f.short(t.day)}</span></Link></li>)}</ul> : <p className="text-muted">{x.none}</p>}
      </Section>
    </main>
  );
}

/** `id` is a part, for its latest result, or one certain test. */
export function TestResultPage({ id }: { id: string }) {
  const { tests } = useReactive();
  const test = tests.find((t) => t.id === id || t.part === id);
  if (!test) return <Missing />;
  const before = tests.find((t) => t.part === test.part && t.version === test.version && t.at < test.at);
  return <TestResult key={test.id} test={test} before={before} />;
}

/** The value that this block exists for. */
const KEY: Record<AssessmentBlockId, 'rt' | 'switchCost' | 'interferenceCost' | 'commissions' | 'changeErrors'> = { simple: 'rt', choice: 'rt', gonogo: 'commissions', switching: 'switchCost', interference: 'interferenceCost', override: 'changeErrors' };

function TestResult({ test, before }: { test: ReactiveAssessmentResult; before: ReactiveAssessmentResult | undefined }) {
  const r = useR();
  const x = r.test;
  const y = r.results;
  const f = useFormat();
  const { profile } = useReactive();
  const [, go] = useLocation();
  const [applied, setApplied] = useState(false);
  const [failed, setFailed] = useState(false);
  const same = REACTIVE_IDS.every((id) => profile.levels[test.part][id].level === test.levels[id]);
  const value = (id: AssessmentBlockId, m: ScreenMetrics): [string, string, number | null, string] => {
    const k = KEY[id];
    if (k === 'commissions') return [y.commissions, y.of(m.commissions, m.nogo), m.commissions, ''];
    if (k === 'changeErrors') return [y.changeErrors, y.of(m.changeErrors, m.changes), m.changeErrors, ''];
    const v = k === 'rt' ? m.rtMedian : m[k];
    return [k === 'rt' ? y.rtMedian : y[k], v === null ? r.progress.noData : `${f.num(v)} ${r.ms}`, v, ` ${r.ms}`];
  };
  const change = (now: number | null, old: number | null | undefined, unit: string) => (now === null || old === null || old === undefined ? undefined : x.delta(`${now > old ? '+' : now < old ? '−' : '±'}${f.num(Math.abs(Math.round(now - old)))}${unit}`));
  const apply = async () => {
    try {
      await applyLevels(db, test.part, test.levels);
      setApplied(true);
    } catch {
      setFailed(true);
    }
  };
  return (
    <main className="screen screen-plain" data-testid="test-result">
      <PageHead title={x.result} onBack={() => go('/reactive/test')} />
      <p className="mt-1 text-muted">{test.part === 'screen' ? x.screen : x.ball}. {f.day(test.day)}</p>
      <section className="mt-6 rounded-[26px] bg-surface p-5">
        <h2 className="mb-1 text-[21px]">{x.suggested}</h2>
        <Facts rows={REACTIVE_IDS.map((id) => [r.exercises[id].name, `${test.levels[id]}, ${r.levels[test.levels[id] - 1]!.toLowerCase()}`])} />
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{x.maxNote}</p>
        {failed && <div className="mt-3"><Note tone="bad" role="alert">{r.error}</Note></div>}
        {applied || same ? <p className="mt-4 flex items-center gap-2 font-semibold text-mint-ink" role="status"><Check size={20} aria-hidden />{x.applied}</p> : <div className="mt-4 grid gap-2"><Button onClick={() => void apply()}>{x.apply}</Button><Button variant="quiet" onClick={() => go('/reactive')}>{x.keep}</Button></div>}
      </section>
      {test.screen && (
        <Section title={y.measured}>
          {before && <p className="mb-3 leading-relaxed text-muted">{x.noise}</p>}
          {ASSESSMENT_BLOCKS.map((id) => {
            const m = test.screen![id];
            const old = before?.screen?.[id];
            const [label, text, n, unit] = value(id, m);
            return (
              <div key={id} className="mb-6">
                <h3 className="text-[18px]">{r.blocks[id][0]}</h3>
                <p className="text-[14px] text-muted">{r.blocks[id][2]}</p>
                <Facts rows={[[y.accuracy, `${Math.round(m.accuracy)}%`, change(m.accuracy, old?.accuracy, '%')], [label, text, change(n, old && value(id, old)[2], unit)]]} />
              </div>
            );
          })}
          <p className="leading-relaxed text-muted">{y.device}</p>
        </Section>
      )}
      {test.ball && (
        <Section title={y.self}>
          <p className="mb-3 text-muted">{r.self.note}</p>
          {test.ball.map(({ exercise, self }) => {
            const old = before?.ball?.find((b) => b.exercise === exercise)?.self;
            return (
              <div key={exercise} className="mb-6">
                <h3 className="text-[18px]">{r.exercises[exercise].name}</h3>
                <Facts rows={[[y.decisions, r.self.shares[self.decisions]!.toLowerCase()], [y.losses, self.losses, change(self.losses, old?.losses, '')], [y.technique, y.of(self.technique, 5), change(self.technique, old?.technique, '')], ...(self.cognitive !== undefined ? [[y.cognitive, y.of(self.cognitive, 10)] as [string, string]] : []), ...(self.physical !== undefined ? [[y.physical, y.of(self.physical, 10)] as [string, string]] : [])]} />
              </div>
            );
          })}
        </Section>
      )}
      <Section title={y.notMeasured}><p className="leading-relaxed text-muted">{test.part === 'ball' ? y.notMeasuredBall : y.notMeasuredScreen}</p></Section>
      <div className="mt-6"><Note>{x.norms}</Note></div>
    </main>
  );
}
