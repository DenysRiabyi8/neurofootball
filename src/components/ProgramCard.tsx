import { Link } from 'wouter';
import { programSeconds } from '@/config/programs';
import { useT } from '@/hooks/useData';
import type { TrainingProgram } from '@/types';

export function ProgramCard({ p }: { p: TrainingProgram }) {
  const t = useT();
  return (
    <Link href={`/program/${p.id}`} className="block rounded-[20px] bg-surface p-4 transition-transform duration-300 ease-out-soft active:scale-[.98]">
      <b className="block text-[22px] leading-tight tracking-tight">{t.common.minutes(Math.max(1, Math.round(programSeconds(p) / 60)))}</b>
      <span className="mt-1 block text-[15px] font-medium break-words">{p.name}</span>
      <span className="mt-0.5 block text-[14px] leading-snug text-muted">{p.builtIn ? t.programs[p.id] : t.common.exercises(p.items.length)}</span>
    </Link>
  );
}
