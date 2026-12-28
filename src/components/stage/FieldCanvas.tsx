import { useEffect, useRef } from 'react';
import type { Run } from '@/engine/run';
import type { Body, PitchWorld, Runner2D, View } from '@/engine/views';
import { useT } from '@/hooks/useData';

type FieldView = Extract<View, { kind: 'field' | 'pitch' }>;
const COLORS = { blue: '#397BFF', mint: '#20C997', red: '#EF4444', amber: '#F5A623', ink: '#151622' };

/** Draws the moving world every frame. React only changes the mode, never the positions. */
export function FieldCanvas({ run, view, dark }: { run: Run; view: FieldView; dark: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef(view);
  current.current = view;
  const t = useT();
  const me = useRef(t.stage.me);
  me.current = t.stage.me;

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const w = el.clientWidth;
      const h = el.clientHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const v = current.current;
      const s = Math.min(w / v.world.w, h / v.world.h);
      ctx.translate((w - v.world.w * s) / 2, (h - v.world.h * s) / 2);
      ctx.scale(s, s);
      if (v.kind === 'pitch') drawPitch(ctx, v, me.current);
      else drawField(ctx, v, dark);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [dark]);

  const tap = (e: React.PointerEvent) => {
    if (view.mode !== 'select') return;
    const el = canvas.current!;
    const box = el.getBoundingClientRect();
    const { world } = view;
    const s = Math.min(box.width / world.w, box.height / world.h);
    const x = (e.clientX - box.left - (box.width - world.w * s) / 2) / s;
    const y = (e.clientY - box.top - (box.height - world.h * s) / 2) / s;
    const near = pickable(view).map((b) => ({ id: b.id, d: Math.hypot(b.x - x, b.y - y) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < world.bodies[0]!.r * 1.6) run.send({ t: 'pick', id: near.id }, e.timeStamp);
  };

  return <canvas ref={canvas} data-testid="field" onPointerDown={tap} className="block size-full touch-none" />;
}

/** Which players may be the answer to the current question. */
export function pickable(view: FieldView): Body[] {
  if (view.kind === 'field') return view.world.bodies;
  if (view.question === 'free') return view.world.bodies.filter((b) => b.team === 1);
  return view.world.bodies.filter((b) => b.id !== 100);
}

function disc(ctx: CanvasRenderingContext2D, b: Body, fill: string) {
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function ring(ctx: CanvasRenderingContext2D, b: Body, color: string, width = 8, gap = 11) {
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r + gap, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function tick(ctx: CanvasRenderingContext2D, b: Body, color: string) {
  const k = b.r / 46;
  ctx.beginPath();
  ctx.moveTo(b.x - 17 * k, b.y);
  ctx.lineTo(b.x - 5 * k, b.y + 13 * k);
  ctx.lineTo(b.x + 18 * k, b.y - 13 * k);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8 * k;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.stroke();
}
function cross(ctx: CanvasRenderingContext2D, b: Body, color: string) {
  const d = b.r * 0.3;
  ctx.beginPath();
  ctx.moveTo(b.x - d, b.y - d); ctx.lineTo(b.x + d, b.y + d);
  ctx.moveTo(b.x + d, b.y - d); ctx.lineTo(b.x - d, b.y + d);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawField(ctx: CanvasRenderingContext2D, v: Extract<View, { kind: 'field' }>, dark: boolean) {
  const base = dark ? '#C9CCDD' : '#2B2D40';
  for (const b of v.world.bodies) {
    const target = v.targets.includes(b.id);
    const picked = v.selected.includes(b.id);
    if (v.mode === 'memorise' && target) {
      disc(ctx, b, COLORS.blue);
      ring(ctx, b, COLORS.blue);
    } else if (v.mode === 'select' && picked) {
      disc(ctx, b, COLORS.blue);
      ring(ctx, b, COLORS.blue);
      tick(ctx, b, '#fff');
    } else if (v.mode === 'reveal' && (target || picked)) {
      disc(ctx, b, target ? (picked ? '#0B7A5A' : base) : '#C62828');
      if (target) ring(ctx, b, COLORS.mint);
      if (picked) (target ? tick : cross)(ctx, b, '#fff');
    } else disc(ctx, b, base);
  }
}

function drawPitch(ctx: CanvasRenderingContext2D, v: Extract<View, { kind: 'pitch' }>, me: string) {
  const { w, h } = v.world;
  grass(ctx, w, h);
  const teams = v.question === 'free' || (v.mode === 'memorise' && v.world.bodies.some((b) => b.team));
  for (const b of v.world.bodies) drawPlayer(ctx, v, b, teams, me);
  drawBall(ctx, v.world);
}

function drawPlayer(ctx: CanvasRenderingContext2D, v: Extract<View, { kind: 'pitch' }>, b: Runner2D, teams: boolean, me: string) {
  if (b.id === 100) {
    disc(ctx, b, COLORS.amber);
    return text(ctx, me, b, 28, COLORS.ink);
  }
  const target = v.targets.includes(b.id);
  const picked = v.selected.includes(b.id);
  const foe = teams && b.team === 2;
  if (v.mode === 'memorise' && target) {
    disc(ctx, b, COLORS.blue);
    return ring(ctx, b, '#fff');
  }
  if (v.mode === 'reveal' && (target || picked)) {
    disc(ctx, b, target ? (picked ? '#0B7A5A' : '#fff') : '#C62828');
    if (target) ring(ctx, b, '#7CF5CF');
    if (b.label && v.question === 'free') text(ctx, b.label, b, 40, target && !picked ? COLORS.ink : '#fff');
    else if (picked) (target ? tick : cross)(ctx, b, '#fff');
    return;
  }
  if (v.mode === 'select' && picked) {
    disc(ctx, b, COLORS.blue);
    ring(ctx, b, '#fff');
    if (b.label) text(ctx, b.label, b, 40, '#fff');
    else tick(ctx, b, '#fff');
    return;
  }
  disc(ctx, b, foe ? COLORS.ink : '#fff');
  if (foe) ring(ctx, b, '#fff', 4, -1);
  if (b.label && v.question === 'free') text(ctx, b.label, b, 40, COLORS.ink);
}

function text(ctx: CanvasRenderingContext2D, s: string, b: Body, size: number, color: string) {
  ctx.font = `700 ${size}px "Inter Variable", -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, b.x, b.y + 2);
}

function drawBall(ctx: CanvasRenderingContext2D, world: PitchWorld) {
  if (!world.ball?.visible) return;
  ctx.beginPath();
  ctx.arc(world.ball.x, world.ball.y, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = COLORS.ink;
  ctx.stroke();
}

function grass(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const tall = h >= w;
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  ctx.save();
  if (!tall) {
    // Draw the same pitch lying on its side
    ctx.translate(w, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.beginPath();
  ctx.roundRect(0, 0, short, long, 48);
  ctx.clip();
  ctx.fillStyle = '#1D7A5A';
  ctx.fillRect(0, 0, short, long);
  ctx.fillStyle = 'rgba(255,255,255,.045)';
  for (let i = 0; i < 6; i += 2) ctx.fillRect(0, (i * long) / 6, short, long / 6);
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 5;
  const m = 26;
  const box = { w: short * 0.52, h: long * 0.13 };
  ctx.strokeRect(m, m, short - 2 * m, long - 2 * m);
  ctx.beginPath();
  ctx.moveTo(m, long / 2);
  ctx.lineTo(short - m, long / 2);
  ctx.moveTo(short / 2 + short * 0.14, long / 2);
  ctx.arc(short / 2, long / 2, short * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect((short - box.w) / 2, m, box.w, box.h);
  ctx.strokeRect((short - box.w) / 2, long - m - box.h, box.w, box.h);
  ctx.restore();
}
