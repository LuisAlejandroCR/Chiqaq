// story3Stage.ts: the canvas of story scene 3: three baskets that fill with one little cord per khipu of corpus.json (S1) when the
// stage comes into view, and before that the fall of the QU1001 cords from scene 2 (they shorten and drop into the baskets with the
// common lateral sweep, tied to the scroll, inside the stage only). Both run only while the canvas is at least half on screen (the
// fill clock stops when it leaves); the falling cords are clipped around the count over each basket. Reduced motion: full at once.
// Publishes window.__chiqaqStage3 = {filled, labelPx, done}, counted from the very strokes and texts of the last frame drawn.
import type { Rgb } from './types';
import { FILL_MS, basketBoxes, cordBasket, fallProgress, fallScroll, fallingCord, gridStep, reasonOf, slot } from './story3Model';
import type { Level3 } from './story3Model';

export interface Stage3 {
  setLevel(l: Level3): void;
  /** Re-reads the scroll position (the fall from scene 2 and the start of the fill). */
  onScroll(): void;
  redraw(): void;
}

interface Probe {
  filled: [number, number, number];
  labelPx: number | null;
  done: boolean;
}

declare global {
  interface Window {
    __chiqaqStage3?: Probe;
  }
}

const LABEL_PX = 16;

export function mountStage3(
  canvas: HTMLCanvasElement,
  counts: [number, number, number],
  rs: { key: string; n: number }[],
  cords: (Rgb | null)[],
  reduced: boolean,
): Stage3 {
  const ctx = canvas.getContext('2d');
  let level: Level3 = 1;
  let started: number | null = reduced ? -Infinity : null; // ms of fill run while on screen; -Infinity = drawn full at once
  let p = reduced ? 1 : 0; // scroll progress of the fall from scene 2
  let raf = 0;
  let last: number | null = null; // time of the last frame that advanced the fill clock
  /** The canvas is at least half on screen. */
  const onScreen = (): boolean => {
    const r = canvas.getBoundingClientRect();
    if (!r.height) return false;
    const v = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
    return v / r.height >= 0.5;
  };
  const probe: Probe = { filled: [0, 0, 0], labelPx: null, done: false };
  window.__chiqaqStage3 = probe;

  const css = (name: string, fb: string): string => getComputedStyle(canvas).getPropertyValue(name).trim() || fb;

  function draw(): void {
    if (!ctx) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ink = css('--ink', '#1f1a16');
    const line = css('--ink-muted', '#5e554b');
    const colors = [css('--signal', '#a3203a'), css('--s3-not', '#4f6070'), css('--gold', '#7f5a0f')];
    const reasonColors = [css('--gold', '#7f5a0f'), css('--s3-r2', '#9a6b1e'), css('--s3-r3', '#b9893a'), css('--s3-r4', '#6b4a12')];
    const boxes = basketBoxes(w, h);
    const g = gridStep(boxes[0].w, boxes[0].h, Math.max(...counts));
    const ms = started === null ? -1 : started === -Infinity ? Infinity : started;
    const filled: [number, number, number] = [0, 0, 0];
    let labelPx: number | null = null;

    // the baskets: an open U per basket
    ctx.lineWidth = 2;
    ctx.strokeStyle = line;
    for (const b of boxes) {
      ctx.beginPath();
      ctx.moveTo(b.x - 4, b.y - 2);
      ctx.lineTo(b.x - 4, b.y + b.h + 4);
      ctx.lineTo(b.x + b.w + 4, b.y + b.h + 4);
      ctx.lineTo(b.x + b.w + 4, b.y - 2);
      ctx.stroke();
    }

    // the little cords: one per khipu; a cord counts as filled only once it is drawn in its place
    const cordH = Math.max(3, g * 1.3);
    ctx.lineWidth = Math.max(1, g * 0.55);
    ctx.lineCap = 'round';
    if (started !== null) {
      for (let k = 0; k < 3; k++) {
        const n = counts[k];
        for (let i = 0; i < n; i++) {
          const f = started === -Infinity ? 1 : fallProgress(ms, i, n);
          if (f <= 0) continue;
          const s = slot(i, boxes[k], g);
          const y = f >= 1 ? s.y : -cordH + (s.y + cordH) * (1 - (1 - f) ** 3);
          ctx.strokeStyle = k === 2 && level === 2 ? reasonColors[reasonOf(i, rs) % reasonColors.length] : colors[k];
          ctx.beginPath();
          ctx.moveTo(s.x, y);
          ctx.lineTo(s.x, y + cordH);
          ctx.stroke();
          if (f >= 1) filled[k]++;
        }
      }
    } else if (cords.length) {
      // the fall from scene 2: the QU1001 cords shorten and drop into the baskets, all with the same sweep (so none cross)
      const m = cords.length;
      const gap = w / (m + 1);
      // never under the counts: the cords are clipped around the band of each figure
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      for (const b of boxes) ctx.rect(b.x + b.w / 2 - 30, b.y - 14 - LABEL_PX, 60, LABEL_PX + 10);
      ctx.clip('evenodd');
      for (let c = 0; c < m; c++) {
        const b = boxes[cordBasket(c, m, counts)];
        const fc = fallingCord(p, gap * (c + 1), { x: b.x + b.w / 2, y: b.y + b.h - 18 }, h * 0.55, 4);
        const rgb = cords[c];
        ctx.strokeStyle = rgb ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` : line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let j = 0; j <= 8; j++) {
          const u = j / 8;
          const x = fc.x + fc.sw(u);
          const y = fc.y + u * fc.len;
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // the count over each basket: what is drawn in it now
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${LABEL_PX}px ui-monospace, Consolas, monospace`;
    for (let k = 0; k < 3; k++) {
      const b = boxes[k];
      ctx.fillText(String(filled[k]), b.x + b.w / 2, b.y - 10);
      labelPx = labelPx === null ? LABEL_PX : Math.min(labelPx, LABEL_PX);
    }

    probe.filled = filled;
    probe.labelPx = labelPx;
    probe.done = started !== null && filled.every((x, k) => x === counts[k]);
  }

  function loop(now: number): void {
    raf = 0;
    const vis = onScreen();
    const running = started !== null && started !== -Infinity;
    if (running) {
      // the fill clock runs only while the canvas is at least half on screen
      if (vis && last !== null) started = Math.min(FILL_MS, (started as number) + (now - last));
      last = vis ? now : null;
    }
    draw();
    if (running && vis && (started as number) < FILL_MS) raf = requestAnimationFrame(loop);
    else if (running && vis) last = null;
  }
  const kick = (): void => {
    if (!raf) raf = requestAnimationFrame(loop);
  };

  const api: Stage3 = {
    setLevel(l) {
      level = l;
      kick();
    },
    onScroll() {
      if (started === null) {
        // the fall follows the scroll only while the canvas is at least half on screen; at its end the fill starts
        if (onScreen()) {
          const r = canvas.getBoundingClientRect();
          p = fallScroll(r.top, window.innerHeight, r.height);
          if (p >= 1) started = 0;
        }
        kick();
      } else if (!probe.done) kick();
    },
    redraw() {
      kick();
    },
  };
  draw();
  api.onScroll();
  return api;
}
