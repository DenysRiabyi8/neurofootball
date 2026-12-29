import { Lock, Play } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Button, PageHead, Section, Stepper } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { NotFound } from '@/pages/NotFound';
import { sound } from '@/services/sound';
import { matchDistance } from '../core/plan';
import { daysBetween, shiftDay } from '../core/days';
import { hardestOn, readiness, type ReadinessResult } from '../core/health';
import { prescribe } from '../core/prescribe';
import { doseAt, fitDose, isProtocolId, lightDose, PROTOCOLS, referenceFor, topLevel } from '../core/protocols';
import { type PlannedSession, PROTOCOL_IDS, type ProtocolId, type Readiness, type Scale5 } from '../core/types';
import { BottomBar, Fold, Note, Scale, SourceList, SymptomPicker, Why, WhyList } from '../ui/parts';
import { SessionInfo, useDoseLabel } from '../ui/SessionInfo';
import { useA, useAero, useFormat } from '../ui/useAero';
import { useDose } from './Dashboard';

export function Protocols() {
  const a = useA();
  const f = useFormat();
  const { fitness, profile } = useAero();
  const [, go] = useLocation();
  const doseLabel = useDoseLabel();
  return (
    <main className="screen screen-plain">
      <PageHead title={a.protocol.library} onBack={() => go('/aerobic')} />
      <p className="mt-2 leading-relaxed text-muted">{a.protocol.libraryNote}</p>
      {(['long', 'short', 'easy'] as const).map((family) => (
        <Section key={family} title={a.protocol.families[family]} className="mt-7">
          <ul>
            {PROTOCOL_IDS.filter((id) => PROTOCOLS[id].family === family).map((id) => {
              const { dose } = fitDose(PROTOCOLS[id], profile.dose[family], profile.minutes);
              const p = prescribe(PROTOCOLS[id], dose, fitness, profile.shuttle);
              return (
                <li key={id} className="border-b border-line last:border-0">
                  <Link href={`/aerobic/protocol/${id}`} className="flex min-h-18 items-center justify-between gap-4 py-3">
                    <span className="leading-snug"><b className="block text-[18px] tracking-tight">{a.protocols[id].name}</b><span className="text-[15px] text-muted">{p ? a.protocols[id].short : a.protocol.needs[PROTOCOLS[id].prefer[0]!]}</span></span>
                    {p ? <span className="shrink-0 text-right tabular-nums"><b className="block">{p.speed ? `${f.speed(p.speed)} ${a.units.kmh}` : a.protocol.byFeel}</b><span className="text-[14px] text-muted">{doseLabel(id, dose)}</span></span> : <Lock size={20} className="shrink-0 text-muted" aria-hidden />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
    </main>
  );
}

export function ProtocolPage({ id }: { id: string }) {
  return isProtocolId(id) ? <Detail key={id} id={id} back="/aerobic/protocols" /> : <NotFound />;
}

export function PlannedPage({ id }: { id: string }) {
  const { plan, profile } = useAero();
  const s = plan?.sessions.find((x) => x.id === id);
  if (!s?.protocolId) return <NotFound />;
  // Two hard sessions in a row were too much, so this one is an easy run
  const swap = s.kind === 'key' && profile.swapNext;
  return <Detail key={id} id={swap ? 'easy' : s.protocolId} planned={swap ? { ...s, protocolId: 'easy', light: true } : s} back="/aerobic" />;
}

function Detail({ id, planned, back }: { id: ProtocolId; planned?: PlannedSession; back: string }) {
  const a = useA();
  const x = a.protocol;
  const w = useT().training;
  const text = a.protocols[id];
  const protocol = PROTOCOLS[id];
  const { fitness, profile, ready, done, today } = useAero();
  const [, go] = useLocation();
  const doseLabel = useDoseLabel();
  const doseOf = useDose();
  const advised = planned ? doseOf(planned) : { ...fitDose(protocol, profile.dose[protocol.family], profile.minutes), afterBreak: false };
  const [level, setLevel] = useState(advised.level);
  const [checking, setChecking] = useState(false);
  const dose = planned ? advised.dose : level === advised.level ? advised.dose : doseAt(protocol, level);
  const light = planned?.light ?? false;
  const p = prescribe(protocol, dose, fitness, profile.shuttle);
  const locked = !referenceFor(protocol, fitness);
  const blocked = profile.hold && protocol.family !== 'easy';

  if (checking && p) return <ReadyCheck id={id} level={level} light={light} planned={planned} onBack={() => setChecking(false)} />;
  return (
    <main className="screen pb-36!">
      <PageHead title={text.name} onBack={() => go(back)} />
      <p className="mt-1 text-[17px] text-muted">{text.short}</p>
      <div className="mt-5">
        {p ? <SessionInfo p={p} /> : <Note tone="warn"><b className="block">{x.needs[protocol.prefer[0]!]}</b>{x.needText}</Note>}
      </div>
      {planned && (
        <Section title={w.whyTitle} className="mt-7">
          <WhyList>
            <Why kind="gives" title={w.gives}>{text.goal}</Why>
            <Why kind="day" title={planned.day === today ? w.whyToday : w.whyDay}>
              {[profile.swapNext && id === 'easy' && planned.kind === 'key' && a.dashboard.swap, ...planned.notes.map((n) => x.notes[n]), !planned.notes.length && (planned.kind === 'easy' ? x.plainEasy : x.plain)].filter(Boolean).join(' ')}
            </Why>
            <Why kind="numbers" title={w.whyNumbers}>
              {[p?.speed && p.reference !== 'rpe' ? x.fromTest[p.reference](p.percent!) : x.fromFeel, advised.afterBreak && a.dashboard.break, advised.trimmed && x.trimmed].filter(Boolean).join(' ')}
            </Why>
          </WhyList>
        </Section>
      )}
      {!planned && p && (
        <Section title={x.dose} className="mt-7">
          <Stepper label={doseLabel(id, dose)} value={level} options={protocol.steps.map((_, i) => i)} format={(v) => `${v + 1} / ${topLevel(protocol) + 1}`} onChange={setLevel} />
          <p className="mt-1 text-[14px] leading-relaxed text-muted">{level === advised.level && `${x.recommended.charAt(0).toUpperCase()}${x.recommended.slice(1)}. `}{x.doseNote}</p>
        </Section>
      )}
      <div className="mt-6 border-t border-line">
        <Fold title={x.about}>
          {([['goal', text.goal], ['when', text.when], ['how', text.how], ['limits', text.limits]] as const).map(([k, v]) => <div key={k} className="mb-4 last:mb-0"><h3 className="mb-1 text-[17px]">{x[k]}</h3><p className="max-w-[62ch] leading-relaxed text-muted">{v}</p></div>)}
        </Fold>
        <Fold title={x.sources}>
          <SourceList ids={protocol.sources} evidence={protocol.evidence} />
          {p?.speedEvidence && p.speedEvidence !== protocol.evidence && <p className="mt-3 text-[15px] text-muted">{x.speed}: {a.evidence[p.speedEvidence]}</p>}
        </Fold>
      </div>
      <BottomBar>
        {locked ? <Button className="w-full" onClick={() => go('/aerobic/tests')}>{x.toTest}</Button>
          : !ready || blocked ? <Button className="w-full" onClick={() => go('/aerobic/setup')}>{blocked ? a.dashboard.holdAction : a.dashboard.setup}</Button>
            : <Button className="w-full" disabled={planned && done.has(planned.id)} onClick={() => { scrollTo(0, 0); setChecking(true); }}><Play size={20} strokeWidth={2.4} />{planned && done.has(planned.id) ? a.plan.legend.done : x.start}</Button>}
      </BottomBar>
    </main>
  );
}

function ReadyCheck({ id, level, light, planned, onBack }: { id: ProtocolId; level: number; light: boolean; planned?: PlannedSession; onBack: () => void }) {
  const a = useA();
  const r = a.ready;
  const { profile, logs, today, fitness, lifting } = useAero();
  const [, go] = useLocation();
  const doseLabel = useDoseLabel();
  const [marks, setMarks] = useState<Partial<Record<'sleep' | 'fatigue' | 'legs' | 'mood', Scale5>>>({});
  const [symptoms, setSymptoms] = useState<Readiness['symptoms']>([]);
  const [result, setResult] = useState<ReadinessResult | null>(null);
  const protocol = PROTOCOLS[id];
  const key = protocol.family !== 'easy';
  const complete = marks.sleep && marks.fatigue && marks.legs && marks.mood;

  const check = () => {
    const match = matchDistance(profile, today);
    const played = logs.filter((l) => l.kind === 'match').map((l) => l.day).sort().at(-1);
    const since = played ? daysBetween(played, today) : null;
    const lastKey = logs.find((l) => l.kind === 'run' && l.protocolId && PROTOCOLS[l.protocolId].family !== 'easy');
    setResult(readiness({ ...marks, symptoms } as Readiness, {
      sinceMatch: since !== null && since >= 0 && (match.since === null || since < match.since) ? since : match.since, toMatch: match.to,
      sinceKey: lastKey ? daysBetween(lastKey.day, today) : null, yesterdayRpe: hardestOn([...logs, ...lifting.logs], shiftDay(today, -1)),
    }, key));
    scrollTo(0, 0);
  };
  const start = (target: ProtocolId, l: number, short: boolean) => {
    sound.unlock();
    go(`/aerobic-run/${target}/${l}/${short ? 1 : 0}/${planned?.id ?? 'free'}`);
  };

  if (result) {
    const makeEasy = result.level === 'easy' && key;
    // An easy run cannot become easier, only shorter
    const verdict = result.level === 'easy' && !key ? 'light' : result.level;
    const short = light || verdict === 'light';
    const target = makeEasy ? 'easy' : id;
    const lvl = makeEasy ? fitDose(PROTOCOLS.easy, 0, profile.minutes).level : level;
    const dose = makeEasy ? doseAt(PROTOCOLS.easy, lvl) : short ? lightDose(protocol, doseAt(protocol, level)) : doseAt(protocol, level);
    const p = prescribe(PROTOCOLS[target], dose, fitness, profile.shuttle);
    const can = result.level !== 'stop' && result.level !== 'rest';
    return (
      <main className="screen pb-36!">
        <PageHead title={r.results[verdict]} onBack={() => setResult(null)} />
        <div className="mt-4"><Note tone={result.level === 'stop' ? 'bad' : result.level === 'go' ? 'good' : 'warn'} role="status"><ul className="space-y-1">{result.reasons.map((x) => <li key={x}>{r.reasons[x]}</li>)}</ul></Note></div>
        {can && p && <><h2 className="mt-7 text-[21px]">{a.protocols[target].name}</h2><p className="mb-2 font-semibold tabular-nums">{doseLabel(target, dose)}</p><SessionInfo p={p} /></>}
        <BottomBar>
          {can ? <Button className="flex-1" onClick={() => start(target, lvl, !makeEasy && short)}><Play size={20} strokeWidth={2.4} />{makeEasy ? r.startEasy : r.start}</Button> : <Button className="flex-1" onClick={() => go('/aerobic')}>{r.home}</Button>}
        </BottomBar>
      </main>
    );
  }
  return (
    <main className="screen pb-36!">
      <PageHead title={r.title} onBack={onBack} />
      <p className="mt-2 mb-6 leading-relaxed text-muted">{r.text}</p>
      <div className="space-y-6">
        {(['sleep', 'fatigue', 'legs', 'mood'] as const).map((k) => <Scale key={k} text={r[k]} value={marks[k]} onChange={(v) => setMarks({ ...marks, [k]: v })} />)}
        <SymptomPicker label={r.symptoms} value={symptoms} onChange={setSymptoms} />
      </div>
      <BottomBar><Button className="w-full" disabled={!complete} onClick={check}>{r.check}</Button></BottomBar>
    </main>
  );
}
