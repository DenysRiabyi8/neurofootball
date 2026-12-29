import { useState } from 'react';
import { useLocation } from 'wouter';
import type { Weekday } from '@/aerobic/core/types';
import { Note, RowLink } from '@/aerobic/ui/parts';
import { useA } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section, Segmented, Toggle } from '@/design-system/ui';
import { Days, DecimalField } from '@/strength/ui/parts';
import { BookOpen, CalendarDays } from 'lucide-react';
import { CYCLES, type PgSettings } from '../core/types';
import { checkHeart, parseNumber, within } from '../core/validate';
import { saveSettings, startCycle } from '../service';
import { useP, useProgression } from '../ui/useProgression';
import { HeartFields, SessionTime } from './Forms';

export function SettingsPage() {
  const p = useP();
  const x = p.settings;
  const a = useA();
  const { input } = useProgression();
  const [, go] = useLocation();
  const [s, setS] = useState<PgSettings>(input.settings);
  const text = (n: number | null) => (n ? String(n) : '');
  const [body, setBody] = useState(text(s.bodyMass));
  const [heart, setHeart] = useState({ hrRest: text(s.hrRest), hrThreshold: text(s.hrThreshold), hrMax: text(s.hrMax) });
  const [error, setError] = useState('');
  const most = Math.max(1, ...input.tracks.map((t) => t.perWeek));
  const save = async (fresh = false) => {
    const num = (v: string) => (v.trim() ? parseNumber(v) ?? NaN : null);
    const hr = { hrRest: num(heart.hrRest), hrThreshold: num(heart.hrThreshold), hrMax: num(heart.hrMax) };
    const mass = num(body);
    const problem = checkHeart(hr) ?? (mass !== null && !within('bodyMass', mass) ? 'range' as const : s.days.length < most ? 'days' as const : null);
    if (problem) return setError(p.problems[problem]);
    try {
      await (fresh ? startCycle : saveSettings)(db, { ...s, ...hr, bodyMass: mass });
      go('/progression');
    } catch {
      setError(p.log.error);
    }
  };
  return (
    <main className="screen">
      <PageHead title={x.title} onBack={() => go('/progression')} />
      <Section title={x.cycle} className="mt-5"><Segmented label={x.cycle} value={s.weeks} onChange={(weeks) => setS({ ...s, weeks })} options={CYCLES.map((n) => ({ value: n, label: String(n) }))} /><p className="mt-2 text-[14px] text-muted">{p.weeks(s.weeks)}</p></Section>
      <Section title={x.priority}><Segmented label={x.priority} value={s.priority} onChange={(priority) => setS({ ...s, priority })} options={(['strength', 'both', 'aerobic'] as const).map((v) => ({ value: v, label: x.priorities[v] }))} /></Section>
      <Section title={p.form.days}><Days label={p.form.days} value={s.days} names={a.setup.weekdays} full={a.setup.weekdaysFull} order={[1, 2, 3, 4, 5, 6, 0] as Weekday[]} onChange={(days) => setS({ ...s, days })} /></Section>
      <SessionTime value={s.sessionMinutes ?? null} onChange={(sessionMinutes) => setS({ ...s, sessionMinutes })} />
      <div className="mt-5"><Toggle checked={s.double} onChange={(double) => setS({ ...s, double })} label={x.double} note={x.doubleNote} /><Toggle checked={s.youth} onChange={(youth) => setS({ ...s, youth })} label={x.youth} note={p.form.youth} /></div>
      <Section title={x.heart}><HeartFields value={heart} onChange={setHeart} /><div className="mt-4"><DecimalField label={p.form.bodyMass} value={body} onChange={setBody} /></div></Section>
      <div className="mt-6 border-t border-line"><RowLink href="/aerobic/setup" icon={<CalendarDays size={24} />} title={x.calendar} note={x.calendarNote} /></div>
      <div><RowLink href="/progression/science" icon={<BookOpen size={24} />} title={p.dashboard.science} /></div>
      {error && <div className="mt-5"><Note tone="bad" role="alert">{error}</Note></div>}
      <Button className="mt-6 w-full" onClick={() => void save()}>{x.save}</Button>
      <Button variant="quiet" className="mt-2 w-full" onClick={() => void save(true)}>{p.dashboard.restart}</Button>
    </main>
  );
}
