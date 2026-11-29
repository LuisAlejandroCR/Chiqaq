// chance.ts: chapter 4, "Chance": cords swap places, a grey-blue histogram builds bead by bead, and the real value lands as one red knot.
import type { KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { anchors } from './anchors';
import { isModel } from './model';
import { dec, easeOut, el, fmt, fmt4, fmtP, mulberry32, reduced, shuffled, svg } from './util';
import './khipu.css';
import { t } from './i18n';

const VISIBLE = 200;
const VB_W = 560;
const VB_H = 300;
const X0 = 30;
const PLOT_W = 510;
const BASE_Y = 250;
const BEAD_PITCH = 11.5;
const ROWS = 17;
const sleep = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms));

export function buildChance(host: HTMLElement, views: KhipuView[]): void {
  host.append(el('p', 'eyebrow', t('eyebrow', { n: 4 })));
  const view = views.find((v) => v.null && !v.placeholder) ?? views.find((v) => v.null) ?? null;
  const h2 = el('h2', undefined, t('chance.title'));
  h2.id = 'h4';
  if (!view || !view.null) {
    host.append(h2, el('p', 'errbox', t('chance.noNull')));
    return;
  }
  const nl = view.null;
  const control = isModel(view);
  const other = views.find((v) => v.id === view.id && v.null && v.segmentation !== view.segmentation) ?? null;
  // the control is not part of the BH family: its p_bh is the plain p and is not reported as an adjusted value
  const pText = control ? t('chance.pControl', { p: fmtP(nl.p) }) : t('chance.pBh', { p: fmtP(nl.p), bh: fmtP(nl.p_bh) });
  const total = nl.bins.reduce((a, b) => a + b, 0);
  const grid = el('div', 'chance-grid');
  const left = el('div');
  const right = el('div', 'hist');

  // ---- cords column ----
  const headParams = { id: view.id, kh: view.kh ? ' · ' + view.kh : '' };
  const heads = el('p', 'hdr-chance', t('chance.headingRecorded', headParams));
  left.append(heads);
  // the shuffle control: "Shuffle the cords" swaps the recorded order of this khipu for a fixed permutation (seed 1549) and back
  const shuffleBox = el('div', 'khipu-shuffle');
  const shuffleBtn = el('button', 'btn', t('chance.shuffle'));
  shuffleBtn.type = 'button';
  shuffleBtn.setAttribute('data-shuffle-btn', '');
  shuffleBtn.setAttribute('aria-pressed', 'false');
  shuffleBox.append(shuffleBtn, el('p', 'note', t('chance.shuffleNote', { n: fmt(nl.n) })));
  left.append(shuffleBox);
  const canvas = new KhipuCanvas(left, view, {
    height: 260,
    label: view.id,
    ariaLabel: t('chance.canvasAriaRecorded', { id: view.id, n: view.cords.length }),
    showReadout: false,
    minCell: 40,
    extraBottom: 36,
    cordWidth: 3,
  });
  anchors.chance = canvas;
  const arrows = svg('svg', { class: 'swap-arrows', 'aria-hidden': 'true' });
  const defs = svg('defs');
  const marker = svg('marker', { id: 'ah', viewBox: '0 0 8 8', refX: 4, refY: 4, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
  marker.append(svg('path', { d: 'M1 1 L7 4 L1 7 z', fill: 'var(--ink-muted)' }));
  defs.append(marker);
  arrows.append(defs);
  canvas.track.append(arrows);

  // ---- histogram column ----
  const hh = el('div', 'hist-heads');
  hh.append(
    el('p', 'hdr-chance', t('chance.chanceHead', { n: fmt(nl.n) })),
    el('p', 'hdr-signal', t('chance.signalHead', { p: view.placeholder ? 'PLACEHOLDER' : fmtP(nl.p) })),
  );
  right.append(hh);
  const chart = svg('svg', { viewBox: `0 0 ${VB_W} ${VB_H}`, role: 'img', 'aria-label': view.placeholder ? t('chance.chartPh', { n: fmt(nl.n) }) : t('chance.chart', { n: fmt(nl.n), obs: fmt4(nl.observed), ptext: pText }) });
  const nb = nl.bins.length;
  const bw = PLOT_W / nb;
  chart.append(svg('line', { class: 'axis', x1: X0, y1: BASE_Y, x2: X0 + PLOT_W, y2: BASE_Y }));
  [0, 0.25, 0.5, 0.75, 1].forEach((tk) => {
    const x = X0 + tk * PLOT_W;
    chart.append(svg('line', { class: 'axis', x1: x, y1: BASE_Y, x2: x, y2: BASE_Y + 5 }));
    const tx = svg('text', { class: 'tick', x, y: BASE_Y + 20, 'text-anchor': 'middle' });
    tx.textContent = dec(String(tk));
    chart.append(tx);
  });
  const cap = svg('text', { class: 'tick', x: X0 + PLOT_W, y: BASE_Y + 40, 'text-anchor': 'end' });
  cap.textContent = t('chance.axis');
  chart.append(cap);
  // counts are drawn as stacks of beads, one bead per `unit` shuffles (never fewer than one for a non-empty bin)
  const unit = Math.max(1, Math.ceil(Math.max(1, ...nl.bins) / ROWS));
  const beadR = Math.min(5, bw / 2 - 1.5);
  const beadY = (row: number): number => BASE_Y - 3 - beadR - row * BEAD_PITCH;
  const stacks = nl.bins.map((_, i) =>
    Array.from({ length: ROWS }, (_r, row) => {
      const c = svg('circle', { class: 'bd', cx: X0 + (i + 0.5) * bw, cy: beadY(row), r: beadR });
      chart.append(c);
      return c;
    }),
  );
  const legend = svg('text', { class: 'tick', x: X0, y: BASE_Y + 40 });
  legend.textContent = unit === 1 ? t('chance.beadOne') : t('chance.beadMany', { n: unit });
  chart.append(legend);
  const bead = svg('circle', { class: 'bead', r: beadR, cx: -10, cy: -10 });
  chart.append(bead);
  // a placeholder view carries no real position: the knot sits at the middle and says so
  const realX = view.placeholder ? X0 + PLOT_W * 0.5 : X0 + Math.min(1, Math.max(0, nl.observed)) * PLOT_W;
  const realLine = svg('line', { class: 'real-line', x1: realX, y1: 40, x2: realX, y2: BASE_Y - 8 });
  const realKnot = svg('circle', { class: 'real-knot', cx: realX, cy: BASE_Y - 8, r: 8 });
  const anchorEnd = realX > X0 + PLOT_W * 0.6;
  const realLbl = svg('text', { class: 'real-lbl', x: realX + (anchorEnd ? -12 : 12), y: 34, 'text-anchor': anchorEnd ? 'end' : 'start' });
  realLbl.textContent = view.placeholder ? t('chance.realPh') : t('chance.real', { obs: fmt4(nl.observed) });
  const realSub = svg('text', { class: 'tick', x: realX + (anchorEnd ? -12 : 12), y: 52, 'text-anchor': anchorEnd ? 'end' : 'start' });
  realSub.textContent = view.placeholder ? t('chance.pPh') : pText;
  const real = svg('g');
  real.append(realLine, realKnot, realLbl, realSub);
  real.style.opacity = '0';
  chart.append(real);
  if (view.placeholder) {
    const ph = svg('text', { class: 'ph', x: X0, y: 16 });
    ph.textContent = t('chance.phNote');
    chart.append(ph);
  }
  right.append(chart);
  const counter = el('div', 'counter mono');
  const actions = el('div', 'chance-actions');
  const play = el('button', 'btn', t('chance.replay'));
  play.type = 'button';
  const skip = el('button', 'btn', t('chance.skip'));
  skip.type = 'button';
  actions.append(play, skip, counter);
  right.append(actions);
  right.append(el('p', 'note rng-note', t('chance.rngNote')));
  grid.append(left, right);
  host.append(grid);

  const lede = el('p', 'lede', t('chance.lede'));
  grid.before(h2, lede);
  if (!view.placeholder) {
    const seg = view.segmentation ?? 'S2';
    const bits = [control ? t('chance.noteControl', { id: view.id }) : view.id, t('chance.noteSeg', { seg })];
    if (other?.null) bits.push(t('chance.noteOther', { seg: other.segmentation ?? 'S2', obs: fmt4(other.null.observed), p: fmtP(other.null.p) }));
    bits.push(t('chance.noteRun', { n: fmt(nl.n) }));
    lede.after(el('p', 'note mono', bits.join(' · ')));
  }

  // ---- state ----
  const counts = nl.bins.map(() => 0);
  const beadsIn = (i: number): number => (counts[i] > 0 ? Math.min(ROWS, Math.ceil(counts[i] / unit)) : 0);
  const setBar = (i: number): void => {
    const k = beadsIn(i);
    stacks[i].forEach((c, row) => c.classList.toggle('on', row < k));
  };
  const paint = (k: number): void => {
    counter.textContent = t('chance.counter', { k: fmt(k), total: fmt(total) });
  };
  const sequence = shuffled(
    nl.bins.flatMap((c, i) => Array<number>(c).fill(i)),
    mulberry32(1549),
  );
  const perm = shuffled(
    view.cords.map((_, i) => i),
    mulberry32(1549),
  );
  let shuffleOn = false;
  const clearArrows = (): void => {
    arrows.querySelectorAll(':scope > path').forEach((p) => p.remove());
  };
  const finish = (): void => {
    counts.forEach((_, i) => {
      counts[i] = nl.bins[i];
      setBar(i);
    });
    bead.setAttribute('cx', '-10');
    paint(total);
    canvas.setOrder(shuffleOn ? perm : null, 0);
    real.style.opacity = '1';
    realKnot.setAttribute('cy', String(BASE_Y - 8));
    clearArrows();
  };

  let token = 0;
  let started = false; // the intro replay runs once on arrival, unless the reader already acted on the chapter
  async function run(): Promise<void> {
    const my = ++token;
    counts.fill(0);
    counts.forEach((_, i) => setBar(i));
    real.style.opacity = '0';
    paint(0);
    const slot = view!.cords.map((_, i) => i);
    const rnd = mulberry32(2026);
    const n = slot.length;
    for (let k = 0; k < Math.min(VISIBLE, total); k++) {
      if (my !== token) return;
      const dur = k < 6 ? 520 : k < 40 ? 520 - ((k - 6) / 34) * 380 : 60;
      // an ordered exchange: two or three disjoint swaps of positions
      clearArrows();
      const pairs = dur > 100 ? 2 : 1;
      const used = new Set<number>();
      for (let p = 0; p < pairs; p++) {
        const a = Math.floor(rnd() * n);
        const b = Math.floor(rnd() * n);
        if (a === b || used.has(a) || used.has(b)) continue;
        used.add(a);
        used.add(b);
        const ia = slot.indexOf(a);
        const ib = slot.indexOf(b);
        [slot[ia], slot[ib]] = [slot[ib], slot[ia]];
        if (dur > 100) {
          const xa = canvas.slotX(a);
          const xb = canvas.slotX(b);
          const y = canvas.height - 6;
          const path = svg('path', { d: `M${xa} ${y} Q${(xa + xb) / 2} ${y + 30} ${xb} ${y}` });
          path.setAttribute('marker-start', 'url(#ah)');
          path.setAttribute('marker-end', 'url(#ah)');
          arrows.append(path);
          requestAnimationFrame(() => path.classList.add('on'));
        }
      }
      canvas.setOrder(slot.slice(), Math.min(dur * 0.9, 320));
      const bin = sequence[k];
      counts[bin]++;
      setBar(bin);
      bead.setAttribute('cx', String(X0 + (bin + 0.5) * bw));
      bead.setAttribute('cy', String(beadY(Math.max(0, beadsIn(bin) - 1))));
      paint(k + 1);
      await sleep(dur);
    }
    if (my !== token) return;
    clearArrows();
    canvas.setOrder(shuffleOn ? perm : null, 600);
    // fast-forward
    const from = Math.min(VISIBLE, total);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const tick = (now: number): void => {
        if (my !== token) return resolve();
        const kk = Math.min(1, (now - t0) / 1300);
        const upto = from + Math.round((total - from) * easeOut(kk));
        counts.fill(0);
        for (let j = 0; j < upto; j++) counts[sequence[j]]++;
        counts.forEach((_, i) => setBar(i));
        paint(upto);
        if (kk >= 1) return resolve();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (my !== token) return;
    // the real knot lands
    real.style.opacity = '1';
    const t1 = performance.now();
    await new Promise<void>((resolve) => {
      const tick = (now: number): void => {
        if (my !== token) return resolve();
        const k = Math.min(1, (now - t1) / 900);
        realKnot.setAttribute('cy', String(20 + (BASE_Y - 8 - 20) * easeOut(k)));
        if (k >= 1) return resolve();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (my === token) finish();
  }

  const complete = (): void => {
    token++;
    finish();
  };
  play.addEventListener('click', () => {
    if (reduced()) complete();
    else void run();
  });
  skip.addEventListener('click', () => {
    started = true;
    complete();
  });
  shuffleBtn.addEventListener('click', () => {
    started = true;
    complete(); // stops a running replay on the order in force, then moves to the other order
    shuffleOn = !shuffleOn;
    shuffleBtn.setAttribute('aria-pressed', String(shuffleOn));
    // the names follow the button: recorded order while it is off, shuffled order while it is on
    canvas.canvas.setAttribute('aria-label', t(shuffleOn ? 'chance.canvasAria' : 'chance.canvasAriaRecorded', { id: view.id, n: view.cords.length }));
    heads.textContent = shuffleOn ? t('chance.heading', headParams) : t('chance.headingRecorded', headParams);
    canvas.setOrder(shuffleOn ? perm : null, 900);
  });
  finish(); // static default is the complete version
  if (!reduced()) {
    new IntersectionObserver((es) => {
      if (!started && es.some((e) => e.isIntersecting)) {
        started = true;
        void run();
      }
    }, { threshold: 0.5 }).observe(grid);
  }
}
