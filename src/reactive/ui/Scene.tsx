import { Ban, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { COLOR_SHAPE, SIGNAL_HEX } from '@/config/actions';
import { cx } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import type { Answer, Dir, Focus, ReactiveStimulus, Zone } from '../core/types';
import { Arrow, BadgeSign, FootSign, ShapeSvg } from './signs';
import { useActionName, useR } from './useReactive';

export const FLASH = { right: '#0B7A4B', wrong: '#C62828' } as const;

export interface SceneProps {
  scene: ReactiveStimulus;
  /** With a handler the zones themselves are the buttons. */
  onAnswer?: (a: Answer, at: number) => void;
  given?: Answer | null;
  /** Right answers, shown only after the task. */
  reveal?: Answer[] | null;
}

/** One moment of a task. Sizes follow the container, so it fills any screen in both orientations. */
export function Scene(p: SceneProps) {
  const { scene: s } = p;
  if (s.word === 'cancel') return <Whole><X style={{ width: '62cqmin', height: '62cqmin' }} strokeWidth={3.4} /><Words text={useWord('cancel')} share={13} /></Whole>;
  if (s.zones) return <Zones {...p} zones={s.zones} />;
  if (s.signal) return <RuleSignal scene={s} />;
  if (s.focus) return <Mixed scene={s} />;
  if (s.dot) return <Whole><span className="rounded-full bg-white" style={{ width: '56cqmin', height: '56cqmin' }} /></Whole>;
  if (s.arrow) return <ArrowTask scene={s} />;
  if (s.word === 'stop' || s.word === 'keep') return <WordTask word={s.word} />;
  if (s.action) return <ActionTask id={s.action} />;
  return null;
}

const useWord = (w: 'stop' | 'keep' | 'cancel') => useR().words[w];
const Whole = ({ children, gap = 4 }: { children: ReactNode; gap?: number }) => <div className="flex size-full flex-col items-center justify-center" style={{ gap: `${gap}cqmin` }}>{children}</div>;

/** The longest word defines the size, so the text always fits. */
export function Words({ text, share }: { text: string; share: number }) {
  const longest = Math.max(...text.split(' ').map((w) => w.length));
  const lines = text.split(' ').length;
  return <p className="text-center leading-[1.04] font-extrabold tracking-tight" style={{ fontSize: `min(${145 / longest}cqw, ${share}cqmin, ${40 / lines}cqh)` }}>{text.split(' ').map((w, i) => <span key={i}>{w} </span>)}</p>;
}

function WordTask({ word }: { word: 'stop' | 'keep' }) {
  const text = useWord(word);
  return (
    <Whole>
      {word === 'stop' ? <span className="rounded-[8%] bg-white" style={{ width: '46cqmin', height: '46cqmin' }} /> : <span className="flex">{[0, 1].map((i) => <svg key={i} viewBox="0 0 50 80" style={{ width: '28cqmin' }} aria-hidden><path d="M8 6L42 40L8 74" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" /></svg>)}</span>}
      <Words text={text} share={20} />
    </Whole>
  );
}
function ActionTask({ id }: { id: string }) {
  return <Whole><Words text={useActionName()(id)} share={24} /></Whole>;
}

function ArrowTask({ scene: s }: { scene: ReactiveStimulus }) {
  const name = useActionName();
  const { dir, style } = s.arrow!;
  if (s.flank) {
    const side = <><Arrow dir={s.flank} size="17cqw" /><Arrow dir={s.flank} size="17cqw" /></>;
    return <div className="flex size-full items-center justify-center" style={{ gap: '1.5cqw' }}>{side}<Arrow dir={dir} size="17cqw" />{side}</div>;
  }
  if (s.badge) {
    return (
      <div className="flex size-full flex-col items-center justify-center">
        {s.criterion && <Need><BadgeSign badge={s.criterion} size="13cqmin" /></Need>}
        <div className="flex flex-1 items-center justify-center landscape:flex-row portrait:flex-col" style={{ gap: '4cqmin' }}><Arrow dir={dir} style={style} size="min(60cqw, 46cqh)" /><BadgeSign badge={s.badge} size="min(38cqw, 28cqh)" /></div>
      </div>
    );
  }
  return (
    <Whole gap={3}>
      <Arrow dir={dir} style={style} size={s.action ? '56cqmin' : 'min(88cqw, 88cqh)'} />
      {s.action && <Words text={name(s.action)} share={17} />}
    </Whole>
  );
}

/** The line that says what counts right now. */
function Need({ children }: { children: ReactNode }) {
  const { run } = useR();
  return <div className="flex shrink-0 items-center justify-center gap-[3cqmin] pt-[2cqmin] font-extrabold tracking-tight" style={{ fontSize: '8cqmin' }}>{run.act}{children}</div>;
}

export function FocusSign({ focus, size }: { focus: Focus; size: string }) {
  if (focus === 'arrow') return <Arrow dir="forward" size={size} />;
  if (focus === 'digit') return <span className="font-extrabold tabular-nums" style={{ fontSize: size, lineHeight: 1 }}>1</span>;
  return <span className="flex gap-1"><ShapeSvg shape="circle" fill="currentColor" size={size} /><ShapeSvg shape="square" fill="currentColor" size={size} /></span>;
}
export function FocusLine({ focus, big }: { focus: Focus[]; big?: boolean }) {
  const r = useR();
  return (
    <p className={cx('mx-auto flex w-fit items-center justify-center rounded-[3cqmin] bg-white font-extrabold tracking-tight text-[#151622]', big && 'flex-col')} style={{ gap: '3cqmin', padding: '2cqmin 5cqmin', fontSize: `min(${big ? 15 : 11}cqmin, ${focus.length > 1 ? 7.4 : 11}cqw)` }}>
      {focus.map((f, i) => <span key={f} className="flex items-center" style={{ gap: '2cqmin' }}>{i > 0 && '+ '}{r.focus[f]}{(big || focus.length < 2) && <FocusSign focus={f} size="8cqmin" />}</span>)}
    </p>
  );
}
function Mixed({ scene: s }: { scene: ReactiveStimulus }) {
  const three = !!s.shape;
  const size = three ? 'min(44cqw, 34cqh)' : 'min(46cqw, 60cqh)';
  return (
    <div className="flex size-full flex-col pt-[1cqmin]">
      <FocusLine focus={s.focus!} />
      <div className="flex min-h-0 flex-1 flex-wrap content-center items-center justify-center landscape:flex-nowrap" style={{ gap: '4cqmin 6cqw' }}>
        <Arrow dir={s.arrow!.dir} size={size} />
        <span className="text-center leading-none font-extrabold tabular-nums" style={{ width: size, fontSize: `calc(${size} * 1.15)` }}>{s.digit}</span>
        {s.shape && <ShapeSvg shape={s.shape} fill="#fff" size={size} />}
      </div>
    </div>
  );
}

function RuleSignal({ scene: s }: { scene: ReactiveStimulus }) {
  const hex = SIGNAL_HEX[s.signal!];
  return (
    <div className="flex size-full flex-col items-center rounded-[4cqmin]" style={{ background: hex.bg, color: hex.ink }}>
      <span className="mt-[3cqmin] grid place-items-center rounded-[4cqmin] font-extrabold" style={{ background: hex.ink, color: hex.bg, width: '30cqmin', height: '26cqmin', fontSize: '24cqmin', lineHeight: 1 }}>{s.rule}</span>
      <span className="grid min-h-0 flex-1 place-items-center"><ShapeSvg shape={COLOR_SHAPE[s.signal!]} fill={hex.ink} size="min(62cqw, 52cqh)" /></span>
    </div>
  );
}

/** Upright the sides stand in the middle row, lying down they get tall columns of their own. */
const PLACE4: Record<Dir, string> = {
  forward: '[grid-area:1/1/2/3] landscape:[grid-area:1/2/2/3]', left: '[grid-area:2/1/3/2] landscape:[grid-area:1/1/3/2]',
  right: '[grid-area:2/2/3/3] landscape:[grid-area:1/3/3/4]', back: '[grid-area:3/1/4/3] landscape:[grid-area:2/2/3/3]',
};
/** Keeps the arrows away from the condition in the middle. */
const CLEAR: Record<Dir, string> = { left: 'portrait:pr-[13cqmin]', right: 'portrait:pl-[13cqmin]', forward: 'landscape:pb-[13cqmin]', back: 'landscape:pt-[13cqmin]' };

function Zones({ scene: s, zones, onAnswer, given, reveal }: SceneProps & { zones: Zone[] }) {
  const r = useR();
  const t = useT();
  const name = useActionName();
  const four = zones.length > 2;
  const centre = s.constraint || s.mark || s.action;
  return (
    <div className="relative size-full">
      <div className={cx('grid size-full grid-cols-2 gap-[2cqmin]', four ? 'grid-rows-3 landscape:grid-cols-[1fr_1.5fr_1fr] landscape:grid-rows-2' : 'grid-rows-1')}>
        {zones.map((z) => {
          const open = z.state === 'open';
          const side = z.dir === 'left' || z.dir === 'right';
          const state = open ? 'bg-[#0B7A4B] text-white' : z.state === 'trap' ? 'border-[1.2cqmin] border-dashed border-[#FFC928] text-[#FFC928]' : 'bg-[#1c1e29] text-[#8b8ea0]';
          const mark = reveal?.includes(z.dir) ? 'outline-[1.6cqmin] -outline-offset-[1.6cqmin] outline-white' : given === z.dir ? 'outline-[1.6cqmin] -outline-offset-[1.6cqmin] outline-[#FFC928]' : '';
          const label = [r.dirs[z.dir], z.mark && t.shapes[z.mark]].filter(Boolean).join(', ');
          const body = z.state === 'closed' ? <X style={{ width: '22cqmin', height: '22cqmin' }} strokeWidth={3} aria-hidden /> : (
            <span className={cx('flex items-center', (!four || side) && 'flex-col')} style={{ gap: '2.5cqmin' }}><Arrow dir={z.dir} style={open ? 'solid' : 'outline'} size={!four ? 'min(42cqw, 60cqh)' : side ? 'min(20cqmax, 26cqmin)' : 'min(24cqh, 30cqw)'} />{z.mark && <ShapeSvg shape={z.mark} fill="currentColor" size={four ? 'min(14cqmax, 17cqmin)' : '20cqmin'} />}</span>
          );
          const cls = cx('grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-[3cqmin]', state, mark, four && PLACE4[z.dir], centre && four && CLEAR[z.dir]);
          return onAnswer
            ? <button key={z.dir} type="button" aria-label={label} data-dir={z.dir} data-state={z.state} className={cls} onPointerDown={(e) => onAnswer(z.dir, e.timeStamp)} onClick={(e) => e.detail === 0 && onAnswer(z.dir, e.timeStamp)}>{body}</button>
            : <div key={z.dir} data-dir={z.dir} data-state={z.state} className={cls}>{body}</div>;
        })}
      </div>
      {centre && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className={cx('flex flex-col items-center justify-center gap-[2cqmin] rounded-[4cqmin] bg-white text-center landscape:flex-row text-[#151622] shadow-[0_0_0_2cqmin_#0f1019]')} style={{ minWidth: '25cqmin', minHeight: '25cqmin', padding: '2cqmin', maxWidth: '62cqw' }}>
            {s.constraint?.kind === 'foot' ? <span className="grid justify-items-center font-extrabold" style={{ fontSize: '7.5cqmin', lineHeight: 1.1 }}><FootSign foot={s.constraint.foot} size="19cqmin" />{r.foot[s.constraint.foot].split(' ')[0]}</span>
              : s.constraint ? <span className="relative grid place-items-center"><Arrow dir={s.constraint.dir} size="14cqmin" /><Ban className="absolute text-[#C62828]" style={{ width: '25cqmin', height: '25cqmin' }} strokeWidth={2.4} aria-hidden /></span>
              : s.action ? <span className="font-extrabold tracking-tight" style={{ fontSize: '8.5cqmin', lineHeight: 1.05 }}>{name(s.action)}</span> : null}
            {s.mark && <ShapeSvg shape={s.mark} fill="#151622" size={s.constraint || s.action ? '11cqmin' : '19cqmin'} />}
          </div>
        </div>
      )}
    </div>
  );
}

/** The same scene in words, for screen readers. */
export function useSceneText() {
  const r = useR();
  const t = useT();
  const name = useActionName();
  return (s: ReactiveStimulus): string => [
    s.focus && `${r.run.focus}: ${s.focus.map((f) => r.focus[f]).join(' + ')}`, s.rule && `${r.run.rule} ${s.rule}`,
    s.zones?.filter((z) => z.state === 'open').map((z) => [r.dirs[z.dir], z.mark && t.shapes[z.mark]].filter(Boolean).join(' ')).join(', '),
    s.arrow && `${s.arrow.style === 'solid' ? '' : `${r.run.fakeZone} `}${r.dirs[s.arrow.dir]}`, s.digit, s.shape && t.shapes[s.shape], s.badge && `${t.colors[s.badge.color]} ${t.shapes[s.badge.shape]}`,
    s.signal && t.colors[s.signal], s.action && name(s.action), s.word && r.words[s.word], s.constraint && (s.constraint.kind === 'foot' ? r.foot[s.constraint.foot] : `${r.not} ${r.dirs[s.constraint.dir]}`), s.mark && t.shapes[s.mark], s.dot && r.words.go,
  ].filter((x) => x !== undefined && x !== false && x !== '').join(', ');
}
