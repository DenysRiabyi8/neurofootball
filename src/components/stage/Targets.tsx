import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Run } from '@/engine/run';
import type { TouchTarget } from '@/engine/views';
import { useT } from '@/hooks/useData';
import { cx } from '@/design-system/ui';

export function Targets({ run, targets }: { run: Run; targets: TouchTarget[] }) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const min = Math.min(run.stage.w, run.stage.h);
  const moving = targets.some((x) => x.sway);
  const list = useRef(targets);
  list.current = targets;

  useEffect(() => {
    if (!moving) return;
    let raf = 0;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const els = root.current?.children;
      list.current.forEach((x, i) => {
        const el = els?.[i] as HTMLElement | undefined;
        if (!el || !x.sway) return;
        const a = (now / x.sway.period) * Math.PI * 2 + x.sway.phase;
        el.style.transform = `translate(${Math.cos(a) * x.sway.ax * run.stage.w}px, ${Math.sin(a * 1.3) * x.sway.ay * run.stage.h}px)`;
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [moving, run]);

  return (
    <div ref={root} className="relative size-full touch-none">
      {targets.map((x) => (
        <button
          key={x.id} type="button" data-state={x.state} aria-label={`${t.stage.counter(x.id + 1, targets.length)}`}
          onPointerDown={(e) => run.send({ t: 'target', id: x.id }, e.timeStamp)}
          // Keyboard users get a click without a pointer
          onClick={(e) => e.detail === 0 && run.send({ t: 'target', id: x.id }, e.timeStamp)}
          className={cx('absolute grid touch-none place-items-center rounded-full',
            x.state === 'idle' && 'bg-track', x.state === 'on' && 'bg-blue', x.state === 'decoy' && 'bg-[#ff8a3d]', x.state === 'ok' && 'bg-mint', x.state === 'bad' && 'bg-red')}
          style={{ width: x.size * min, height: x.size * min, left: x.x * run.stage.w - (x.size * min) / 2, top: x.y * run.stage.h - (x.size * min) / 2 }}
        >
          {x.state === 'on' && <span className="size-[28%] rounded-full bg-white" />}
          {x.state === 'decoy' && <X className="size-1/2 text-[#151622]" strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
}
