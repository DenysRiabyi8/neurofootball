import { useState } from 'react';
import { useLocation } from 'wouter';
import { db } from '@/database/db';
import { Button, cx, PageHead, Section, Segmented } from '@/design-system/ui';
import type { AerobicProfile, Experience, Weekday } from '../core/types';
import { saveAerobicProfile } from '../service';
import { BottomBar, Choice, Note, NumberField, pulse, YesNo } from '../ui/parts';
import { useA, useAero } from '../ui/useAero';

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const HEALTH = ['disease', 'warning', 'doctor'] as const;

export function Setup() {
  const a = useA();
  const s = a.setup;
  const { profile, ready, estimatedHr } = useAero();
  const [, go] = useLocation();
  const [p, setP] = useState<AerobicProfile>(profile);
  const [hr, setHr] = useState(profile.hrMax?.toString() ?? '');
  // Someone who is cleared already does not answer again after every small change
  const [ask, setAsk] = useState(!ready || profile.hold);
  const [health, setHealth] = useState<Partial<Record<(typeof HEALTH)[number], boolean>>>({});
  const [error, setError] = useState('');
  const set = (patch: Partial<AerobicProfile>) => setP({ ...p, ...patch });
  const toggle = (list: Weekday[], d: Weekday) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]);

  const save = async () => {
    if (!p.days.length) return setError(s.needDays);
    if (ask && HEALTH.some((q) => health[q] === undefined)) return setError(s.needHealth);
    const { experience, days, teamDays, matchWeekday, minutes, shuttle } = p;
    await saveAerobicProfile(db, { experience, days, teamDays, matchWeekday, minutes, shuttle, hrMax: pulse(hr), ...(ask && { hold: HEALTH.some((q) => health[q]) }) });
    go('/aerobic');
  };

  const Days = ({ label, value, onChange }: { label: string; value: Weekday[]; onChange: (v: Weekday[]) => void }) => (
    <div role="group" aria-label={label} className="grid grid-cols-7 gap-1.5">
      {WEEK.map((d) => (
        <button key={d} type="button" aria-pressed={value.includes(d)} aria-label={s.weekdaysFull[d]} onClick={() => onChange(toggle(value, d))} className={cx('min-h-13 rounded-xl text-[15px] font-semibold transition-colors', value.includes(d) ? 'bg-violet text-white' : 'bg-surface')}>{s.weekdays[d]}</button>
      ))}
    </div>
  );

  return (
    <main className="screen pb-36!">
      <PageHead title={s.title} onBack={() => go('/aerobic')} />
      <Section title={s.health} className="mt-5" action={!ask && <Button variant="quiet" className="px-2" onClick={() => setAsk(true)}>{a.screen.again}</Button>}>
        {ask && <>{HEALTH.map((q) => <YesNo key={q} question={a.screen.questions[q]} value={health[q]} onChange={(v) => setHealth({ ...health, [q]: v })} />)}</>}
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{s.healthNote}</p>
        {ask && HEALTH.some((q) => health[q]) && <div className="mt-3"><Note tone="bad" role="alert"><b className="block">{a.screen.results.doctor[0]}</b>{a.screen.results.doctor[1]}</Note></div>}
      </Section>
      <Section title={s.experience}>
        <div role="radiogroup" aria-label={s.experience} className="space-y-2">
          {(Object.keys(s.experiences) as Experience[]).map((x) => <Choice key={x} on={p.experience === x} onClick={() => set({ experience: x })} className="w-full px-4! py-3 text-left text-[16px]! leading-snug font-medium!">{s.experiences[x]}</Choice>)}
        </div>
      </Section>
      <Section title={s.days}><Days label={s.days} value={p.days} onChange={(days) => set({ days })} /><p className="mt-2 text-[14px] leading-relaxed text-muted">{s.daysNote}</p></Section>
      <Section title={s.teamDays}><Days label={s.teamDays} value={p.teamDays} onChange={(teamDays) => set({ teamDays })} /></Section>
      <Section title={s.match}>
        <select aria-label={s.match} className="min-h-13 w-full rounded-control bg-surface px-4 pr-11" value={p.matchWeekday ?? ''} onChange={(e) => set({ matchWeekday: e.target.value === '' ? null : (Number(e.target.value) as Weekday) })}>
          <option value="">{s.noMatch}</option>{WEEK.map((d) => <option key={d} value={d}>{s.weekdaysFull[d]}</option>)}
        </select>
        <p className="mt-2 text-[14px] text-muted">{s.matchNote}</p>
      </Section>
      <Section title={s.minutes}><Segmented label={s.minutes} value={p.minutes} options={([30, 45, 60, 75] as const).map((v) => ({ value: v, label: `${v} ${a.units.min}` }))} onChange={(minutes) => set({ minutes })} /><p className="mt-2 text-[14px] text-muted">{s.minutesNote}</p></Section>
      <Section title={s.course}><Segmented label={s.course} value={p.shuttle} options={([0, 20, 40] as const).map((v) => ({ value: v, label: s.courses[v] }))} onChange={(shuttle) => set({ shuttle })} /><p className="mt-2 text-[14px] leading-relaxed text-muted">{s.courseNote}</p></Section>
      <Section title="HRmax"><NumberField label={s.hr} value={hr} max={3} onChange={setHr} /><p className="mt-2 text-[14px] leading-relaxed text-muted">{s.hrNote(estimatedHr)}</p></Section>
      <BottomBar>
        <div className="w-full">{error && <p role="alert" className="mb-2 text-center text-[15px] text-red-ink">{error}</p>}<Button className="w-full" onClick={() => void save()}>{s.save}</Button></div>
      </BottomBar>
    </main>
  );
}
