import { cx } from '@/design-system/ui';
import { parts } from '../core/actions';
import type { Answer, Dir } from '../core/types';
import { AnswerSign } from './signs';
import { useR } from './useReactive';

interface Props { options: Answer[]; onAnswer: (a: Answer, at: number) => void; given: Answer | null; reveal: Answer[] | null }
const DIRS4: Record<Dir, string> = { forward: 'col-start-2 row-start-1', left: 'col-start-1 row-start-2', right: 'col-start-3 row-start-2', back: 'col-start-2 row-start-2' };

/** Answer buttons. Directions lie like arrow keys, so a thumb finds them without looking. */
export function Pad({ options, onAnswer, given, reveal }: Props) {
  const r = useR();
  const dirs = options.filter((o) => { const p = parts(o); return p.dir && !p.action; });
  const rest = options.filter((o) => !dirs.includes(o));
  const keys = dirs.length === 4;
  const button = (o: Answer, cls: string, big = false) => (
    <button
      key={o} type="button" data-answer={o} onPointerDown={(e) => onAnswer(o, e.timeStamp)} onClick={(e) => e.detail === 0 && onAnswer(o, e.timeStamp)}
      className={cx('min-h-16 rounded-control px-2 text-[16px] font-semibold wide-low:min-h-13', reveal?.includes(o) ? 'bg-[#0B7A4B] text-white' : given === o ? (reveal ? 'bg-[#C62828] text-white' : 'bg-white text-[#151622]') : 'bg-white/15 text-white', cls)}
    >
      {big ? <><AnswerSign answer={o} size={34} text={false} /><span className="sr-only">{r.dirs[o as Dir]}</span></> : <AnswerSign answer={o} size={26} />}
    </button>
  );
  return (
    <div className="mx-auto grid w-full max-w-md gap-2.5 px-4 wide-low:max-w-none" role="group">
      {dirs.length > 0 && <div className={cx('grid gap-2.5', keys ? 'grid-cols-3' : 'grid-cols-2')}>{dirs.map((d) => button(d, keys ? DIRS4[d as Dir] : 'min-h-20', true))}</div>}
      {rest.length > 0 && <div className={cx('grid gap-2.5', rest.length > 1 && 'grid-cols-2')}>{rest.map((o) => button(o, rest.length === 1 ? 'min-h-24 text-[20px]' : ''))}</div>}
    </div>
  );
}
