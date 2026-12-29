import { Activity, ChevronDown, Dumbbell, Flag, Goal, Moon, Route, Trash2, Users } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { shiftDay } from '@/aerobic/core/days';
import { Why, WhyList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Confirm, cx, IconButton, PageHead, Remove, Section, Segmented } from '@/design-system/ui';
import { distanceOf } from '../core/aerobic';
import { dayInfo, storyOf, type WeekSum, weekSums } from '../core/explain';
import { weekOf } from '../core/schedule';
import type { Track } from '../core/types';
import { isDay } from '../core/validate';
import { deleteTrack, deleteWholePlan } from '../service';
import { Hold } from '../ui/parts';
import { useShow } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';
import { useWhy } from '../ui/useWhy';

/** The whole cycle on one screen: how the load grows, then the weeks, then the days of one week. */
export function PlanPage() {
  const p = useP();
  const x = p.plan;
  const f = useFormat();
  const { input, plan, today, hold } = useProgression();
  const [, go] = useLocation();
  const asked = new URLSearchParams(useSearch()).get('day');
  // Until a week is tapped the open one follows the plan, which may have just got a new start
  const [tapped, setOpen] = useState<number | null>(null);
  const open = tapped ?? weekOf(input.settings.start, asked && isDay(asked) ? asked : today);
  const weeks = useMemo(() => weekSums(input, plan), [input, plan]);
  const [both, lift] = [new Set(input.tracks.map((t) => t.kind)).size > 1, input.tracks[0]?.kind === 'strength'];
  const [kind, setKind] = useState<'minutes' | 'kilos'>(input.tracks.some((t) => t.kind === 'aerobic') ? 'minutes' : 'kilos');
  const one = input.tracks.filter((t) => t.kind === 'strength').length === 1;
  const facts = (w: WeekSum) => [w.lifts > 0 && (one ? x.upTo(f.num(w.top)) : x.lifts(w.lifts)), w.minutes > 0 && x.cardio(f.num(w.minutes))].filter((y) => y !== false);
  return (
    <main className="screen">
      <PageHead title={x.title(p.weeks(input.settings.weeks))} onBack={() => go('/progression')} />
      {hold ? <Hold /> : (
        <>
          {both && <div className="mt-4"><Segmented label={x.show} value={kind} onChange={setKind} options={[{ value: 'minutes', label: p.kinds.aerobic }, { value: 'kilos', label: p.kinds.strength }]} /></div>}
          <Bars weeks={weeks} kind={both ? kind : lift ? 'kilos' : 'minutes'} open={open} />
          <p className="mt-4 text-[15px] leading-relaxed text-muted">{x.note}</p>
          <Reasons checks={weeks.filter((w) => w.check && !w.past).map((w) => w.week + 1)} />
          <ol className="mt-7 border-t border-line">
            {weeks.map((w) => (
              <li key={w.week} className="border-b border-line">
                <button type="button" aria-expanded={open === w.week} onClick={() => setOpen(open === w.week ? -1 : w.week)} className={cx('flex min-h-17 w-full items-center gap-3 py-2.5 text-left leading-snug', w.past && 'text-muted')}>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-[17px] font-semibold">{w.week === plan.week ? x.thisWeek : x.week(w.week + 1)}{w.check && <Flag size={16} className="text-violet-ink" aria-label={x.check} />}</span><span className="block text-[14px] text-muted">{f.short(w.start)} – {f.short(shiftDay(w.start, 6))}</span></span>
                  <span className="text-right text-[15px] tabular-nums">{facts(w).map((y) => <span key={y} className="block">{y}</span>)}</span>
                  <ChevronDown size={20} aria-hidden className={cx('shrink-0 text-muted transition-transform duration-300', open === w.week && 'rotate-180')} />
                </button>
                {open === w.week && <Week start={w.start} notes={plan.weekNotes[w.week]?.map((n) => p.notes[n]).join(' ')} />}
              </li>
            ))}
          </ol>
        </>
      )}
      <Manage />
    </main>
  );
}

/** A plan that is no longer needed goes away as a whole or one exercise at a time. */
function Manage() {
  const p = useP();
  const x = p.plan;
  const name = useNames();
  const { tracks } = useProgression().input;
  const [, go] = useLocation();
  const [gone, setGone] = useState<Track | null>(null);
  if (!tracks.length) return null;
  return (
    <Section title={x.manage}>
      {tracks.length > 1 && (
        <ul className="mb-3">
          {tracks.map((t) => (
            <li key={t.id} className="flex min-h-14 items-center gap-3 border-b border-line leading-snug">
              <span className="min-w-0 flex-1 font-medium">{name(t)}</span>
              <IconButton label={`${p.track.remove}: ${name(t)}`} onClick={() => setGone(t)} className="-mr-3 text-muted"><Trash2 size={20} /></IconButton>
            </li>
          ))}
        </ul>
      )}
      <div className="grid"><Remove label={x.remove} title={x.removeTitle} text={x.removeText} onConfirm={() => void deleteWholePlan(db).then(() => go('/progression', { replace: true }))} /></div>
      <Confirm open={!!gone} onClose={() => setGone(null)} title={gone ? p.track.removeTitle(name(gone)) : ''} text={p.track.removeText} confirm={p.track.remove} danger onConfirm={() => { void deleteTrack(db, gone!.id); setGone(null); }} />
    </Section>
  );
}

function Reasons({ checks }: { checks: number[] }) {
  const p = useP();
  const x = p.story;
  const f = useFormat();
  const show = useShow();
  const name = useNames();
  const { input, plan } = useProgression();
  const items = input.tracks.flatMap((t) => {
    const s = storyOf(input, plan, t);
    if (!s) return [];
    const grows = s.kind === 'strength' ? s.to.volume !== s.from.volume || s.to.load > s.from.load : s.to > s.from * 1.05;
    const text = s.maintain ? [x.maintain]
      : s.kind === 'strength' && t.kind === 'strength' ? [grows && s.to.load >= s.from.load ? x.lift(show.lift(t, s.from), show.lift(t, s.to)) : x.liftSame, s.to.sets > s.from.sets && x.sets, s.shared.length > 0 && x.shared(s.shared.map((id) => name(input.tracks.find((y) => y.id === id)).toLowerCase()).join(', ')), s.mixed && x.mixed, grows && input.settings.weeks >= 24 && x.slower]
        : s.kind === 'aerobic' && t.kind === 'aerobic' ? [distanceOf(t) && x.distance[distanceOf(t)!], grows ? x.run(f.num(s.from), f.num(s.to)) : x.runSame, s.easy > 0 && !distanceOf(t) && x.easy(s.easy, s.all), s.paced && x.paced, s.taper && x.taper] : [];
    const far = s.kind === 'aerobic' && s.far;
    return [
      { id: t.id, title: name(t), text: text.filter(Boolean).join(' '), icon: t.kind === 'strength' ? Dumbbell : Activity },
      ...(far ? [{ id: `${t.id}-far`, title: x.farTitle, text: [x.far(f.num(far.week), f.num(far.longest)), !far.enough && x.farLess(far.study.week, far.study.longest)].filter(Boolean).join(' '), icon: Route }] : []),
    ];
  });
  if (!items.length) return null;
  return (
    <Section title={x.title}>
      <WhyList>
        {items.map((i) => <Why key={i.id} icon={i.icon} title={i.title}>{i.text}</Why>)}
        {!!checks.length && <Why icon={Flag} title={x.checks}>{x.checksText(checks.join(', '))}</Why>}
      </WhyList>
    </Section>
  );
}

function Bars({ weeks, kind, open }: { weeks: WeekSum[]; kind: 'minutes' | 'kilos'; open: number }) {
  const x = useP().plan;
  const f = useFormat();
  const top = Math.max(1, ...weeks.map((w) => w[kind]));
  const first = weeks.find((w) => !w.past && w[kind])?.[kind] ?? 0;
  const text = kind === 'minutes' ? x.barsMinutes : x.barsKilos;
  return (
    <figure className="mt-5" role="img" aria-label={`${text}: ${f.num(first)} – ${f.num(top)}`}>
      <div className={cx('flex h-28 items-end', weeks.length > 24 ? 'gap-px' : 'gap-1')}>
        {weeks.map((w) => (
          <span key={w.week} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            {w.check && weeks.length <= 24 && <Flag size={14} className="shrink-0 text-violet-ink" />}
            <span className={cx('w-full max-w-10 rounded-t-[4px]', w.week === open ? 'bg-violet' : 'bg-violet/30')} style={{ height: `${Math.max(3, (w[kind] / top) * 82)}%` }} />
          </span>
        ))}
      </div>
      <figcaption className="mt-2 flex flex-wrap justify-between gap-x-4 text-[14px] text-muted"><span>{text}</span>{weeks.some((w) => w.check) && <span className="flex items-center gap-1.5"><Flag size={14} className="text-violet-ink" />{x.check}</span>}</figcaption>
    </figure>
  );
}

function Week({ start, notes }: { start: string; notes: string | undefined }) {
  const p = useP();
  const x = p.plan;
  const f = useFormat();
  const why = useWhy();
  const { input, plan, today } = useProgression();
  return (
    <div className="pb-4">
      <ul>
        {Array.from({ length: 7 }, (_, i) => shiftDay(start, i)).map((day) => {
          const d = dayInfo(input, plan, day);
          const rows: ReactNode[] = [
            ...d.logs.flatMap((l) => {
              const id = l.aerobic?.trackId ?? l.strength[0]?.trackId;
              return id && input.tracks.some((t) => t.id === id) ? [<Row key={l.id} href={`/progression/track/${id}`} icon={l.kind === 'strength' ? <Dumbbell size={20} /> : <Activity size={20} />} title={l.aerobic ? p.types[l.aerobic.planned.type] : p.kinds.strength} note={x.done} good />] : [];
            }),
            ...d.planned.map((s) => <Row key={s.key} href={`/progression/session/${s.key}`} icon={s.aerobic ? <Activity size={20} /> : <Dumbbell size={20} />} title={why.title(s)} note={why.brief(s)} />),
            d.match && <Row key="match" icon={<Goal size={20} />} title={x.match} />,
            d.team && <Row key="team" icon={<Users size={20} />} title={x.team} />,
            d.other && <Row key="other" icon={<Dumbbell size={20} />} title={x.other} />,
          ].filter(Boolean);
          return (
            <li key={day} aria-current={day === today ? 'date' : undefined} className="flex gap-3">
              <span className={cx('w-8 shrink-0 pt-3 text-[15px]', day === today ? 'font-bold text-violet-ink' : 'text-muted')}><span aria-hidden>{f.weekday(day)}</span><span className="sr-only">{f.day(day)}</span></span>
              <div className="min-w-0 flex-1">{rows.length ? rows : <Row icon={<Moon size={20} />} title={d.missed ? p.track.missed : x.rest} quiet />}</div>
            </li>
          );
        })}
      </ul>
      {notes && <p className="mt-2 text-[14px] leading-relaxed text-muted">{notes}</p>}
    </div>
  );
}
function Row({ href, icon, title, note, quiet, good }: { href?: string; icon: ReactNode; title: string; note?: string; quiet?: boolean; good?: boolean }) {
  const inner = (
    <>
      <span className={cx('shrink-0', quiet ? 'text-muted' : 'text-violet-ink')} aria-hidden>{icon}</span>
      <span className={cx('min-w-0 flex-1', quiet ? 'text-muted' : 'font-medium')}>{title}</span>
      {note && <span className={cx('max-w-[52%] text-right text-[15px] tabular-nums', good ? 'text-mint-ink' : 'text-muted')}>{note}</span>}
    </>
  );
  const box = 'flex min-h-12 items-center gap-3 py-1.5 leading-snug';
  return href ? <Link href={href} className={box}>{inner}</Link> : <p className={box}>{inner}</p>;
}
