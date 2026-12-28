import type { Body, FieldWorld } from '@/engine/views';
import { between, type Rng } from '@/utils/rng';

/** World area is constant, so difficulty does not depend on the screen size. */
const AREA = 1_000_000;
export const BODY_RADIUS = 46;

export function worldSize(aspect: number) {
  const a = Math.min(2.4, Math.max(1 / 2.4, aspect || 1));
  const w = Math.sqrt(AREA * a);
  return { w, h: AREA / w };
}

export function createWorld(r: Rng, count: number, speed: number, aspect: number): FieldWorld {
  const { w, h } = worldSize(aspect);
  const bodies: Body[] = [];
  let gap = BODY_RADIUS * 2.7;
  while (bodies.length < count) {
    let placed = false;
    for (let i = 0; i < 200 && !placed; i++) {
      const x = between(r, BODY_RADIUS + 8, w - BODY_RADIUS - 8);
      const y = between(r, BODY_RADIUS + 8, h - BODY_RADIUS - 8);
      if (bodies.every((b) => Math.hypot(b.x - x, b.y - y) > gap)) {
        const a = r() * Math.PI * 2;
        bodies.push({ id: bodies.length, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: BODY_RADIUS });
        placed = true;
      }
    }
    if (!placed) gap = Math.max(BODY_RADIUS * 2.05, gap * 0.95);
  }
  return { w, h, bodies };
}

/** Keeps relative positions when the phone is rotated. */
export function resizeWorld(world: { w: number; h: number; bodies: Body[] }, aspect: number) {
  const next = worldSize(aspect);
  if (Math.abs(next.w - world.w) < 1) return false;
  for (const b of world.bodies) {
    b.x = clamp((b.x / world.w) * next.w, b.r, next.w - b.r);
    b.y = clamp((b.y / world.h) * next.h, b.r, next.h - b.r);
  }
  world.w = next.w;
  world.h = next.h;
  return true;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function stepWorld(r: Rng, world: FieldWorld, dtMs: number, speed: number) {
  const dt = dtMs / 1000;
  const { bodies, w, h } = world;
  for (const b of bodies) {
    // A slight random turn makes the path impossible to predict from one glance.
    const turn = (r() - 0.5) * 2.2 * dt;
    const vx = b.vx * Math.cos(turn) - b.vy * Math.sin(turn);
    b.vy = b.vx * Math.sin(turn) + b.vy * Math.cos(turn);
    b.vx = vx;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) collide(bodies[i]!, bodies[j]!);
  }
  for (const b of bodies) {
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
    if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx); }
    if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
    if (b.y > h - b.r) { b.y = h - b.r; b.vy = -Math.abs(b.vy); }
    const v = Math.hypot(b.vx, b.vy);
    if (v < 1e-3) {
      const a = r() * Math.PI * 2;
      b.vx = Math.cos(a) * speed;
      b.vy = Math.sin(a) * speed;
    } else {
      b.vx *= speed / v;
      b.vy *= speed / v;
    }
  }
}

function collide(a: Body, b: Body) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.01;
  const min = a.r + b.r;
  if (d >= min) return;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel >= 0) return;
  a.vx += rel * nx; a.vy += rel * ny;
  b.vx -= rel * nx; b.vy -= rel * ny;
}
