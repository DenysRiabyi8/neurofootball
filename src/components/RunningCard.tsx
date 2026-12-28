import { ChevronRight, Timer } from 'lucide-react';
import { Link } from 'wouter';
import { useT } from '@/hooks/useData';

export function RunningCard() {
  const t = useT().training;
  return (
    <Link href="/aerobic" className="flex items-center gap-4 rounded-[20px] border-[1.5px] border-line p-4">
      <Timer size={28} className="shrink-0 text-violet-ink" aria-hidden />
      <span className="flex-1 leading-snug"><span className="block font-semibold">{t.running}</span><span className="text-[14px] text-muted">{t.runningNote}</span></span>
      <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
    </Link>
  );
}
