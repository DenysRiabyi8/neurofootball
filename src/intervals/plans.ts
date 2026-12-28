import { db } from '@/database/db';
import { uid } from '@/utils/date';
import { clock, type IntervalPlan, type Part, type PartKind, steps, timed } from './core';
import { useI } from './text';

export const part = (kind: PartKind, sec = 60): Part => ({ id: uid(), kind, sec, label: '' });
export const newPlan = (): IntervalPlan => ({ id: uid(), name: '', mode: 'same', work: 30, rest: 30, reps: 8, parts: [part('work'), part('rest')], sets: 1, setRest: 120, ready: 10, createdAt: Date.now() });

const sample = (id: string, patch: Partial<IntervalPlan>): IntervalPlan => ({ ...newPlan(), id, createdAt: 0, ...patch });
/** Common schemes to start from. They are never changed: editing one makes a copy. */
export const SAMPLES: IntervalPlan[] = [
  sample('sample-30-15', { work: 30, rest: 15, reps: 10 }),
  sample('sample-tabata', { work: 20, rest: 10, reps: 8 }),
  sample('sample-4x4', { work: 240, rest: 180, reps: 4 }),
  sample('sample-pyramid', { mode: 'mixed', parts: [60, 120, 180, 120, 60].flatMap((sec, i, all) => (i < all.length - 1 ? [part('work', sec), part('rest', 60)] : [part('work', sec)])) }),
];
export const isSample = (id: string) => SAMPLES.some((s) => s.id === id);

export const findPlan = async (id: string) => SAMPLES.find((s) => s.id === id) ?? (await db.ivPlans.get(id)) ?? null;

const short = (sec: number) => (sec < 60 ? String(sec) : clock(sec));
export function usePlanLabel() {
  const t = useI();
  const name = (p: IntervalPlan) => p.name.trim() || t.names[p.id] || (p.mode === 'same' ? (p.rest > 0 ? `${short(p.work)} / ${short(p.rest)}` : short(p.work)) : t.mixed);
  const total = (p: IntervalPlan) => {
    const list = steps(p);
    return `${clock(timed(list))}${list.some((s) => s.kind === 'open') ? ` ${t.plusOpen}` : ''}`;
  };
  const note = (p: IntervalPlan) => [p.mode === 'same' ? t.times(p.reps) : t.parts(p.parts.length), p.sets > 1 && t.setsCount(p.sets), total(p)].filter(Boolean).join(', ');
  return { name, note, total };
}
