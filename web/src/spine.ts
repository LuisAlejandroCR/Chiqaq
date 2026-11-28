// spine.ts: the scroll spine. The 26 cords of QU1001 stay on screen as the page scrolls: they gather in the hero, land in the six
// groups of chapter 1, tie into the seal of chapter 2, multiply into a field of threads, shuffle into chapter 4 and hang from the
// five cards of chapter 5. One fixed canvas, driven only by scroll position; it never draws a number and never invents a result.
// It paints the real cords (colors, knots) only between scenes that show the model itself; toward a placeholder or another khipu
// (chapter 4 on fixtures, the cards of chapter 5) the strands go neutral, so no real value is ever shown under a foreign label.
import { anchors } from './anchors';
import type { KhipuCanvas } from './khipuCanvas';
import { clamp01, lerp, onScroll, smooth, state } from './scroll';
import { easeIO, mulberry32, reduced } from './util';
import { guardBoxes, translateYOf } from './spineGuard';
import type { Box, Measured } from './spineGuard';

const N = 10; // points per strand (same as the physics ropes)
const SCENES = 7; // 0 hero, 1 gathered, 2 chapter 1, 3 seal, 4 field, 5 chance, 6 five
// how close to a landed scene the real chapter drawing takes over from the spine
const EPS: Record<number, number> = { 0: 0.05, 2: 0.05, 3: 0.12, 4: 0.5, 5: 0.05, 6: 0.05 };
const TOP = 0.98;
const END = 0.42;

/** Vertical offset an element still carries from its entrance (`[data-rv]` translateY), own and inherited. */
const entranceShift = (e: Element): number => {
  let ty = 0;
  for (let n: Element | null = e; n && n !== document.body; n = n.parentElement) ty += translateYOf(getComputedStyle(n).transform);
  return ty;
};
/** Rect of an anchor at its resting place, so a measurement taken during the entrance animation cannot misplace the scene. */
const restRect = (e: Element): { left: number; top: number; width: number; height: number } => {
  const r = e.getBoundingClientRect();
  return { left: r.left, top: r.top - entranceShift(e), width: r.width, height: r.height };
};

interface Buf {
  x: Float64Array;
  y: Float64Array;
}

export function initSpine(): void {
  const model = anchors.model;
  const painter = anchors.hero;
  if (!model || !painter || reduced()) return;
  const S = model.cords.length;
  const rnd = mulberry32(1549);
  const rs = Array.from({ length: S }, () => rnd());
  const canvas = document.createElement('canvas');
  canvas.className = 'spine';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const c2d: CanvasRenderingContext2D = ctx;
  let dpr = 1;
  let cw = 0;
  let ch = 0;
  const fit = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
  };
  fit();
  window.addEventListener('resize', fit);

  const mk = (): Buf => ({ x: new Float64Array(S * N), y: new Float64Array(S * N) });
  const A = mk();
  const B = mk();
  const tmp = mk();
  let heroPin = 1;
  const measurePin = (): void => {
    const sec = anchors.heroSection;
    const st = anchors.heroStage;
    if (!sec || !st) return;
    const padTop = parseFloat(getComputedStyle(sec).paddingTop) || 0;
    heroPin = Math.max(1, sec.offsetHeight - st.offsetHeight - padTop);
  };
  measurePin();
  window.addEventListener('resize', measurePin);
  if (anchors.heroSection) new ResizeObserver(measurePin).observe(anchors.heroSection);

  // ---- scenes -----------------------------------------------------------------------------
  const fromCanvas = (c: KhipuCanvas, out: Buf, map: (i: number) => number, spread: number, calm = 1): boolean => {
    const rect = c.canvas.getBoundingClientRect();
    if (!c.cordCount) return false;
    const share = new Map<number, number>();
    const seen = new Map<number, number>();
    for (let i = 0; i < S; i++) share.set(map(i), (share.get(map(i)) ?? 0) + 1);
    for (let i = 0; i < S; i++) {
      const m = map(i);
      const rope = c.ropeXY(m);
      if (!rope) return false;
      const k = seen.get(m) ?? 0;
      seen.set(m, k + 1);
      const dx = (k - ((share.get(m) ?? 1) - 1) / 2) * spread;
      for (let j = 0; j < N; j++) {
        // calm < 1 lands the strand on the idealised hanging line (a canvas that is still dropping its cords is mid-swing)
        const u = j / (N - 1);
        out.x[i * N + j] = rect.left + rope.x[0] + (rope.x[j] - rope.x[0]) * calm + dx;
        out.y[i * N + j] = rect.top + lerp(16 + u * (c.cordBottom - 16), rope.y[j], calm);
      }
    }
    return true;
  };

  const gather = (out: Buf, now: number): boolean => {
    if (!anchors.hero || !fromCanvas(anchors.hero, tmp, (i) => i, 0)) return false;
    const sum = new Map<number, { s: number; n: number }>();
    model.cords.forEach((c, i) => {
      const g = c.group_s1 ?? -1;
      const e = sum.get(g) ?? { s: 0, n: 0 };
      e.s += tmp.x[i * N];
      e.n++;
      sum.set(g, e);
    });
    for (let i = 0; i < S; i++) {
      const g = sum.get(model.cords[i].group_s1 ?? -1)!;
      const cx = g.s / g.n;
      const top = tmp.y[i * N];
      for (let j = 0; j < N; j++) {
        const u = j / (N - 1);
        out.x[i * N + j] = cx + (tmp.x[i * N + j] - cx) * 0.22 + Math.sin(now * 0.0016 + i * 0.8) * 4 * u;
        out.y[i * N + j] = top + (tmp.y[i * N + j] - top) * 0.78;
      }
    }
    return true;
  };

  const seal = (out: Buf, now: number): boolean => {
    const k = anchors.seal;
    if (!k) return false;
    const r = restRect(k);
    const x0 = r.left + r.width / 2;
    const y0 = r.top + r.height / 2;
    for (let i = 0; i < S; i++) {
      const a = i / (S - 1) - 0.5;
      for (let j = 0; j < N; j++) {
        const u = j / (N - 1);
        out.x[i * N + j] = x0 + a * 22 * (1 - u * 0.75) + Math.sin(u * 5 + i * 0.7 + now * 0.002) * 3 * u;
        out.y[i * N + j] = y0 + 6 + u * 120;
      }
    }
    return true;
  };

  const field = (out: Buf, now: number): boolean => {
    const f = anchors.field;
    if (!f) return false;
    const r = restRect(f);
    for (let i = 0; i < S; i++) {
      const x0 = r.left + ((i + 0.5) / S) * r.width;
      for (let j = 0; j < N; j++) {
        const u = j / (N - 1);
        out.x[i * N + j] = x0 + Math.sin(u * 3 + i + now * 0.0014) * 4 * u;
        out.y[i * N + j] = r.top + 6 + u * r.height * 0.86;
      }
    }
    return true;
  };

  const five = (out: Buf, now: number): boolean => {
    const cards = anchors.five;
    if (!cards.length) return false;
    const inGroup = Math.max(1, Math.round(S / cards.length));
    for (let i = 0; i < S; i++) {
      const g = Math.min(cards.length - 1, Math.floor((i * cards.length) / S));
      const r = cards[g].getBoundingClientRect();
      const k = (i % inGroup) - (inGroup - 1) / 2;
      const x0 = r.left + r.width / 2;
      for (let j = 0; j < N; j++) {
        const u = j / (N - 1);
        out.x[i * N + j] = x0 + k * 5 * u + Math.sin(u * 4 + i + now * 0.0018) * 2 * (1 - u);
        out.y[i * N + j] = r.top - 110 + u * 150;
      }
    }
    return true;
  };

  const fill = (k: number, out: Buf, now: number): boolean => {
    switch (k) {
      case 0:
        return !!anchors.hero && fromCanvas(anchors.hero, out, (i) => i, 0);
      case 1:
        return gather(out, now);
      case 2:
        return !!anchors.ch1 && fromCanvas(anchors.ch1, out, (i) => i, 0, 0.3);
      case 3:
        return seal(out, now);
      case 4:
        return field(out, now);
      case 5: {
        const c = anchors.chance;
        if (!c) return false;
        const n = c.cordCount;
        return fromCanvas(c, out, (i) => Math.min(n - 1, Math.floor((i * n) / S)), 3.2, 0.3);
      }
      default:
        return five(out, now);
    }
  };

  // a scene may carry the model's real cords only when it depicts the model itself (and the model is real data)
  const realScene = (k: number): boolean => {
    if (model.placeholder) return false;
    if (k <= 4) return true; // hero, gathered, chapter 1, seal, field: all drawn from the model
    if (k === 5) return !!anchors.chance && anchors.chance.view.id === model.id && !anchors.chance.view.placeholder;
    return false; // the five cards are other khipus (or empty slots)
  };

  // ---- progress ---------------------------------------------------------------------------
  const targetTop = (k: number): number | null => {
    const e: Element | null | undefined =
      k === 1 ? anchors.ch1?.canvas : k === 2 ? anchors.seal : k === 3 ? anchors.field : k === 4 ? anchors.chance?.canvas : anchors.fiveRow;
    if (!e) return null;
    return k === 2 || k === 3 ? restRect(e).top : e.getBoundingClientRect().top;
  };
  let s = 0;
  let alpha = 0;
  let lastDrawn = true;
  const measure = (): void => {
    const sec = anchors.heroSection;
    const t0 = sec ? clamp01(-sec.getBoundingClientRect().top / heroPin) : 0;
    if (t0 < 1) {
      s = t0;
      return;
    }
    let ss = 1;
    for (let k = 1; k <= 5; k++) {
      const top = targetTop(k);
      const t = top === null ? 1 : clamp01((state.vh * TOP - top) / (state.vh * (TOP - END)));
      if (t >= 1) ss = k + 1;
      else {
        ss = k + t;
        break;
      }
    }
    s = ss;
  };

  // text the strands pass behind: the strands of the seal-to-field and field-to-chance transitions cross chapter 3 (and 4) on a straight line
  const guardBoxesNow = (): Box[] => {
    const items: Measured[] = [];
    const seen = new Set<Element>();
    for (const host of [anchors.field?.closest('.chapter'), anchors.chance?.canvas.closest('.chapter')]) {
      if (!host) continue;
      host.querySelectorAll('h2, .eyebrow, .lede, p').forEach((e) => {
        if (seen.has(e)) return;
        seen.add(e);
        const r = e.getBoundingClientRect();
        items.push({ box: { l: r.left, t: r.top, r: r.right, b: r.bottom }, ty: entranceShift(e) });
      });
    }
    return guardBoxes(items, 3);
  };
  // the ink is erased inside every box and fades out over FADE px above and below it, so a strand sinks behind a line of text instead of being cut
  const FADE = 18;
  const erase = (boxes: Box[]): void => {
    c2d.globalCompositeOperation = 'destination-out';
    for (const q of boxes) {
      const x = Math.floor(q.l);
      const w = Math.ceil(q.r - q.l) + 1;
      const y = Math.floor(q.t);
      const h = Math.ceil(q.b - q.t) + 1;
      c2d.fillStyle = '#000';
      c2d.fillRect(x, y, w, h);
      const up = c2d.createLinearGradient(0, y - FADE, 0, y);
      up.addColorStop(0, 'rgba(0,0,0,0)');
      up.addColorStop(1, 'rgba(0,0,0,1)');
      c2d.fillStyle = up;
      c2d.fillRect(x, y - FADE, w, FADE);
      const down = c2d.createLinearGradient(0, y + h, 0, y + h + FADE);
      down.addColorStop(0, 'rgba(0,0,0,1)');
      down.addColorStop(1, 'rgba(0,0,0,0)');
      c2d.fillStyle = down;
      c2d.fillRect(x, y + h, w, FADE);
    }
    c2d.globalCompositeOperation = 'source-over';
  };

  const xs = new Float64Array(N);
  const ys = new Float64Array(N);
  const realCanvas = [
    { k: 0, c: anchors.hero },
    { k: 2, c: anchors.ch1 },
    { k: 5, c: anchors.chance },
  ];

  // the loop stays alive only while a transition is on screen and the reader scrolled within the last second
  let lastScroll = performance.now();
  window.addEventListener('scroll', () => (lastScroll = performance.now()), { passive: true });
  const clear = (): void => {
    if (!lastDrawn) return;
    c2d.setTransform(1, 0, 0, 1, 0, 0);
    c2d.clearRect(0, 0, canvas.width, canvas.height);
    lastDrawn = false;
  };

  onScroll({
    read: () => measure(),
    busy: () => alpha > 0.01 && performance.now() - lastScroll < 1000,
    write: (now) => {
      const k0 = Math.min(SCENES - 2, Math.floor(s));
      const f = s >= SCENES - 1 ? 1 : s - k0;
      // the spine is gone when a landed scene shows its own real drawing
      let a = 1;
      for (const key of Object.keys(EPS)) {
        const k = Number(key);
        a = Math.min(a, smooth(Math.abs(s - k) / EPS[k]));
      }
      alpha = a;
      for (const r of realCanvas) r.c?.setCordAlpha(1 - smooth(Math.abs(s - r.k) / EPS[r.k]));
      const card = anchors.sealCard;
      if (card) card.style.setProperty('--kp', smooth((s - 2.55) / 0.45).toFixed(3));
      if (alpha < 0.01) {
        clear();
        return;
      }
      // a scene that cannot be measured leaves nothing behind (no frozen frame over the text)
      if (!fill(k0, A, now) || !fill(k0 + 1, B, now)) {
        clear();
        return;
      }
      const real = realScene(k0) && realScene(k0 + 1);
      const bowAmp = k0 + 1 === 5 ? 120 : k0 === 0 ? 30 : 60;
      c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2d.clearRect(0, 0, cw, ch);
      lastDrawn = true;
      const width = state.vw < 720 ? 2.4 : 3;
      const copies = Math.round(clamp01(1 - Math.abs(s - 4) * 1.7) * 5);
      for (let i = 0; i < S; i++) {
        const sign = i % 2 === 0 ? 1 : -1;
        // one smooth lateral sweep per strand (not per point), so a strand bends like a dragged rope instead of squiggling
        const eS = easeIO(clamp01(f * 1.7 - 0.7 * (0.275 + 0.45 * (i / (S - 1)))));
        const sweep = Math.sin(Math.PI * eS) * bowAmp * sign * (0.35 + 0.65 * rs[i]);
        for (let j = 0; j < N; j++) {
          const u = j / (N - 1);
          const lag = 0.7 * (0.55 * u + 0.45 * (i / (S - 1)));
          const e = easeIO(clamp01(f * 1.7 - lag));
          const idx = i * N + j;
          xs[j] = lerp(A.x[idx], B.x[idx], e) + sweep * Math.pow(u, 1.4);
          ys[j] = lerp(A.y[idx], B.y[idx], e);
        }
        if (real) painter.paintOn(c2d, xs, ys, N, i, alpha, width);
        else painter.paintPlain(c2d, xs, ys, N, alpha * 0.8, width * 0.8);
        // multiplication into the field: thin ghost threads that travel with their strand
        for (let c = 1; c <= copies; c++) {
          const off = (c % 2 === 0 ? 1 : -1) * (6 + c * 5 + rs[(i + c) % S] * 8);
          c2d.globalAlpha = alpha * 0.55;
          c2d.lineWidth = 1.4;
          c2d.strokeStyle = real ? painter.cordCss(i) : painter.neutralCss;
          c2d.beginPath();
          for (let j = 0; j < N; j++) {
            const x = xs[j] + off * (0.3 + (j / (N - 1)) * 0.7);
            if (j === 0) c2d.moveTo(x, ys[j]);
            else c2d.lineTo(x, ys[j] * (1 - 0.04 * c) + ys[0] * 0.04 * c);
          }
          c2d.stroke();
        }
        c2d.globalAlpha = 1;
      }
      if (k0 === 3 || k0 === 4) erase(guardBoxesNow());
    },
  });
}
