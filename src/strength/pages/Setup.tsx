import { useState } from 'react';
import { useLocation } from 'wouter';
import type { Weekday } from '@/aerobic/core/types';
import { saveCalendar } from '@/aerobic/service';
import { BottomBar, Choice, Note, YesNo } from '@/aerobic/ui/parts';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section, Segmented, Toggle } from '@/design-system/ui';
import type { Equipment, Experience, StrengthProfile } from '../core/types';
import { saveStrengthProfile } from '../service';
import { Days, DecimalField, toNumber } from '../ui/parts';
import { useS, useStrength } from '../ui/useStrength';

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const HEALTH = ['disease', 'warning', 'doctor'] as const;

export function StrengthSetup() {
  const s = useS();
  const x = s.setup;
  const a = useA();
  const f = useFormat();
  const { profile, calendar, ready, cleared } = useStrength();
  const [, go] = useLocation();
  const [p, setP] = useState<StrengthProfile>(profile);
  const [body, setBody] = useState(ready ? String(profile.bodyMass) : '');
  const [team, setTeam] = useState({ teamDays: calendar.teamDays, matchWeekday: calendar.matchWeekday });
  const [ask, setAsk] = useState(!cleared);
  const [health, setHealth] = useState<Partial<Record<(typeof HEALTH)[number], boolean>>>({});
  const [error, setError] = useState('');
  const set = (patch: Partial<StrengthProfile>) => setP({ ...p, ...patch });
  const risky = ask && HEALTH.some((q) => health[q]);

  const save = async () => {
    const bodyMass = toNumber(body);
    if (ask && HEALTH.some((q) => health[q] === undefined)) return setError(a.setup.needHealth);
    if (!(bodyMass >= 30 && bodyMass <= 200)) return setError(x.needBody);
    if (p.days.length < p.perWeek) return setError(x.needEnough(p.perWeek));
    const { experience, equipment, days, perWeek, minutes, youth, step } = p;
    try {
      await saveCalendar(db, { ...team, ...(ask && { hold: risky }) });
      // Other equipment or experience means other exercises
      const reset = equipment !== profile.equipment || experience !== profile.experience;
      await saveStrengthProfile(db, { experience, equipment, days, perWeek, minutes, youth, step, bodyMass, ...(reset && { choice: {} }) });
      go('/strength');
    } catch {
      setError(s.common.error);
    }
  };

  return (
    <main className="screen pb-36!">
      <PageHead title={x.title} onBack={() => go('/strength')} />
      <Section title={a.setup.health} className="mt-5" action={!ask && <Button variant="quiet" className="px-2" onClick={() => setAsk(true)}>{a.screen.again}</Button>}>
        {ask && HEALTH.map((q) => <YesNo key={q} question={a.screen.questions[q]} value={health[q]} onChange={(v) => setHealth({ ...health, [q]: v })} />)}
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{a.setup.healthNote}</p>
        {risky && <div className="mt-3"><Note tone="bad" role="alert"><b className="block">{a.screen.results.doctor[0]}</b>{s.session.holdText}</Note></div>}
      </Section>
      <Section title={x.experience}>
        <div role="radiogroup" aria-label={x.experience} className="space-y-2">{(Object.keys(x.experiences) as Experience[]).map((e) => <Choice key={e} on={p.experience === e} onClick={() => set({ experience: e })} className="w-full px-4! py-3 text-left text-[16px]! leading-snug font-medium!">{x.experiences[e]}</Choice>)}</div>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{x.technique}</p>
      </Section>
      <Section title={x.equipment}>
        <div role="radiogroup" aria-label={x.equipment} className="space-y-2">{(Object.keys(s.equipment) as Equipment[]).map((e) => <Choice key={e} on={p.equipment === e} onClick={() => set({ equipment: e })} className="w-full px-4! text-left text-[16px]! font-medium!">{s.equipment[e]}</Choice>)}</div>
      </Section>
      <Section title={x.body}><DecimalField label={x.body} hideLabel value={body} max={5} onChange={setBody} /><p className="mt-2 text-[14px] text-muted">{x.bodyNote}</p><div className="mt-3"><Toggle label={x.youth} note={p.youth ? x.youthNote : undefined} checked={p.youth} onChange={(youth) => set({ youth })} /></div></Section>
      <Section title={x.days}><Days label={x.days} value={p.days} order={WEEK} names={a.setup.weekdays} full={a.setup.weekdaysFull} onChange={(days) => set({ days })} /></Section>
      <Section title={x.perWeek}><Segmented label={x.perWeek} value={p.perWeek} options={([1, 2, 3] as const).map((v) => ({ value: v, label: String(v) }))} onChange={(perWeek) => set({ perWeek })} /></Section>
      <Section title={x.minutes}><Segmented label={x.minutes} value={p.minutes} options={([30, 45, 60, 75] as const).map((v) => ({ value: v, label: `${v} ${s.common.min}` }))} onChange={(minutes) => set({ minutes })} /></Section>
      {p.equipment === 'gym' && <Section title={x.step}><Segmented label={x.step} value={p.step} options={([1, 2.5, 5] as const).map((v) => ({ value: v, label: `${f.num(v)} ${s.units.kg}` }))} onChange={(step) => set({ step })} /><p className="mt-2 text-[14px] text-muted">{x.stepNote}</p></Section>}
      <Section title={x.calendar}>
        <p className="mb-3 text-[14px] leading-relaxed text-muted">{x.calendarNote}</p>
        <p className="mb-2 font-semibold">{a.setup.teamDays}</p>
        <Days label={a.setup.teamDays} value={team.teamDays} order={WEEK} names={a.setup.weekdays} full={a.setup.weekdaysFull} onChange={(teamDays) => setTeam({ ...team, teamDays })} />
        <label className="mt-4 block"><span className="mb-2 block font-semibold">{a.setup.match}</span>
          <select className="min-h-13 w-full rounded-control bg-surface px-4 pr-11" value={team.matchWeekday ?? ''} onChange={(e) => setTeam({ ...team, matchWeekday: e.target.value === '' ? null : (Number(e.target.value) as Weekday) })}>
            <option value="">{a.setup.noMatch}</option>{WEEK.map((d) => <option key={d} value={d}>{a.setup.weekdaysFull[d]}</option>)}
          </select>
        </label>
      </Section>
      <BottomBar><div className="w-full">{error && <p role="alert" className="mb-2 text-center text-[15px] text-red-ink">{error}</p>}<Button className="w-full" onClick={() => void save()}>{s.common.save}</Button></div></BottomBar>
    </main>
  );
}
