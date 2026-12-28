import type { PitchWorld, Runner2D } from '@/engine/views';
import { between, pick, type Rng } from '@/utils/rng';
import { clamp, worldSize } from '../multiple-object-tracking/sim';

export const PLAYER_RADIUS = 40;
export const ME = 100;
const EDGE = PLAYER_RADIUS + 22;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Free runs, passes between players and a ball that always ends at someone's feet. */
export class PitchSim {
  world: PitchWorld;
  carrier: number;
  private flight: { from: number; to: number; t: number; dur: number } | null = null;
  private nextPass = 0;
  private time = 0;
  /** Index of the defender who leaves his player at the end, for the free partner scenario. */
  private loose: number | null = null;
  private marks = new Map<number, number>();

  constructor(private r: Rng, private o: { players: number; ball: boolean; freePartner: boolean; speed: number }, aspect: number) {
    const { w, h } = worldSize(aspect);
    const bodies: Runner2D[] = [];
    const add = (id: number, team: 0 | 1 | 2, near?: Runner2D) => {
      let x = 0;
      let y = 0;
      for (let i = 0; i < 300; i++) {
        x = near ? near.x + between(r, -130, 130) : between(r, EDGE, w - EDGE);
        y = near ? near.y + between(r, -130, 130) : between(r, EDGE, h - EDGE);
        x = clamp(x, EDGE, w - EDGE);
        y = clamp(y, EDGE, h - EDGE);
        const gap = PLAYER_RADIUS * (i < 200 ? 2.5 : 2.05);
        if (bodies.every((b) => dist(b, { x, y }) > gap)) break;
      }
      const b: Runner2D = { id, x, y, vx: 0, vy: 0, r: PLAYER_RADIUS, tx: x, ty: y, team };
      bodies.push(b);
      return b;
    };

    if (o.freePartner) {
      const me = add(ME, 0);
      const mates = [0, 1, 2, 3].map((id) => add(id, 1));
      mates.forEach((m, i) => {
        const d = add(4 + i, 2, m);
        this.marks.set(d.id, m.id);
      });
      this.loose = 4 + Math.floor(r() * 4);
      this.carrier = me.id;
    } else {
      for (let i = 0; i < o.players; i++) add(i, 0);
      this.carrier = Math.floor(r() * o.players);
    }
    this.world = { w, h, bodies, ball: o.ball ? { x: 0, y: 0, visible: true } : null };
    for (const b of bodies) this.retarget(b);
    this.nextPass = between(r, 900, 1700);
    this.placeBall();
  }

  private body(id: number) {
    return this.world.bodies.find((b) => b.id === id)!;
  }

  private retarget(b: Runner2D) {
    const { w, h } = this.world;
    // Runs of a believable length instead of jumps across the whole pitch
    const a = this.r() * Math.PI * 2;
    const len = between(this.r, 180, 420);
    b.tx = clamp(b.x + Math.cos(a) * len, EDGE, w - EDGE);
    b.ty = clamp(b.y + Math.sin(a) * len, EDGE, h - EDGE);
    if (Math.hypot(b.tx - b.x, b.ty - b.y) < 120) {
      b.tx = between(this.r, EDGE, w - EDGE);
      b.ty = between(this.r, EDGE, h - EDGE);
    }
  }

  /** From this moment the loose defender goes to the ball and frees his player. */
  openSpace = false;

  step(dtMs: number) {
    const dt = dtMs / 1000;
    this.time += dtMs;
    const { bodies, w, h } = this.world;
    for (const b of bodies) {
      let pace = this.o.speed;
      const marked = this.marks.get(b.id);
      if (marked !== undefined) {
        const goal = this.openSpace && b.id === this.loose ? this.body(ME) : this.body(marked);
        // Defenders stay between their player and the centre of the pitch
        const cx = w / 2 - goal.x;
        const cy = h / 2 - goal.y;
        const l = Math.hypot(cx, cy) || 1;
        b.tx = clamp(goal.x + (cx / l) * PLAYER_RADIUS * 2.3, EDGE, w - EDGE);
        b.ty = clamp(goal.y + (cy / l) * PLAYER_RADIUS * 2.3, EDGE, h - EDGE);
        pace *= 1.35;
      } else if (b.id === ME) {
        pace *= 0.45;
      } else if (this.openSpace && this.loose !== null && this.marks.get(this.loose) === b.id) {
        this.runIntoSpace(b);
      }
      const dx = b.tx - b.x;
      const dy = b.ty - b.y;
      const d = Math.hypot(dx, dy);
      if (d < 24 && marked === undefined) this.retarget(b);
      const v = Math.min(pace, d * 4);
      const k = Math.min(1, dt * 5);
      b.vx += ((d ? (dx / d) * v : 0) - b.vx) * k;
      b.vy += ((d ? (dy / d) * v : 0) - b.vy) * k;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (let pass = 0; pass < 2; pass++) this.separate();
    for (const b of bodies) {
      b.x = clamp(b.x, b.r, w - b.r);
      b.y = clamp(b.y, b.r, h - b.r);
    }
    if (this.world.ball) this.moveBall(dtMs);
  }

  private runIntoSpace(b: Runner2D) {
    const { w, h, bodies } = this.world;
    let best = -1;
    for (const fx of [0.12, 0.5, 0.88]) {
      for (const fy of [0.1, 0.35, 0.65, 0.9]) {
        const p = { x: fx * w, y: fy * h };
        const room = Math.min(...bodies.filter((o) => o.id !== b.id).map((o) => dist(o, p))) - dist(b, p) * 0.35;
        if (room > best) {
          best = room;
          b.tx = clamp(p.x, EDGE, w - EDGE);
          b.ty = clamp(p.y, EDGE, h - EDGE);
        }
      }
    }
  }

  private separate() {
    const { bodies } = this.world;
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]!;
        const b = bodies[j]!;
        const d = dist(a, b) || 0.01;
        const min = a.r + b.r + 4;
        if (d >= min) continue;
        const px = ((b.x - a.x) / d) * (min - d) * 0.5;
        const py = ((b.y - a.y) / d) * (min - d) * 0.5;
        a.x -= px; a.y -= py; b.x += px; b.y += py;
      }
    }
  }

  private moveBall(dtMs: number) {
    if (this.flight) {
      this.flight.t += dtMs;
      if (this.flight.t >= this.flight.dur) {
        this.carrier = this.flight.to;
        this.flight = null;
        this.nextPass = this.time + between(this.r, 900, 1900);
      }
    } else if (!this.o.freePartner && this.time >= this.nextPass && !this.passesStopped) {
      const others = this.world.bodies.filter((b) => b.id !== this.carrier);
      const near = others.sort((a, b) => dist(a, this.body(this.carrier)) - dist(b, this.body(this.carrier))).slice(0, 5);
      const to = pick(this.r, near);
      const dur = Math.max(350, dist(to, this.body(this.carrier)) * 1.5);
      this.flight = { from: this.carrier, to: to.id, t: 0, dur };
    }
    this.placeBall();
  }

  passesStopped = false;
  /** The ball is at a player's feet, so "who has it" has one answer. */
  get settled() {
    const { ball, bodies } = this.world;
    if (this.flight || !ball) return !this.flight;
    const mine = dist(this.body(this.carrier), ball);
    return bodies.every((b) => b.id === this.carrier || dist(b, ball) > mine * 1.5);
  }

  private placeBall() {
    const ball = this.world.ball;
    if (!ball) return;
    const feet = (id: number) => {
      const b = this.body(id);
      const v = Math.hypot(b.vx, b.vy);
      const ux = v > 5 ? b.vx / v : 0.7;
      const uy = v > 5 ? b.vy / v : 0.7;
      return { x: b.x + ux * (b.r + 6), y: b.y + uy * (b.r + 6) };
    };
    if (!this.flight) return void Object.assign(ball, feet(this.carrier));
    const a = feet(this.flight.from);
    const b = this.body(this.flight.to);
    const k = Math.min(1, this.flight.t / this.flight.dur);
    const e = 1 - (1 - k) ** 2;
    ball.x = a.x + (b.x - a.x) * e;
    ball.y = a.y + (b.y - a.y) * e;
  }

  /** Distance from each partner to the nearest opponent, the largest first. */
  freedom() {
    const { bodies } = this.world;
    const defenders = bodies.filter((b) => b.team === 2);
    return bodies
      .filter((b) => b.team === 1)
      .map((m) => ({ id: m.id, room: Math.min(...defenders.map((d) => dist(d, m))) }))
      .sort((a, b) => b.room - a.room);
  }

  /** One partner is clearly freer than the rest. */
  get hasClearFreePartner() {
    const [first, second] = this.freedom();
    return first!.room > PLAYER_RADIUS * 5 && first!.room > second!.room * 1.6;
  }
}
