// lane-hold.test.ts: the lane hold of story scene 2 (physics.ts holdLane): a swaying rope never leaves its lane.
// A rope pushed by a strong wind for many steps keeps every point within the limit of its anchor line.
import { describe, expect, it } from 'vitest';
import { Rope, holdLane, windAt } from '../src/physics';

describe('holdLane', () => {
  it('keeps every point of a rope in its lane under wind', () => {
    const r = new Rope(10);
    r.reset(100, 16, 25);
    let worst = 0;
    for (let s = 0; s < 600; s++) {
      r.step(windAt(s / 60, 3) * 5, 0, 0, 0);
      holdLane(r, 4);
      for (let k = 0; k < r.n; k++) worst = Math.max(worst, Math.abs(r.x[k] - r.ax));
    }
    expect(worst).toBeLessThanOrEqual(4 + 1e-9);
  });

  it('pulls a displaced rope back toward its anchor line', () => {
    const r = new Rope(10);
    r.reset(0, 0, 10);
    for (let k = 1; k < r.n; k++) r.x[k] = r.px[k] = 3;
    holdLane(r, 4);
    expect(r.x[5]).toBeLessThan(3);
  });
});
