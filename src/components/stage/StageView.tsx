import { Check, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Run } from '@/engine/run';
import type { View } from '@/engine/views';
import { Button, cx } from '@/design-system/ui';
import { useActionLabel, useT } from '@/hooks/useData';
import { Swatch, Visual } from '../Visual';
import { Keypad, Recall, Review } from './Answers';
import { FieldCanvas } from './FieldCanvas';
import { BigSignal, Rules } from './Signals';
import { Targets } from './Targets';

/** Re-renders a few times per second while a timer is on screen. */
function useTick(ms = 200) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

function Rest({ run, view }: { run: Run; view: Extract<View, { kind: 'rest' }> }) {
  useTick();
  const t = useT();
  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 px-6 text-center">
      <h2 className="text-[28px]">{t.stage.rest}</h2>
      <p className="text-[96px] leading-none font-bold tracking-tight tabular-nums">{Math.max(0, Math.ceil((view.untilMs - run.now()) / 1000))}</p>
      <p className="mb-4 text-white/75">{t.stage.nextRound(view.round + 1, view.rounds)}</p>
      <Button onClick={() => run.send({ t: 'confirm' })}>{t.stage.skipRest}</Button>
    </div>
  );
}

function WorkTimer({ run, ms }: { run: Run; ms: number }) {
  useTick();
  const [until] = useState(() => run.now() + ms);
  return <p className="leading-none font-bold tracking-tighter tabular-nums" style={{ fontSize: 'min(48vw, 44dvh)' }}>{Math.max(0, Math.ceil((until - run.now()) / 1000))}</p>;
}

/** Everything the player sees during an exercise. */
export function StageView({ run, view, dark }: { run: Run; view: View; dark: boolean }) {
  const t = useT();
  const label = useActionLabel();
  const { w, h } = run.stage;
  const min = Math.min(w, h);
  const portrait = h >= w;

  switch (view.kind) {
    case 'countdown':
      return <div className="grid size-full place-items-center leading-none font-extrabold tracking-tighter tabular-nums" style={{ fontSize: 'min(80vw, 66dvh)' }}>{view.n}</div>;
    case 'rest':
      return <Rest run={run} view={view} />;
    case 'blank':
      return (
        <div className="flex size-full flex-col items-center justify-center gap-6 px-6 text-center">
          {view.remainMs ? <WorkTimer key={view.remainMs} run={run} ms={view.remainMs} /> : view.note !== 'approach' && <span className="size-4 rounded-full bg-white/35" aria-hidden />}
          <p className={cx('leading-tight font-semibold', view.note === 'approach' ? 'text-[clamp(36px,11vw,72px)] font-extrabold' : 'text-[clamp(20px,5.4vw,30px)] text-white/70')}>
            {view.note === 'ball' ? t.stage.work : view.note === 'approach' ? t.stage.approach : t.stage.ready}
          </p>
        </div>
      );
    case 'signal':
      return <div className="grid size-full place-items-center" data-testid="signal"><BigSignal v={view.visual} hint={view.hint} /></div>;
    case 'scatter':
      return (
        <div className="relative size-full" data-testid="signal">
          {view.items.map((p, i) => (
            <span key={i} className="absolute leading-none font-extrabold tabular-nums" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, translate: '-50% -50%', fontSize: p.size * 1.2 * Math.min(min, (portrait ? h : w) / view.items.length / 0.55) }}>
              {p.visual.t === 'digits' && p.visual.v}
            </span>
          ))}
        </div>
      );
    case 'rules':
      return <Rules blocks={view.blocks} waitForUser={view.waitForUser} onReady={() => run.send({ t: 'confirm' })} />;
    case 'memorise': {
      const n = view.tokens.length;
      // Three per row in portrait, one row in landscape
      const cols = portrait ? (n <= 2 ? 1 : n === 4 ? 2 : n <= 3 ? 1 : 2) : n;
      const size = Math.min((w * 0.86) / cols, (h * 0.72) / Math.ceil(n / cols)) * 0.82;
      return (
        <div className="flex size-full flex-col items-center justify-center gap-5">
          <h2 className="text-[24px]">{t.stage.memorise}</h2>
          <div className="grid items-center justify-items-center" style={{ gridTemplateColumns: `repeat(${cols}, auto)`, gap: size * 0.2 }}>
            {view.tokens.map((k, i) =>
              k.t === 'digits'
                ? <span key={i} className="grid place-items-center leading-none font-extrabold tabular-nums" style={{ width: size, height: size, fontSize: size * 0.98 }}>{k.v}</span>
                : <Swatch key={i} shape={k.shape} color={k.color} size={size} />)}
          </div>
        </div>
      );
    }
    case 'recall':
      return <Recall key={view.ask ?? 'all'} view={view} onSubmit={(tokens) => run.send({ t: 'tokens', tokens })} />;
    case 'keypad':
      return <Keypad key={view.startedAt} view={view} onSubmit={(value) => run.send({ t: 'number', value })} />;
    case 'review':
      return <Review items={view.items} onSubmit={(missed) => run.send({ t: 'review', missed })} />;
    case 'feedback':
      return (
        <div className="flex size-full flex-col items-center justify-center gap-5 px-6 text-center" role="status">
          <span className={cx('grid size-24 place-items-center rounded-full', view.ok ? 'bg-mint/20 text-mint-ink' : 'bg-red/15 text-red-ink')}>
            {view.ok ? <Check size={52} strokeWidth={2.6} /> : <X size={52} strokeWidth={2.6} />}
          </span>
          <h2 className="text-[30px]">{view.ok ? t.stage.right : t.stage.wrong}</h2>
          {!view.ok && view.correct && (
            <div>
              <p className="mb-3 text-muted">{t.stage.correctAnswer}</p>
              <Visual v={view.correct} size={52} />
            </div>
          )}
        </div>
      );
    case 'targets':
      return <Targets run={run} targets={view.targets} />;
    case 'go': {
      const s = view.visual;
      return (
        <div className="grid size-full place-items-center">
          {s?.t === 'shape' ? <Swatch shape={s.shape} color={s.color} size={min * 0.68} />
            : view.flash ? (
              <span className={cx('grid size-32 place-items-center rounded-full', view.flash === 'ok' ? 'bg-mint/20 text-mint-ink' : 'bg-red/15 text-red-ink')}>
                {view.flash === 'ok' ? <Check size={64} strokeWidth={2.6} /> : <X size={64} strokeWidth={2.6} />}
              </span>
            ) : <span className="size-4 rounded-full bg-muted" aria-hidden />}
        </div>
      );
    }
    case 'choice': {
      const ball = !view.options.length;
      if (ball) {
        return (
          <div className="flex size-full flex-col items-center justify-center gap-4">
            {view.priority && <h2 className="absolute top-14 inset-x-4 text-center text-[clamp(28px,8vw,48px)] leading-none font-extrabold">{t.rules[view.priority]}</h2>}
            {view.signal && <BigSignal v={view.signal} />}
          </div>
        );
      }
      const s = view.signal;
      return (
        <div className="grid size-full grid-rows-[minmax(0,1fr)_auto] gap-4 px-4 pb-4 wide-low:grid-cols-2 wide-low:grid-rows-1">
          <div className="flex min-h-0 flex-col items-center justify-center gap-4">
            <p className="min-h-8 text-center text-[24px] leading-tight font-bold">{view.priority ? t.rules[view.priority] : view.need === 2 ? t.stage.chooseBoth : ''}</p>
            <div className="grid place-items-center" style={{ height: min * 0.46 }}>
              {s?.t === 'shape' ? <Swatch shape={s.shape} color={s.color} framed={s.framed} size={min * 0.44} />
                : s ? <span className="leading-none font-bold text-violet-ink" style={{ fontSize: min * 0.4 }}>{s.t === 'text' ? s.v : ''}</span>
                : <span className="size-4 rounded-full bg-muted" aria-hidden />}
            </div>
          </div>
          <div className="grid grid-cols-2 content-end gap-2.5 wide-low:content-center">
            {view.options.map((id, i) => {
              const on = view.chosen.includes(id);
              return (
                <button key={id} type="button"
                  onPointerDown={(e) => run.send({ t: 'option', id }, e.timeStamp)} onClick={(e) => e.detail === 0 && run.send({ t: 'option', id }, e.timeStamp)}
                  className={cx('min-h-[clamp(56px,10dvh,84px)] touch-none rounded-[20px] px-3 text-[19px] leading-tight font-bold',
                    view.options.length % 2 === 1 && i === view.options.length - 1 && 'col-span-2',
                    !on ? 'bg-surface' : view.flash === 'bad' && id === view.chosen.at(-1) ? 'bg-[#c62828] text-white' : view.flash === 'ok' ? 'bg-[#0b7a5a] text-white' : 'bg-ink text-bg')}
                >
                  {label(id)}
                </button>
              );
            })}
          </div>
        </div>
      );
    }
    case 'peripheral':
      return (
        <div className="relative size-full" data-testid="peripheral">
          <span className="absolute top-1/2 left-1/2 grid -translate-1/2 place-items-center">
            {view.centre !== null ? <span className="text-[64px] leading-none font-bold tabular-nums">{view.centre}</span> : <Plus size={44} strokeWidth={2.4} aria-label={t.stage.lookCentre} />}
          </span>
          {view.items.map((p, i) => (
            <span key={i} className="absolute -translate-1/2" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>
              {p.visual.t === 'shape' && <Swatch shape={p.visual.shape} size={p.size * min} />}
            </span>
          ))}
        </div>
      );
    case 'field':
    case 'pitch':
      return <FieldCanvas run={run} view={view} dark={dark} />;
  }
}
