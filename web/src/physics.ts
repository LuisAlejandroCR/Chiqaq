// physics.ts: Verlet rope (points + distance constraints) with the DESIGN.md physics tokens.
export const GRAVITY = 0.35; // px/frame^2
export const DAMPING = 0.985;
export const PASSES = 3;
export const WIND = 0.04; // low-frequency noise amplitude, px/frame^2

export class Rope {
  readonly n: number;
  x: Float64Array;
  y: Float64Array;
  px: Float64Array;
  py: Float64Array;
  rest = 0; // current rest length of one segment
  ax = 0;
  ay = 0;

  constructor(n: number) {
    this.n = n;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.px = new Float64Array(n);
    this.py = new Float64Array(n);
  }

  /** Lay the rope straight below its anchor with the given segment length. */
  reset(ax: number, ay: number, seg: number): void {
    this.ax = ax;
    this.ay = ay;
    this.rest = seg;
    for (let i = 0; i < this.n; i++) {
      this.x[i] = this.px[i] = ax;
      this.y[i] = this.py[i] = ay + seg * i;
    }
  }

  step(wind: number, grabbed: number, gx: number, gy: number): void {
    const n = this.n;
    for (let i = 1; i < n; i++) {
      const vx = (this.x[i] - this.px[i]) * DAMPING;
      const vy = (this.y[i] - this.py[i]) * DAMPING;
      this.px[i] = this.x[i];
      this.py[i] = this.y[i];
      const cap = 14;
      const cvx = Math.max(-cap, Math.min(cap, vx));
      const cvy = Math.max(-cap, Math.min(cap, vy));
      this.x[i] += cvx + wind * (0.4 + (i / n) * 0.6);
      this.y[i] += cvy + GRAVITY;
    }
    for (let pass = 0; pass < PASSES; pass++) {
      this.x[0] = this.ax;
      this.y[0] = this.ay;
      if (grabbed > 0) {
        this.x[grabbed] = gx;
        this.y[grabbed] = gy;
      }
      const fwd = pass % 2 === 0;
      for (let k = 0; k < n - 1; k++) {
        const i = fwd ? k : n - 2 - k;
        this.satisfy(i, i + 1, grabbed);
      }
    }
    // soft bend limit: points two apart may not fold closer than 1.7 segments (prevents hooks)
    for (let i = 1; i < n - 2; i++) {
      const dx = this.x[i + 2] - this.x[i];
      const dy = this.y[i + 2] - this.y[i];
      const d = Math.hypot(dx, dy) || 1e-6;
      const min = this.rest * 1.7;
      if (d < min) {
        const k = ((min - d) / d) * 0.25;
        this.x[i] -= dx * k;
        this.y[i] -= dy * k;
        this.x[i + 2] += dx * k;
        this.y[i + 2] += dy * k;
      }
    }
    this.x[0] = this.ax;
    this.y[0] = this.ay;
  }

  private satisfy(a: number, b: number, grabbed: number): void {
    const dx = this.x[b] - this.x[a];
    const dy = this.y[b] - this.y[a];
    const d = Math.hypot(dx, dy) || 1e-6;
    const diff = (d - this.rest) / d;
    const aFixed = a === 0 || a === grabbed;
    const bFixed = b === grabbed;
    const wa = aFixed ? 0 : bFixed ? 1 : 0.5;
    const wb = bFixed ? 0 : aFixed ? 1 : 0.5;
    this.x[a] += dx * diff * wa;
    this.y[a] += dy * diff * wa;
    this.x[b] -= dx * diff * wb;
    this.y[b] -= dy * diff * wb;
  }

  /** Add a velocity impulse to points near (cx, cy). */
  brush(cx: number, cy: number, vx: number, vy: number, radius: number): void {
    for (let i = 1; i < this.n; i++) {
      const d = Math.hypot(this.x[i] - cx, this.y[i] - cy);
      if (d < radius) {
        const f = (1 - d / radius) * 0.45;
        this.px[i] -= vx * f;
        this.py[i] -= vy * f * 0.4;
      }
    }
  }

  /** Straight and at rest (reduced motion). */
  straighten(): void {
    this.reset(this.ax, this.ay, this.rest);
  }
}

export function windAt(t: number, i: number): number {
  return WIND * (0.6 * Math.sin(t * 0.6 + i * 0.5) + 0.4 * Math.sin(t * 0.23 + i * 1.3));
}

/** Keeps every point of a rope within lim px of its anchor line, with a soft pull back (3 % a step): the cord sways but never
 *  leaves its lane; the velocity is trimmed with the position, so the edge does not bounce. */
export function holdLane(r: Rope, lim: number): void {
  for (let k = 1; k < r.n; k++) {
    const off = r.x[k] - r.ax;
    const cl = Math.max(-lim, Math.min(lim, off * 0.97));
    r.x[k] = r.ax + cl;
    r.px[k] += cl - off;
  }
}
