import { ChevronRight, Dumbbell, GitFork, Orbit, Repeat, Timer, TrendingUp } from 'lucide-react';
import { Link } from 'wouter';
import { useT } from '@/hooks/useData';

/** Reactive football, the simulator, running, strength, load progression and own intervals next to the cognitive exercises. */
export function SectionCards() {
  const t = useT().training;
  return (
    <div className="space-y-3">
      {([['/reactive', GitFork, t.reactive, t.reactiveNote], ['/solo', Orbit, t.solo, t.soloNote], ['/aerobic', Timer, t.running, t.runningNote], ['/strength', Dumbbell, t.strength, t.strengthNote], ['/progression', TrendingUp, t.progression, t.progressionNote], ['/intervals', Repeat, t.intervals, t.intervalsNote]] as const).map(([href, Icon, title, note]) => (
        <Link key={href} href={href} className="flex items-center gap-4 rounded-[20px] border-[1.5px] border-line p-4">
          <Icon size={28} className="shrink-0 text-violet-ink" aria-hidden />
          <span className="flex-1 leading-snug"><span className="block font-semibold">{title}</span><span className="text-[14px] text-muted">{note}</span></span>
          <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
        </Link>
      ))}
    </div>
  );
}
