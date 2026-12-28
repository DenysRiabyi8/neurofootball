import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useTimer } from '@/aerobic/ui/useTimer';
import { db } from '@/database/db';
import { Button, cx, Sheet } from '@/design-system/ui';
import { useWakeLock } from '@/hooks/useWakeLock';
import { NotFound } from '@/pages/NotFound';
import { sound } from '@/services/sound';
import { speech } from '@/services/speech';
import { dayKey, uid } from '@/utils/date';
import { clock, type IntervalPlan, isWork, signals, steps, timed } from '../core';
import { findPlan, usePlanLabel } from '../plans';
import { useI } from '../text';

/** Set by a tap on a start button. Browsers allow sound only after a tap, so a reloaded page waits for one. */
let armed = false;
export const arm = () => {
  armed = true;
  sound.unlock();
};

export function TimerPage({ id }: { id: string }) {
  const [plan, setPlan] = useState<IntervalPlan | null>();
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => void findPlan(id).then(setPlan), [id]);
  if (plan === undefined) return null;
  if (!plan) return <NotFound />;
  if (result) return <Finished result={result} onAgain={() => { arm(); setResult(null); setRun(run + 1); }} />;
  return <Running key={run} plan={plan} onDone={setResult} />;
}

interface Result { seconds: number; done: number; total: number }

function Running({ plan, onDone }: { plan: IntervalPlan; onDone: (r: Result) => void }) {
  const t = useI();
  const [, go] = useLocation();
  const label = usePlanLabel();
  const [leaving, setLeaving] = useState(false);
  const list = useMemo(() => steps(plan), [plan]);
  const events = useMemo(() => signals(list), [list]);
  const end = list.at(-1)!.start + list.at(-1)!.sec;
  const total = list.filter(isWork).length;
  /** Milliseconds passed by the buttons, not by time. */
  const jumped = useRef(0);
  const skipped = useRef(new Set<number>());
  const saved = useRef(false);

  const summary = (ms: number): Result => ({
    seconds: Math.max(0, Math.round((ms - jumped.current) / 1000)),
    done: list.filter((s, i) => isWork(s) && !skipped.current.has(i) && ms / 1000 >= s.start + s.sec - 0.05).length,
    total,
  });
  const save = (r: Result) => {
    if (saved.current) return;
    saved.current = true;
    const at = Date.now();
    void db.ivLogs.put({ id: uid(), at, day: dayKey(at), name: label.name(plan), ...r });
    onDone(r);
  };
  const timer = useTimer(events, end * 1000, () => {
    speech.say(t.sayFinish);
    save(summary(end * 1000));
  });
  const { start } = timer;
  const [begun, setBegun] = useState(armed);
  useWakeLock(begun);
  useEffect(() => {
    if (armed) start();
    return () => {
      armed = false;
    };
  }, [start]);

  const sec = timer.elapsed / 1000;
  const index = Math.max(0, list.findLastIndex((s) => sec >= s.start));
  const now = list[index]!;
  const next = list[index + 1];
  const open = now.kind === 'open';

  const spoken = useRef(-1);
  useEffect(() => {
    if (!timer.running || spoken.current === index) return;
    spoken.current = index;
    const last = isWork(now) && total > 1 && now.rep === total;
    // Very short parts have no time for words, the signals say enough
    if (now.sec >= 5) speech.say(now.label.trim() || (last ? t.sayLast : t.kinds[now.kind]));
  }, [index, timer.running, now, t, total]);

  const jump = (to: number) => {
    jumped.current += to * 1000 - timer.now();
    timer.jump(to * 1000);
  };
  /** `counts` is true for the button that ends a part without time. */
  const forward = (counts: boolean) => {
    if (counts) skipped.current.delete(index);
    else skipped.current.add(index);
    if (next) return jump(next.start);
    jumped.current += end * 1000 - timer.now();
    timer.pause();
    sound.play('finish');
    speech.say(t.sayFinish);
    save(summary(end * 1000));
  };
  const back = () => {
    const into = timer.now() / 1000 - now.start;
    const to = into < 2 && index > 0 ? index - 1 : index;
    for (const i of [...skipped.current]) if (i >= to) skipped.current.delete(i);
    spoken.current = -1;
    jump(list[to]!.start);
  };
  const resume = () => { setBegun(true); timer.start(); };
  const ask = () => { speech.stop(); timer.pause(); setLeaving(true); };

  const shown = open ? clock(Math.max(0, sec - now.start)) : (() => {
    const left = Math.max(0, Math.ceil(now.start + now.sec - sec - 0.001));
    return left >= 60 ? clock(left) : String(left);
  })();
  const ahead = timed(list.slice(index + 1)) + (open ? 0 : Math.max(0, now.start + now.sec - sec));
  const untimed = list.slice(index).some((s) => s.kind === 'open');
  const progress = summary(timer.elapsed);
  const title = (s: typeof now) => s.label.trim() || t.kinds[s.kind];

  return (
    <>
      <main className={cx('stage text-white transition-colors duration-300', now.kind === 'work' ? 'bg-[#5433d6]' : open ? 'bg-[#8a4b00]' : 'bg-stage')} data-testid="interval-stage" data-kind={now.kind}>
        <header className="px-5 pt-3">
          <div className="flex items-center justify-between gap-3">
            <div className="text-[18px] leading-snug font-semibold tabular-nums">
              {total > 0 && <p>{t.rep(Math.max(1, now.rep), total)}</p>}
              {plan.sets > 1 && <p className="text-[16px] font-medium opacity-85">{t.set(Math.max(1, now.set), plan.sets)}</p>}
            </div>
            <div className="flex items-center gap-3">
              <p className="text-right text-[16px] leading-snug tabular-nums"><span className="block opacity-85">{t.left}</span><span className="font-semibold">{clock(Math.ceil(ahead))}{untimed && ' +'}</span></p>
              <button type="button" aria-label={t.stop} title={t.stop} onClick={ask} className="-mr-2 grid size-12 place-items-center rounded-control bg-white/15"><X size={24} /></button>
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden><div className="h-full origin-left rounded-full bg-white" style={{ transform: `scaleX(${open ? 1 : Math.min(1, (sec - now.start) / now.sec)})` }} /></div>
        </header>
        <div className="grid min-h-0 content-center justify-items-center px-5 text-center">
          <h1 className="text-[clamp(28px,8.5vw,48px)] leading-tight wrap-anywhere wide-low:text-[24px]" aria-live="assertive">{timer.running || !begun ? title(now) : t.paused}</h1>
          <p className={cx('leading-none font-bold tracking-[-0.04em] tabular-nums wide-low:text-[88px]', shown.length > 5 ? 'text-[clamp(56px,20vw,160px)]' : shown.length > 2 ? 'text-[clamp(84px,min(31vw,34vh),240px)]' : 'text-[clamp(110px,min(46vw,38vh),300px)]')} role="timer" data-testid="interval-time">{shown}</p>
          <p className="mt-4 text-[clamp(19px,5.4vw,26px)] font-medium wide-low:mt-1">{next ? `${t.next}: ${next.label.trim() || t.kinds[next.kind].toLocaleLowerCase()}${next.kind === 'open' ? '' : `, ${next.sec >= 60 ? clock(next.sec) : `${next.sec} ${t.sec}`}`}` : t.last}</p>
          {timer.wasHidden && <p className="mt-3 text-[15px] opacity-85 wide-low:hidden">{t.hidden}</p>}
        </div>
        <footer className="mx-auto w-full max-w-[560px] px-5 pb-5">
          {open && timer.running && <button type="button" onClick={() => forward(true)} className="mb-3 min-h-18 w-full rounded-control bg-white text-[22px] font-bold text-[#151622]">{t.finishPart}</button>}
          <div className="grid grid-cols-[64px_1fr_64px] gap-3">
            <button type="button" aria-label={t.back} title={t.back} onClick={back} className="grid min-h-16 place-items-center rounded-control bg-white/15"><SkipBack size={24} /></button>
            <button type="button" onClick={() => (timer.running ? (speech.stop(), timer.pause()) : resume())} className={cx('flex min-h-16 items-center justify-center gap-2.5 rounded-control text-[20px] font-bold', open && timer.running ? 'bg-white/15' : 'bg-white text-[#151622]')}>{timer.running ? <><Pause size={24} />{t.pause}</> : <><Play size={24} />{begun ? t.resume : t.start}</>}</button>
            <button type="button" aria-label={t.skip} title={t.skip} onClick={() => forward(false)} className="grid min-h-16 place-items-center rounded-control bg-white/15"><SkipForward size={24} /></button>
          </div>
        </footer>
      </main>
      <Sheet open={leaving} onClose={() => setLeaving(false)} title={t.stopTitle}>
        <p className="mb-6 text-muted">{t.stopText(progress.done, total)}</p>
        <div className="flex flex-col gap-3">
          <Button disabled={progress.seconds < 1} onClick={() => save(summary(timer.now()))}>{t.stopSave}</Button>
          <Button variant="outline" onClick={() => setLeaving(false)}>{t.stay}</Button>
          <Button variant="quiet" onClick={() => { speech.stop(); go('/intervals'); }}>{t.stopDrop}</Button>
        </div>
      </Sheet>
    </>
  );
}

function Finished({ result, onAgain }: { result: Result; onAgain: () => void }) {
  const t = useI();
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain grid min-h-dvh content-center text-center" data-testid="interval-finished">
      <h1 className="text-[34px] leading-tight">{t.finished}</h1>
      <p className="mt-2 text-muted">{t.finishedText}</p>
      <dl className="my-8 grid grid-cols-2 gap-3">
        <div className="flex flex-col-reverse rounded-[20px] bg-surface p-5"><dt className="mt-1 text-[15px] text-muted">{t.time}</dt><dd className="text-[32px] font-bold tracking-tight tabular-nums">{clock(result.seconds)}</dd></div>
        <div className="flex flex-col-reverse rounded-[20px] bg-surface p-5"><dt className="mt-1 text-[15px] text-muted">{t.repsDone}</dt><dd className="text-[32px] font-bold tracking-tight tabular-nums">{result.done} / {result.total}</dd></div>
      </dl>
      <div className="flex flex-col gap-3">
        <Button onClick={() => go('/intervals')}>{t.close}</Button>
        <Button variant="outline" onClick={onAgain}>{t.again}</Button>
      </div>
    </main>
  );
}
