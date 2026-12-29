import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { Facts, Note } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, Confirm, IconButton, PageHead, Section } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { barMax, facts, firstForecast } from '../core/engine';
import { raceNow } from '../core/aerobic';
import { RIEGEL } from '../core/models';
import type { PgChange, PgLog, Track } from '../core/types';
import { deleteLog, deleteTrack } from '../service';
import { ProgressChart } from '../ui/Charts';
import { DecisionLine } from '../ui/parts';
import { clock, useShow } from '../ui/show';
import { TargetCard } from '../ui/Target';
import { useNames, useP, useProgression } from '../ui/useProgression';
import { AerobicForm, StrengthForm } from './Forms';

export function EditTrack({ id }: { id: string }) {
  const track = useProgression().input.tracks.find((t) => t.id === id);
  if (!track) return <NotFound />;
  return track.kind === 'strength' ? <StrengthForm id={id} /> : <AerobicForm id={id} />;
}

export function TrackPage({ id }: { id: string }) {
  const p = useP();
  const x = p.track;
  const f = useFormat();
  const show = useShow();
  const name = useNames();
  const { input, plan } = useProgression();
  const [, go] = useLocation();
  const [asking, setAsking] = useState(false);
  const [gone, setGone] = useState<PgLog | null>(null);
  const t = input.tracks.find((y) => y.id === id);
  const chart = useMemo(() => (t ? { points: firstForecast(input, t), real: facts(input, t) } : null), [input, t]);
  if (!t || !chart) return <NotFound />;

  const lift = plan.world.strength[id];
  const run = plan.world.aerobic[id];
  const est = t.kind === 'strength' ? lift!.max : run!.anchor;
  const value = (v: number) => (t.kind === 'strength' ? `${f.num(Math.round(v))} ${p.units.kg}` : show.rate(t.activity, v));
  const now = t.kind === 'strength' ? barMax(t, lift!, input.settings) : run!.anchor?.value;
  const title = t.kind === 'strength' ? x.max : x.anchor;
  const race = t.kind === 'aerobic' ? raceNow(t, run!.anchor) : null;
  // A change of speed changes the time of a distance a little more
  const spread = est && 1.28 * est.error * RIEGEL;
  const history = [
    ...input.logs.filter((l) => l.aerobic?.trackId === id || l.strength.some((e) => e.trackId === id)).map((log) => ({ at: log.at, day: log.day, log, change: null })),
    ...input.changes.filter((c) => ('trackId' in c && c.trackId === id) || (c.type === 'missed' && c.kind === t.kind)).map((change) => ({ at: change.at, day: change.day, log: null, change })),
  ].sort((a, b) => b.at - a.at).slice(0, 60);
  const retest = t.kind === 'strength' ? lift!.retest : false;
  const canTest = t.kind === 'strength' || t.activity !== 'other';

  return (
    <main className="screen">
      <PageHead title={name(t)} onBack={() => go('/progression')} action={<IconButton label={x.remove} onClick={() => setAsking(true)}><Trash2 size={22} /></IconButton>} />
      {now !== undefined && est && (
        <div className="mt-5 rounded-[26px] bg-surface p-5">
          <p className="text-muted">{title}</p>
          <p className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{value(now)}</p>
          <p className="mt-2 text-[15px] text-muted">{x.error(f.num(Math.round(est.error * 128)))}</p>
        </div>
      )}
      <TargetCard x={input} plan={plan} track={t} />
      {(lift?.stopped || run?.stopped) && <div className="mt-4"><Note tone="bad">{p.reasons.painStrong}</Note></div>}
      {retest && <div className="mt-4"><Note tone="warn">{x.retest}</Note></div>}
      <div className="mt-4 grid gap-3">
        {canTest && <Button variant={retest || lift?.stopped ? 'primary' : 'outline'} onClick={() => go(`/progression/track/${id}/result`)}>{x.newResult}</Button>}
        <Button variant="quiet" onClick={() => go(`/progression/track/${id}/edit`)}>{x.edit}</Button>
      </div>
      {race && spread && (
        <Section title={x.race}>
          <Facts rows={[[show.race((t as { raceMetres: number }).raceMetres), `${clock(Math.round(race * (1 - spread)))} – ${clock(Math.round(race * (1 + spread)))}`]]} />
          {(t as { raceMetres: number }).raceMetres > 30_000 && <p className="mt-2 text-[14px] text-muted">{x.raceNote}</p>}
        </Section>
      )}
      {chart.points.length > 1 && t.goal !== 'maintain' && (
        <Section title={x.chart}>
          <ProgressChart points={chart.points} facts={chart.real} format={value} axisFormat={(v) => (t.kind === 'strength' ? f.num(Math.round(v)) : show.rate(t.activity, v).split(' ')[0]!)} name={title} />
          <p className="mt-2 text-[14px] leading-relaxed text-muted">{x.chartNote}</p>
        </Section>
      )}
      <Section title={x.history}>
        {history.length ? (
          <ul>
            {history.map((h) => (
              <li key={h.log?.id ?? h.change!.id} className="border-b border-line py-4 last:border-0">
                <div className="flex items-start justify-between gap-3"><p className="text-[15px] text-muted">{f.day(h.day)}</p>{h.log && <IconButton label={`${x.deleteLog}: ${f.short(h.day)}`} onClick={() => setGone(h.log)} className="-my-2.5 -mr-3 text-muted"><Trash2 size={18} /></IconButton>}</div>
                {h.log ? <LogLine log={h.log} id={id} /> : <ChangeLine c={h.change!} />}
              </li>
            ))}
          </ul>
        ) : <p className="leading-relaxed text-muted">{x.historyEmpty}</p>}
      </Section>
      <Confirm open={asking} onClose={() => setAsking(false)} title={x.removeTitle} text={x.removeText} confirm={x.remove} danger onConfirm={() => { setAsking(false); void deleteTrack(db, id).then(() => go('/progression', { replace: true })); }} />
      <Confirm open={!!gone} onClose={() => setGone(null)} title={x.deleteLogTitle} text={x.deleteLogText} confirm={x.deleteLog} danger onConfirm={() => { void deleteLog(db, gone!.id); setGone(null); }} />
    </main>
  );

  function goalOf(y: Track) {
    return y.kind === 'strength' ? p.strengthGoals[y.goal] : y.goal === 'race' && y.raceMetres ? show.race(y.raceMetres) : p.aerobicGoals[y.goal];
  }
  function LogLine({ log, id: trackId }: { log: PgLog; id: string }) {
    const e = log.strength.find((y) => y.trackId === trackId);
    const a = log.aerobic;
    const text = e && t!.kind === 'strength' ? e.sets.map((s) => `${f.num(s.load)} × ${s.reps}`).join(', ') : a && `${p.types[a.planned.type]}, ${a.minutes} ${p.units.min}`;
    return <><p className="mb-1.5 font-semibold tabular-nums">{text}</p><DecisionLine d={(e ?? a)!.decision} track={t} /></>;
  }
  function ChangeLine({ c }: { c: PgChange }) {
    if (c.type === 'missed') return <p className="text-muted">{x.missed}</p>;
    if (c.type === 'edit') {
      // The goal after this change is the one that the next change replaced
      const later = input.changes.find((y) => y.type === 'edit' && y.trackId === c.trackId && y.at > c.at);
      const [was, now] = [goalOf(c.was), goalOf(later?.type === 'edit' ? later.was : t!)];
      return <p className="font-semibold">{was === now ? x.editedRest : x.edited(was, now)}</p>;
    }
    if (c.type === 'strengthResult') return <p className="font-semibold tabular-nums">{x.result}: {f.num(c.result.load)} × {c.result.reps}</p>;
    if (c.type === 'aerobicResult') return <p className="font-semibold tabular-nums">{x.result}: {c.effort.watts ? `${c.effort.watts} ${p.units.w}` : show.distance(c.effort.metres!)}, {clock(c.effort.seconds)}</p>;
    if (c.type === 'manual') return <p className="font-semibold tabular-nums">{x.manual}: {c.minutes ? `${c.minutes} ${p.units.min}` : `${c.sets} × ${c.reps}, ${f.num(c.load ?? 0)} ${p.units.kg}`}</p>;
    return null;
  }
}
