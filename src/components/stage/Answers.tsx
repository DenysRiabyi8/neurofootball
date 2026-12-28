import { Check, Delete, X } from 'lucide-react';
import { type CSSProperties, useEffect, useState } from 'react';
import { type ReviewItem, type Token, tokenKey, type View } from '@/engine/views';
import { Button, cx } from '@/design-system/ui';
import { useActionLabel, useT } from '@/hooks/useData';
import { describe, Swatch, Visual } from '../Visual';

const Panel = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className="stage-scroll size-full">
    <div className={cx('mx-auto flex min-h-full max-w-lg flex-col justify-center gap-5 px-5 py-4 wide-low:gap-3 wide-low:py-1', className)}>{children}</div>
  </div>
);

const TokenView = ({ token, size }: { token: Token; size: number }) =>
  token.t === 'digits' ? <span className="font-bold tabular-nums" style={{ fontSize: size * 0.72 }}>{token.v}</span> : <Swatch shape={token.shape} color={token.color} size={size} />;

export function Recall({ view, onSubmit }: { view: Extract<View, { kind: 'recall' }>; onSubmit: (tokens: Token[]) => void }) {
  const t = useT();
  const action = useActionLabel();
  const [chosen, setChosen] = useState<Token[]>([]);
  const keys = chosen.map(tokenKey);
  const full = chosen.length === view.length;
  const title = view.ask === 'centre' ? t.stage.chooseCentre : view.ask === 'edges' ? t.stage.chooseEdges(view.length) : view.reverse ? t.stage.reversed : t.stage.inOrder;

  const tap = (token: Token) => {
    const k = tokenKey(token);
    if (keys.includes(k)) setChosen(chosen.filter((c) => tokenKey(c) !== k));
    else if (!full) setChosen([...chosen, token]);
    else if (view.length === 1) setChosen([token]);
  };
  const groups = [view.pad.filter((p) => p.t === 'digits'), view.pad.filter((p) => p.t === 'shape' && p.color), view.pad.filter((p) => p.t === 'shape' && !p.color)].filter((g) => g.length);

  return (
    <Panel className="wide-low:max-w-3xl">
      <h2 className="text-[26px] leading-tight">{title}</h2>
      <ol className="flex min-h-14 flex-wrap gap-2" aria-label={t.stage.answer}>
        {Array.from({ length: view.length }, (_, i) => (
          <li key={i} className={cx('grid h-14 min-w-12 flex-1 place-items-center rounded-control', chosen[i] ? 'bg-surface' : 'border-2 border-dashed border-line')}>
            {chosen[i] && <TokenView token={chosen[i]!} size={36} />}
          </li>
        ))}
      </ol>
      <div className={cx('grid gap-4', groups.length > 1 && 'wide-low:grid-cols-[5fr_3fr_3fr]')}>
        {groups.map((g, i) => (
          <div key={i} className={cx('grid gap-2', g.length === 10 ? 'grid-cols-5' : groups.length > 1 ? 'grid-cols-6 wide-low:grid-cols-3' : 'grid-cols-3')}>
            {g.map((token) => {
              const on = keys.includes(tokenKey(token));
              return (
                <button key={tokenKey(token)} type="button" aria-pressed={on} aria-label={describe(token, t, action)} onClick={() => tap(token)}
                  className={cx('grid min-h-13 place-items-center rounded-control transition-transform active:scale-95', on ? 'bg-ink text-bg' : 'bg-surface')}>
                  <TokenView token={token} size={groups.length === 1 && g.length === 6 ? 48 : 34} />
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        {chosen.length > 0 && !full
          ? <Button variant="outline" className="flex-1" onClick={() => setChosen(chosen.slice(0, -1))}><Delete size={20} />{t.stage.erase}</Button>
          : <Button variant="outline" className="flex-1" onClick={() => (full ? setChosen(chosen.slice(0, -1)) : onSubmit(chosen))}>{full ? <><Delete size={20} />{t.stage.erase}</> : t.stage.skipAnswer}</Button>}
        <Button className="flex-1" disabled={!full} onClick={() => onSubmit(chosen)}>{t.stage.check}</Button>
      </div>
    </Panel>
  );
}

export function Keypad({ view, onSubmit }: { view: Extract<View, { kind: 'keypad' }>; onSubmit: (value: number | null) => void }) {
  const t = useT();
  const [value, setValue] = useState('');
  const add = (d: string) => setValue((v) => (v.length < 3 ? (v === '0' ? d : v + d) : v));
  const submit = () => value !== '' && onSubmit(Number(value));

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) add(e.key);
      if (e.key === 'Backspace') setValue((v) => v.slice(0, -1));
      if (e.key === 'Enter' && value !== '') onSubmit(Number(value));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [value, onSubmit]);

  const digit = 'grid min-h-15 wide-low:min-h-12 place-items-center rounded-control bg-surface text-[28px] font-semibold tabular-nums transition-transform active:scale-95';
  return (
    <Panel className="max-w-sm">
      {view.limitMs && (
        <div className="h-1.5 overflow-hidden rounded-full bg-track" aria-hidden>
          <div className="h-full origin-left rounded-full bg-violet" style={{ animation: `time-bar ${view.limitMs}ms linear forwards` } as CSSProperties} />
        </div>
      )}
      <output className="block min-h-18 wide-low:min-h-12 text-center text-[64px] wide-low:text-[44px] leading-none font-bold tracking-tight tabular-nums" aria-label={t.stage.answer}>{value || <span className="text-muted">?</span>}</output>
      <div className="grid grid-cols-3 gap-2 wide-low:grid-cols-6">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} type="button" className={digit} onClick={() => add(d)}>{d}</button>)}
        <button type="button" className={digit} aria-label={t.stage.erase} onClick={() => setValue(value.slice(0, -1))}><Delete size={26} /></button>
        <button type="button" className={digit} onClick={() => add('0')}>0</button>
        <button type="button" className={cx(digit, value ? 'bg-violet! text-white' : 'text-muted')} aria-label={t.stage.check} disabled={!value} onClick={submit}><Check size={28} strokeWidth={2.6} /></button>
      </div>
      <Button variant="quiet" onClick={() => onSubmit(null)}>{t.stage.skipAnswer}</Button>
    </Panel>
  );
}

export function Review({ items, onSubmit }: { items: ReviewItem[]; onSubmit: (missed: number[] | null) => void }) {
  const t = useT();
  const action = useActionLabel();
  const [missed, setMissed] = useState<number[]>([]);
  const wide = items.some((i) => i.answer || i.visual.t === 'actions' || i.visual.t === 'text');
  return (
    <div className="mx-auto flex size-full max-w-4xl flex-col wide-low:flex-row">
      <div className="stage-scroll min-h-0 flex-1">
        <div className="mx-auto max-w-lg px-5 pt-4 pb-4">
          <h2 className="text-[30px] leading-tight">{t.stage.reviewTitle}</h2>
          <p className="mt-1.5 mb-5 text-[16px] leading-normal text-muted">{t.stage.reviewText}</p>
          <ol className={cx('grid gap-2.5', wide ? 'grid-cols-2' : 'grid-cols-3')}>
            {items.map((item, i) => {
              const off = missed.includes(i);
              return (
                <li key={i}>
                  <button
                    type="button" aria-pressed={off} onClick={() => setMissed(off ? missed.filter((m) => m !== i) : [...missed, i])}
                    aria-label={[describe(item.visual, t, action), item.answer && describe(item.answer, t, action), off && t.stage.missedMark].filter(Boolean).join(', ')}
                    className={cx('relative flex h-full min-h-18 w-full flex-col items-center justify-center gap-2 rounded-[20px] px-2 py-3 text-center transition-transform active:scale-[.97]',
                      off ? 'bg-red/12 text-red-ink ring-2 ring-red ring-inset' : 'bg-surface')}
                  >
                    <Visual v={item.visual} size={40} />
                    {item.answer && <span className="flex items-center"><Visual v={item.answer} size={30} /></span>}
                    {off && <X size={18} strokeWidth={3} className="absolute top-2 right-2" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <div className="mx-auto w-full max-w-lg px-5 pt-3 pb-4 wide-low:flex wide-low:w-64 wide-low:flex-col wide-low:justify-center">
        <p className="mb-3 flex items-baseline gap-2" aria-live="polite">
          <b className="shrink-0 text-[26px] tracking-tight tabular-nums">{t.stage.reviewScore(items.length - missed.length, items.length)}</b>
          <span className="text-muted">{t.stage.reviewRight}</span>
        </p>
        <div className="flex flex-col gap-1">
          <Button className="flex-1" onClick={() => onSubmit(missed)}>{t.stage.saveResult}</Button>
          <Button variant="quiet" className="flex-1" onClick={() => onSubmit(null)}>{t.stage.noScore}</Button>
        </div>
      </div>
    </div>
  );
}
