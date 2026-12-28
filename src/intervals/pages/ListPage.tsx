import { useLiveQuery } from 'dexie-react-hooks';
import { Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, Confirm, IconButton, PageHead, Section } from '@/design-system/ui';
import { clock, type IntervalLog, type IntervalPlan } from '../core';
import { SAMPLES, usePlanLabel } from '../plans';
import { Strip } from '../Strip';
import { useI } from '../text';
import { arm } from './TimerPage';

const load = async () => {
  const [plans, logs] = await Promise.all([db.ivPlans.orderBy('createdAt').reverse().toArray(), db.ivLogs.orderBy('at').reverse().toArray()]);
  return { plans, logs };
};

export function ListPage() {
  const t = useI();
  const f = useFormat();
  const [, go] = useLocation();
  const data = useLiveQuery(load, []);
  const [all, setAll] = useState(false);
  const [removing, setRemoving] = useState<IntervalLog | null>(null);
  if (!data) return null;
  const { plans, logs } = data;

  return (
    <main className="screen">
      <PageHead title={t.title} onBack={() => go('/training')} />
      <Button className="mt-5 w-full" onClick={() => go('/intervals/new')}><Plus size={22} />{t.create}</Button>
      {plans.length ? <ul className="mt-5 space-y-3">{plans.map((p) => <Row key={p.id} plan={p} />)}</ul> : <p className="mt-4 text-muted">{t.empty}</p>}
      <Section title={t.samples}><ul className="space-y-3">{SAMPLES.map((p) => <Row key={p.id} plan={p} />)}</ul></Section>
      {logs.length > 0 && (
        <Section title={t.history}>
          <ul>
            {(all ? logs : logs.slice(0, 5)).map((l) => (
              <li key={l.id} className="flex min-h-16 items-center gap-3 border-b border-line py-1 last:border-0">
                <span className="min-w-0 flex-1 leading-snug"><span className="block truncate font-medium">{l.name}</span><span className="text-[14px] text-muted">{f.short(l.day)}, {t.done(l.done, l.total)}</span></span>
                <span className="font-semibold tabular-nums">{clock(l.seconds)}</span>
                <IconButton label={`${t.remove}: ${l.name}`} onClick={() => setRemoving(l)} className="-mr-3 text-muted"><Trash2 size={20} /></IconButton>
              </li>
            ))}
          </ul>
          {!all && logs.length > 5 && <Button variant="quiet" className="mt-2 w-full" onClick={() => setAll(true)}>{t.showAll}</Button>}
        </Section>
      )}
      <Confirm open={!!removing} title={t.removeLog} text={t.removeLogText} confirm={t.remove} danger onClose={() => setRemoving(null)} onConfirm={() => { if (removing) void db.ivLogs.delete(removing.id); setRemoving(null); }} />
    </main>
  );
}

/** The card opens the builder, the round button starts at once. */
function Row({ plan }: { plan: IntervalPlan }) {
  const t = useI();
  const [, go] = useLocation();
  const label = usePlanLabel();
  const name = label.name(plan);
  return (
    <li className="flex items-center gap-3 rounded-[20px] bg-surface p-3 pl-4">
      <Link href={`/intervals/edit/${plan.id}`} aria-label={`${t.edit}: ${name}`} className="min-w-0 flex-1 rounded-xl">
        <span className="block truncate text-[19px] font-semibold tracking-tight">{name}</span>
        <span className="mb-2 block text-[14px] leading-snug text-muted tabular-nums">{label.note(plan)}</span>
        <Strip plan={plan} small />
      </Link>
      <button type="button" aria-label={`${t.start}: ${name}`} onClick={() => { arm(); go(`/intervals-run/${plan.id}`); }} className="grid size-14 shrink-0 place-items-center rounded-full bg-violet text-white transition-transform duration-300 active:scale-95"><Play size={24} fill="currentColor" aria-hidden /></button>
    </li>
  );
}
