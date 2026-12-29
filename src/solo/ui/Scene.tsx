import { X } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cx } from '@/design-system/ui';
import { Arrow, TURN } from '@/reactive/ui/signs';
import { useR } from '@/reactive/ui/useReactive';
import { optionsOf } from '../core/safety';
import { DIRS, type Dir, type GameState, type PressureLevel, type ZoneKind } from '../core/types';
import { Ball, GoalSign, MatchSign, TempoSign } from './signs';
import { useS } from './useSolo';

/** Upright the sides stand in the middle row, lying down they get tall columns of their own. */
const PLACE: Record<Dir, string> = {
  forward: '[grid-area:1/1/2/3] landscape:[grid-area:1/2/2/3]', left: '[grid-area:2/1/3/2] landscape:[grid-area:1/1/3/2]',
  right: '[grid-area:2/2/3/3] landscape:[grid-area:1/3/3/4]', back: '[grid-area:3/1/4/3] landscape:[grid-area:2/2/3/3]',
};
/** Keeps the signs of the zones clear of the card in the middle. */
const CLEAR: Record<Dir, string> = { left: 'portrait:pr-[21cqmin]', right: 'portrait:pl-[21cqmin]', forward: 'landscape:pb-[19cqmin]', back: 'landscape:pt-[19cqmin]' };
const LOOK: Record<ZoneKind, string> = {
  open: 'bg-[#0B7A4B]', closed: 'bg-[#1c1e29] text-[#8b8ea0]', closing: 'border-[1.4cqmin] border-dashed border-[#FFC928] bg-[#1c1e29] text-[#FFC928]', window: 'border-[1.8cqmin] border-white bg-[#0B7A4B]', bold: 'bg-[#6340F2]', off: 'invisible',
};

/** Chevrons point from the side of the pressure to the player. Their number is the strength. */
export const PressureSign = ({ dir, level, size }: { dir: Dir; level: PressureLevel; size: string }) => (
  <svg viewBox={`0 0 40 ${level * 17 + 11}`} style={{ width: size, rotate: `${TURN[dir] + 180}deg` }} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    {Array.from({ length: level }, (_, i) => <path key={i} d={`M5 ${22 + i * 17}L20 ${7 + i * 17}L35 ${22 + i * 17}`} />)}
  </svg>
);

interface Props { state: GameState; hidden?: boolean; paused?: boolean; showGoal: boolean; showTempo: boolean }

export function Scene({ state: s, hidden = false, paused = false, showGoal, showTempo }: Props) {
  if (!s.ball) return <LostBall state={s} />;
  const run: CSSProperties = { animationPlayState: paused ? 'paused' : 'running' };
  return (
    <div className="relative size-full" data-testid="scene" data-state={s.id}>
      <div className="grid size-full grid-cols-2 grid-rows-[1fr_1.15fr_1fr] gap-[2cqmin] landscape:grid-cols-[1fr_1.5fr_1fr] landscape:grid-rows-2">
        {DIRS.map((dir) => <Zone key={dir} dir={dir} state={s} hidden={hidden} run={run} />)}
      </div>
      <Card state={s} showGoal={showGoal} showTempo={showTempo} />
    </div>
  );
}

function Zone({ dir, state: s, hidden, run }: { dir: Dir; state: GameState; hidden: boolean; run: CSSProperties }) {
  const kind = s.zones[dir];
  const side = dir === 'left' || dir === 'right';
  const size = side ? 'min(22cqmax, 22cqmin)' : 'min(20cqh, 30cqw)';
  if (hidden && kind !== 'off') return <div className={cx(PLACE[dir], CLEAR[dir], 'grid place-items-center rounded-[4cqmin] bg-[#1c1e29]')}><span className="size-[4cqmin] rounded-full bg-white/25" /></div>;
  if (s.pressure?.dir === dir) {
    const deep = { 1: 'bg-[#8E1F1F]', 2: 'bg-[#AD2424]', 3: 'bg-[#C62828]' }[s.pressure.level];
    return <div className={cx(PLACE[dir], CLEAR[dir], deep, 'grid place-items-center overflow-hidden rounded-[4cqmin] text-white')} data-zone="pressure"><PressureSign dir={dir} level={s.pressure.level} size={side ? '17cqmin' : 'min(20cqmin, 15cqh)'} /></div>;
  }
  const time = s.windows.find((w) => w.dir === dir);
  return (
    <div className={cx(PLACE[dir], CLEAR[dir], LOOK[kind], 'relative grid place-items-center overflow-hidden rounded-[4cqmin]')} data-zone={kind}>
      {kind === 'closed' ? <X style={{ width: '17cqmin', height: '17cqmin' }} strokeWidth={3} aria-hidden /> : <Arrow dir={dir} size={kind === 'bold' ? `calc(${size} * .72)` : size} style={kind === 'closing' ? 'outline' : 'solid'} />}
      {/* Two shutters meet over the way that is about to close */}
      {kind === 'closing' && ['left-0 origin-left', 'right-0 origin-right'].map((x) => <span key={x} aria-hidden className={cx('absolute inset-y-0 w-1/2 bg-[#FFC928]/25', x)} style={{ ...run, animationName: 'gate-bar', animationDuration: `${s.ms}ms`, animationTimingFunction: 'linear', animationFillMode: 'both' }} />)}
      {/* The walls of a narrow gap */}
      {kind === 'bold' && ['left', 'right'].map((x) => <span key={x} aria-hidden className="absolute bg-[#1c1e29]" style={side ? { left: 0, right: 0, height: '24%', [x === 'left' ? 'top' : 'bottom']: 0 } : { top: 0, bottom: 0, width: '27%', [x]: 0 }} />)}
      {time && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3.6cqmin] origin-left bg-white" data-testid="window-bar" style={{ ...run, animationName: 'time-bar', animationDuration: `${time.ms}ms`, animationTimingFunction: 'linear', animationFillMode: 'both' }} />}
      {/* After its time the way is closed for good */}
      {time && time.ms < s.ms && <span aria-hidden className="absolute inset-0 grid place-items-center bg-[#1c1e29] text-[#8b8ea0]" style={{ ...run, animationName: 'shut', animationDuration: `${s.ms}ms`, animationDelay: `${time.ms}ms`, animationTimingFunction: 'step-start', animationFillMode: 'both' }}><X style={{ width: '17cqmin', height: '17cqmin' }} strokeWidth={3} /></span>}
    </div>
  );
}

function Card({ state: s, showGoal, showTempo }: { state: GameState; showGoal: boolean; showTempo: boolean }) {
  const t = useS();
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="grid aspect-square w-[40cqmin] content-center justify-items-center rounded-[7cqmin] bg-white text-[#151622] shadow-[0_0_0_2cqmin_#0f1019]" style={{ gap: '1.6cqmin' }} data-testid="card" data-goal={showGoal ? s.goal : undefined}>
        {s.match && <MatchSign match={s.match} size={showGoal ? '8.5cqmin' : '13cqmin'} />}
        {showGoal ? (
          <>
            <GoalSign goal={s.goal} size={s.match && showTempo ? '12cqmin' : s.match || showTempo ? '17cqmin' : '20cqmin'} />
            <span className="font-extrabold tracking-tight" style={{ fontSize: s.match && showTempo ? '5.6cqmin' : '6.6cqmin', lineHeight: 1 }}>{t.goals[s.goal][0]}</span>
          </>
        ) : !s.match && <Ball size="18cqmin" />}
        {showTempo && <TempoSign tempo={s.tempo} size={s.match && showGoal ? '5cqmin' : '6cqmin'} />}
      </div>
    </div>
  );
}

/** The whole screen changes, so the switch of the phase is seen from the corner of the eye. */
function LostBall({ state: s }: { state: GameState }) {
  const t = useS();
  return (
    <div className="flex size-full flex-col items-center justify-center rounded-[4cqmin] bg-[#FFC928] text-[#151622]" style={{ gap: '4cqmin' }} data-testid="scene" data-state={s.id}>
      {s.cover ? <Arrow dir={s.cover} size="min(72cqw, 58cqh)" /> : s.id === 'recovery' ? (
        <span className="relative grid place-items-center"><GoalSign goal="recover" size="min(70cqw, 56cqh)" /><span className="absolute"><Ball size="min(24cqw, 19cqh)" /></span></span>
      ) : (
        <span className="relative grid place-items-center"><Ball size="min(56cqw, 46cqh)" /><span className="absolute h-[2.6cqmin] w-[min(80cqw,64cqh)] rotate-45 rounded-full bg-current shadow-[0_0_0_1.4cqmin_#FFC928]" /></span>
      )}
      <span className="font-extrabold tracking-tight" style={{ fontSize: '11cqmin', lineHeight: 1 }}>{s.id === 'turnover' ? t.states.turnover[0] : t.goals[s.goal][0]}</span>
    </div>
  );
}

/** The same picture in words, for a screen reader. */
export function useStateText() {
  const s = useS();
  const { dirs } = useR();
  return (x: GameState, showGoal: boolean) => {
    if (!x.ball) return `${s.run.lost}. ${s.states[x.id][1]}${x.cover ? ` ${dirs[x.cover]}.` : ''}`;
    return [showGoal && s.goals[x.goal][0], x.pressure && s.run.pressure(dirs[x.pressure.dir], x.pressure.level), `${s.run.open}: ${optionsOf(x).map((d) => dirs[d].toLowerCase()).join(', ')}`].filter(Boolean).join('. ');
  };
}
