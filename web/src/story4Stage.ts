// story4Stage.ts: the two canvases of story scene 4: the khipu (QU1001 painted with the cords of the old chapters, khipuCanvas.ts, whose cords sway in their lanes and swap places sideways while the 1000 published
// shuffles drop, or the chosen khipu in the benchmark) and the score histogram (0-1, 20 bins of 0.05): the QU1001 null beads with
// its red knot, or the same beads regrouped as the S2 scores of the evaluable khipus with the model line, the chosen red point and
// the grey 5 %-95 % band of its own shuffles. Before the scene is reached, the beads travel in from the top of the stage (the basket
// of scene 3), tied to the scroll; with reduced motion nothing travels and the 1000 shuffles land at once. The shuffles by hand
// (story4Shuffle.ts) stack in gold on top of the published beads, and the khipu shows the order of the last one.
// Publishes window.__chiqaqStage4 = {mode, shown, bins, marker, chosen, band, labelPx, done, mine} from what the last frame drew.
import type { Cord, KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { DROP_MS, NBINS, PER_BEAD, beads, dec, droppedBins, shownAt } from './story4Model';
import type { Mode4 } from './story4Model';

export interface Chosen {
  id: string;
  score: number;
  band: [number, number] | null;
  cords: Cord[];
}

export interface Stage4Data {
  modelCords: Cord[];
  modelObs: number;
  nullBins: number[];
  order: number[];
  benchBins: number[];
  lang: () => 'es' | 'en';
  labels: () => { real: string; model: string; axis: string };
}

/** The shuffles by hand: how many, how many at or above the model, their bins, and the last ones (order and statistic). */
export interface Mine {
  n: number;
  ge: number;
  bins: number[];
  perms: number[][];
  scores: number[];
}

export interface Stage4 {
  setMode(m: Mode4): void;
  setChosen(c: Chosen | null): void;
  setMine(m: Mine): void;
  shuffle(onDone: () => void): void;
  onScroll(p: number): void;
  redraw(): void;
}

interface Probe {
  mode: Mode4;
  shown: number;
  bins: number[];
  marker: number | null;
  chosen: { id: string; score: number } | null;
  band: [number, number] | null;
  labelPx: number | null;
  done: boolean;
  mine: (Mine & { beads: number }) | null;
}

declare global {
  interface Window {
    __chiqaqStage4?: Probe;
  }
}

const LABEL_PX = 16;
const REGROUP_MS = 700;
const SWAP_MS = 320;

interface Pt {
  x: number;
  y: number;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Points of one cord polyline handed to the chapter-1 painter, and the sway of its tip (CSS px, a share of the gap: never a crossing). */
const CORD_PTS = 10;
const SWAY_SHARE = 0.2;

/** The cord painter of the old chapters (khipuCanvas.ts: outlined cords in their colors, Locke knots as beads, the tie bead): one
 *  detached instance per khipu, used only through paintOn. */
const painters = new Map<string, KhipuCanvas>();
function painterFor(id: string, cords: Cord[]): KhipuCanvas {
  let p = painters.get(id);
  if (!p) {
    const view: KhipuView = { id, kh: null, status: 'not_evaluable', reason: null, cords, groups: [], score: null, null: null, rank: null, placeholder: false };
    p = new KhipuCanvas(document.createElement('div'), view, { height: 120, label: id, showReadout: false, list: false });
    painters.set(id, p);
  }
  return p;
}

const ease = (u: number): number => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;

function fit(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): { w: number; h: number } | null {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { w, h };
}

export function mountStage4(khipu: HTMLCanvasElement, hist: HTMLCanvasElement, d: Stage4Data, reduced: boolean): Stage4 {
  const kx = khipu.getContext('2d');
  const hx = hist.getContext('2d');
  const total = d.order.length;
  let mode: Mode4 = 'chance';
  let chosen: Chosen | null = null;
  let started: number | null = null; // time the drop started; -Infinity = all at once
  let regroupAt = -Infinity; // time of the last mode switch
  let prevBeads: Pt[] = [];
  let travel = reduced ? 1 : 0;
  let raf = 0;
  let onDone: (() => void) | null = null;
  const perm = new Map<number, number[]>(); // a seeded permutation of the cords per swap step
  let mine: Mine | null = null;
  let handFrom: number[] | null = null; // the cord order before the last shuffle by hand, and when it happened
  let handAt = -Infinity;
  const probe: Probe = { mode, shown: 0, bins: new Array<number>(NBINS).fill(0), marker: null, chosen: null, band: null, labelPx: null, done: false, mine: null };
  window.__chiqaqStage4 = probe;
  const css = (name: string, fb: string): string => getComputedStyle(hist).getPropertyValue(name).trim() || fb;

  const geom = (w: number, h: number) => {
    const left = 14;
    const right = 14;
    const top = 34;
    const bottom = 34;
    const pw = w - left - right;
    const ph = h - top - bottom;
    return { left, top, pw, ph, base: top + ph, bw: pw / NBINS, x: (v: number) => left + Math.max(0, Math.min(1, v)) * pw };
  };

  /** Bead centres of a histogram, bin by bin, bottom up. */
  const beadPts = (bins: number[], per: number, w: number, h: number, extra: number[] | null = null): { pts: Pt[]; r: number; pitch: number } => {
    const g = geom(w, h);
    const maxB = Math.max(1, ...bins.map((n, i) => beads(n, per) + (extra ? beads(extra[i], per) : 0)), per === PER_BEAD.chance ? 18 : 32);
    const pitch = Math.min(g.bw * 0.9, g.ph / maxB);
    const pts: Pt[] = [];
    bins.forEach((n, i) => {
      for (let k = 0; k < beads(n, per); k++) pts.push({ x: g.left + (i + 0.5) * g.bw, y: g.base - pitch * (k + 0.5) });
    });
    return { pts, r: Math.max(1.5, pitch * 0.42), pitch };
  };

  function drawHist(now: number): void {
    if (!hx) return;
    const s = fit(hist, hx);
    if (!s) return;
    const { w, h } = s;
    const g = geom(w, h);
    const ink = css('--ink', '#1f1a16');
    const muted = css('--ink-muted', '#5e554b');
    const bead = css('--s4-bead', '#5b6f86');
    const red = css('--signal', '#a3203a');
    const gold = css('--gold', '#7f5a0f');
    const lab = d.labels();
    const lang = d.lang();
    hx.font = `500 ${LABEL_PX}px ui-monospace, Consolas, monospace`;
    hx.textBaseline = 'alphabetic';

    // target state of this mode
    let bins: number[];
    let shown = 0;
    let done = false;
    let per: number = PER_BEAD.chance;
    if (mode === 'chance') {
      const ms = started === null ? -1 : started === -Infinity ? DROP_MS : now - started;
      shown = started === null ? 0 : shownAt(ms, total);
      bins = droppedBins(d.order, shown);
      done = started !== null && shown === total;
    } else {
      bins = d.benchBins;
      per = PER_BEAD.bench;
      done = true;
    }

    // the band of the chosen khipu's own shuffles (behind the beads)
    if (mode === 'bench' && chosen?.band) {
      const [lo, hi] = chosen.band;
      hx.fillStyle = css('--s4-band', 'rgba(120,120,120,0.22)');
      hx.fillRect(g.x(lo), g.top - 6, g.x(hi) - g.x(lo), g.ph + 6);
    }

    // axis and ticks
    hx.strokeStyle = muted;
    hx.lineWidth = 1.5;
    hx.beginPath();
    hx.moveTo(g.left, g.base + 1);
    hx.lineTo(g.left + g.pw, g.base + 1);
    hx.stroke();
    hx.fillStyle = muted;
    [0, 0.25, 0.5, 0.75, 1].forEach((v, i, a) => {
      hx.textAlign = i === 0 ? 'left' : i === a.length - 1 ? 'right' : 'center';
      hx.fillText(v === 0 || v === 1 ? String(v) : dec(v, lang, 2), g.x(v), g.base + 22);
    });

    // the beads: regrouped from the previous mode, or travelling in from the top (the scene 3 basket)
    const handBins = mode === 'chance' && mine && mine.n ? mine.bins : null;
    const target = beadPts(bins, per, w, h, handBins);
    const u = reduced ? 1 : ease((now - regroupAt) / REGROUP_MS);
    const pts = target.pts.map((p, i) => {
      if (travel < 1 && mode === 'chance' && started === null) return p;
      const q = prevBeads[i];
      return q && u < 1 ? { x: q.x + (p.x - q.x) * u, y: q.y + (p.y - q.y) * u } : p;
    });
    hx.fillStyle = bead;
    for (const p of pts) {
      hx.beginPath();
      hx.arc(p.x, p.y, target.r, 0, Math.PI * 2);
      hx.fill();
    }
    if (travel < 1 && mode === 'chance' && started === null) {
      // the corpus beads of the basket drop in from the top edge, in order, never leaving the stage
      const tb = beadPts(d.benchBins, PER_BEAD.bench, w, h);
      const e = ease(travel);
      hx.globalAlpha = 1 - e * 0.6;
      tb.pts.forEach((p, i) => {
        const sx = w / 2 + ((i % 19) - 9) * tb.r * 2.2;
        const sy = 8 + Math.floor(i / 19) * tb.r * 2.2;
        hx.beginPath();
        hx.arc(sx + (p.x - sx) * e, sy + (p.y - sy) * e, tb.r, 0, Math.PI * 2);
        hx.fill();
      });
      hx.globalAlpha = 1;
    }
    if (u >= 1) prevBeads = pts;
    // the shuffles by hand: gold beads stacked on top of each bin's published ones
    let handBeads = 0;
    if (handBins) {
      hx.fillStyle = gold;
      handBins.forEach((n, i) => {
        const base = beads(bins[i], per);
        for (let k = 0; k < beads(n, per); k++) {
          hx.beginPath();
          hx.arc(g.left + (i + 0.5) * g.bw, g.base - target.pitch * (base + k + 0.5), target.r, 0, Math.PI * 2);
          hx.fill();
          handBeads++;
        }
      });
    }

    let marker: number | null = null;
    if (mode === 'chance' && done) {
      marker = d.modelObs;
      const x = g.x(marker);
      hx.fillStyle = red;
      hx.beginPath();
      hx.arc(x, g.base - 7, 7, 0, Math.PI * 2);
      hx.fill();
      hx.textAlign = x > w * 0.7 ? 'right' : 'left';
      hx.fillText(`${lab.real} ${dec(marker, lang, 2)}`, x + (x > w * 0.7 ? -10 : 10), g.top - 12);
      hx.strokeStyle = red;
      hx.lineWidth = 2;
      hx.beginPath();
      hx.moveTo(x, g.top - 8);
      hx.lineTo(x, g.base - 14);
      hx.stroke();
    }
    if (mode === 'bench') {
      marker = d.modelObs;
      const x = g.x(marker);
      hx.strokeStyle = gold;
      hx.lineWidth = 3;
      hx.beginPath();
      hx.moveTo(x, g.top - 8);
      hx.lineTo(x, g.base);
      hx.stroke();
      // the model label and the chosen label sit on the top row, each on its own side of the gold line
      const right = chosen ? chosen.score >= marker : false;
      hx.fillStyle = gold;
      hx.textAlign = right ? 'right' : 'left';
      hx.fillText(lab.model, x + (right ? -6 : 6), g.top - 12);
      if (chosen) {
        const cx = g.x(chosen.score);
        hx.fillStyle = red;
        hx.beginPath();
        hx.arc(cx, g.base - 7, 7, 0, Math.PI * 2);
        hx.fill();
        const name = chosen.id.split('-')[0];
        const tw = hx.measureText(name).width;
        const lx = right ? Math.min(Math.max(cx - tw / 2, x + 6), w - 4 - tw) : Math.max(Math.min(cx - tw / 2, x - 6 - tw), 4);
        hx.textAlign = 'left';
        hx.fillText(name, lx, g.top + 8);
      }
    }
    hx.fillStyle = ink;

    probe.mode = mode;
    probe.shown = mode === 'chance' ? shown : 0;
    probe.bins = bins.slice();
    probe.marker = marker;
    probe.chosen = mode === 'bench' && chosen ? { id: chosen.id, score: chosen.score } : null;
    probe.band = mode === 'bench' && chosen?.band ? [chosen.band[0], chosen.band[1]] : null;
    probe.labelPx = LABEL_PX;
    probe.done = done && u >= 1;
    probe.mine = mine ? { n: mine.n, ge: mine.ge, bins: mine.bins.slice(), perms: mine.perms.map((o) => o.slice()), scores: mine.scores.slice(), beads: handBeads } : null;
  }

  function drawKhipu(now: number): void {
    if (!kx) return;
    const s = fit(khipu, kx);
    if (!s) return;
    const { w, h } = s;
    const cords = mode === 'bench' && chosen ? chosen.cords : d.modelCords;
    const n = cords.length;
    if (!n) return;
    const muted = css('--ink-muted', '#5e554b');
    const top = 22;
    const gap = (w - 24) / n;
    const len = h - top - 34;
    // the primary cord
    kx.strokeStyle = muted;
    kx.lineWidth = 3;
    kx.lineCap = 'round';
    kx.beginPath();
    kx.moveTo(8, top);
    kx.lineTo(w - 8, top);
    kx.stroke();
    // which slot each cord sits in now: while the shuffles drop, a new seeded permutation every SWAP_MS, eased sideways
    let from: number[] | null = null;
    let to: number[] | null = null;
    let u = 1;
    if (mode === 'chance' && started !== null && started !== -Infinity && now - started < DROP_MS) {
      const step = Math.floor((now - started) / SWAP_MS);
      const permOf = (k: number): number[] => {
        let p = perm.get(k);
        if (!p) {
          const rnd = mulberry(1549 + k);
          p = cords.map((_, i) => i);
          for (let i = p.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [p[i], p[j]] = [p[j], p[i]];
          }
          perm.set(k, p);
        }
        return p;
      };
      from = step === 0 ? cords.map((_, i) => i) : permOf(step - 1);
      to = permOf(step);
      u = ease(((now - started) % SWAP_MS) / (SWAP_MS * 0.8));
    } else if (mode === 'chance' && mine?.perms.length) {
      // the last shuffle by hand: position i holds the cord order[i], so cord j sits in the slot where it landed
      const slotsOf = (order: number[]): number[] => {
        const s = new Array<number>(order.length);
        order.forEach((j, i) => (s[j] = i));
        return s;
      };
      to = slotsOf(mine.perms[mine.perms.length - 1]);
      from = handFrom ? slotsOf(handFrom) : cords.map((_, i) => i);
      u = reduced ? 1 : ease((now - handAt) / (SWAP_MS * 0.8));
    }
    const lw = Math.max(2, Math.min(4, gap * 0.4));
    const painter = painterFor(mode === 'bench' && chosen ? chosen.id : 'QU1001', cords);
    const amp = reduced ? 0 : Math.min(6, gap * SWAY_SHARE);
    const t = now / 1000;
    const rx = new Float64Array(CORD_PTS);
    const ry = new Float64Array(CORD_PTS);
    cords.forEach((_, i) => {
      const slot = from && to ? from[i] + (to[i] - from[i]) * u : i;
      const x = 12 + gap * (slot + 0.5);
      // a gentle sway at the tip, the same law for every cord and smaller than the gap, so no two cords ever cross
      const sw = amp * Math.sin(t * 1.1 + i * 0.9);
      for (let k = 0; k < CORD_PTS; k++) {
        const f = k / (CORD_PTS - 1);
        rx[k] = x + sw * f ** 1.5;
        ry[k] = top + len * f;
      }
      painter.paintOn(kx, rx, ry, CORD_PTS, i, 1, lw);
    });
    kx.setLineDash([]);
    kx.lineCap = 'round';
    kx.fillStyle = css('--ink', '#1f1a16');
    kx.font = `600 ${LABEL_PX}px ui-monospace, Consolas, monospace`;
    kx.textAlign = 'left';
    kx.fillText(mode === 'bench' && chosen ? chosen.id : 'QU1001', 8, h - 10);
  }

  function frame(now: number): void {
    raf = 0;
    drawHist(now);
    drawKhipu(now);
    const dropping = mode === 'chance' && started !== null && started !== -Infinity && now - started <= DROP_MS + 40;
    const regrouping = !reduced && (now - regroupAt <= REGROUP_MS + 40 || now - handAt <= SWAP_MS + 40);
    if (dropping || regrouping) raf = requestAnimationFrame(frame);
    else if (probe.done && onDone) {
      const f = onDone;
      onDone = null;
      f();
    }
  }
  const kick = (): void => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const now = (): number => performance.now();

  const api: Stage4 = {
    setMode(m) {
      if (m === mode) return;
      mode = m;
      regroupAt = reduced ? -Infinity : now();
      if (reduced) {
        frame(now());
        return;
      }
      kick();
    },
    setChosen(c) {
      chosen = c;
      if (reduced) frame(now());
      else kick();
    },
    setMine(m) {
      handFrom = mine?.perms.length ? mine.perms[mine.perms.length - 1] : null;
      handAt = now();
      mine = m;
      frame(now());
      if (!reduced) kick();
    },
    shuffle(done) {
      onDone = done;
      travel = 1;
      perm.clear();
      started = reduced ? -Infinity : now();
      if (reduced) frame(now());
      else kick();
    },
    onScroll(p) {
      if (reduced || started !== null || p === travel) return;
      travel = p;
      kick();
    },
    redraw() {
      if (reduced) frame(now());
      else kick();
    },
  };
  // the khipu sways while it is on screen (its own loop: the histogram loop stops when the drop ends)
  let kraf = 0;
  let kOn = false;
  const sway = (t: number): void => {
    kraf = 0;
    drawKhipu(t);
    if (kOn && !document.hidden) kraf = requestAnimationFrame(sway);
  };
  if (!reduced && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      kOn = es.some((e) => e.isIntersecting);
      if (kOn && !kraf) kraf = requestAnimationFrame(sway);
    }).observe(khipu);
    document.addEventListener('visibilitychange', () => {
      if (kOn && !document.hidden && !kraf) kraf = requestAnimationFrame(sway);
    });
  }
  frame(now());
  return api;
}
