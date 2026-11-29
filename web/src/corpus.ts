// corpus.ts: chapter 3, "The corpus": threads fall into three baskets (compatible, not compatible, not evaluable with reasons).
import type { Corpus, KhipuView } from './types';
import { describeReason } from './states';
import { anchors } from './anchors';
import { countTo, el, fmt, reduced, svg } from './util';
import { t } from './i18n';
import { stripX } from './spineGuard';
import type { Strip } from './spineGuard';
import type { Key } from './i18n';

const BASKETS: { key: KhipuView['status']; title: string }[] = (['compatible', 'not_compatible', 'not_evaluable'] as const).map((key) => ({
  key,
  title: t(`corpus.${key}` as Key),
}));
const W = 600;

interface Thread {
  g: SVGGElement;
  ls: SVGLineElement[];
  bi: number;
  k: number;
  n: number;
  dx?: number;
}

export function buildCorpus(host: HTMLElement, views: KhipuView[], corpus: Corpus | null): void {
  host.append(el('p', 'eyebrow', t('eyebrow', { n: 3 })));
  const h2 = el('h2', undefined, t('corpus.title'));
  h2.id = 'h3';
  host.append(h2);
  const anyPh = !corpus && views.some((v) => v.placeholder);
  const lede = el('p', 'lede', t('corpus.lede'));
  host.append(lede);
  if (anyPh) {
    const b = el('span', 'badge', 'PLACEHOLDER');
    const note = el('span', 'mono', t('corpus.loadedViews', { n: views.length }));
    const wrap = el('p');
    wrap.append(b, note);
    host.append(wrap);
  }

  const threads = svg('svg', { class: 'threads', viewBox: `0 0 ${W} 140`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  host.append(threads);
  anchors.field = threads;
  const grid = el('div', 'baskets');
  const nums: HTMLElement[] = [];
  const targets: number[] = [];
  BASKETS.forEach((b) => {
    const box = el('div', 'basket');
    box.append(el('h3', undefined, b.title));
    const count = el('div', 'count num', '0');
    nums.push(count);
    box.append(count);
    const mine = views.filter((v) => v.status === b.key);
    targets.push(corpus ? totals(corpus)[b.key] : mine.length);
    if (b.key === 'not_evaluable') {
      const ul = el('ul');
      const reasons = new Map<string, number>();
      if (corpus) Object.entries(corpus.segmentations.S2.not_evaluable_reasons).forEach(([r, n]) => reasons.set(r, n));
      else mine.forEach((v) => reasons.set(v.reason ?? t('corpus.unknown'), (reasons.get(v.reason ?? t('corpus.unknown')) ?? 0) + 1));
      reasons.forEach((n, r) => {
        const li = el('li');
        li.append(el('span', 'rs-n', String(n)), el('span', 'rs-code', ` · ${r}`));
        if (corpus) li.append(el('span', 'rs-why', describeReason(r)));
        ul.append(li);
      });
      box.append(ul);
    }
    grid.append(box);
  });
  host.append(grid);

  // one thread per loaded view (or per record of the real corpus), colored with its first cord's recorded color. A thread belongs to
  // the basket its status names and never leaves that basket's horizontal strip, before, during and after its fall (see place()).
  const lines: Thread[] = [];
  const perBasket = [0, 0, 0];
  const addThread = (bi: number, k: number, n: number, ls: SVGLineElement[], g: SVGGElement): void => {
    g.dataset.basket = String(bi);
    threads.append(g);
    lines.push({ g, ls, bi, k, n });
  };
  if (corpus) {
    // the real corpus: one thread per record, in the basket its count says; individual records are not identified here
    BASKETS.forEach((b, bi) => {
      for (let k = 0; k < targets[bi]; k++) {
        const g = svg('g');
        const ln = svg('line', {
          x1: 0, y1: 0, x2: 0, y2: 120, class: b.key === 'not_evaluable' ? 'th dotted' : 'th', 'stroke-width': 1.4, 'vector-effect': 'non-scaling-stroke',
        });
        g.append(ln);
        addThread(bi, k, targets[bi], [ln], g);
      }
    });
  } else {
    views.forEach((v) => {
      const bi = BASKETS.findIndex((b) => b.key === v.status);
      perBasket[bi]++;
    });
    const seen = [0, 0, 0];
    views.forEach((v) => {
      const bi = BASKETS.findIndex((b) => b.key === v.status);
      const g = svg('g');
      const rgb = v.cords[0]?.rgb;
      const first = rgb ? (Array.isArray(rgb[0]) ? (rgb as number[][])[0] : (rgb as number[])) : null;
      const back = svg('line', { x1: 0, y1: 0, x2: 0, y2: 120, stroke: 'var(--ink-muted)', 'stroke-width': 4.5, opacity: 0.5, 'vector-effect': 'non-scaling-stroke' });
      const front = svg('line', { x1: 0, y1: 0, x2: 0, y2: 120, stroke: first ? `rgb(${first.join(',')})` : 'var(--ink-muted)', 'stroke-width': 3, 'vector-effect': 'non-scaling-stroke', 'stroke-dasharray': v.cords[0]?.value === null ? '0.1 7' : 'none' });
      g.append(back, front);
      const tt = svg('title');
      tt.textContent = t('corpus.threadTitle', { id: v.id, status: t(`status.${v.status}` as Key) });
      g.append(tt);
      addThread(bi, seen[bi]++, perBasket[bi], [back, front], g);
    });
  }
  if (corpus) {
    const a = corpus.segmentations.S1;
    const b = corpus.segmentations.S2;
    const same = a.compatible === b.compatible && a.not_compatible === b.not_compatible && a.not_evaluable === b.not_evaluable;
    host.append(
      el(
        'p',
        'note mono',
        t('corpus.recordsRead', { n: fmt(corpus.records) }) +
          (same ? t('corpus.same') : t('corpus.differs', { a: a.compatible, b: a.not_compatible, c: a.not_evaluable })),
      ),
    );
  }

  // Geometry is read from the layout (basket strips against the band), which a [data-rv] entrance cannot move sideways. Each thread
  // starts hanging in its own strip and settles toward the middle of it while it drops to full length: nothing crosses into another basket.
  let settled = false;
  const place = (): void => {
    const band = threads.getBoundingClientRect();
    if (band.width < 1) return;
    const strips: Strip[] = Array.from(grid.children).map((c) => {
      const r = c.getBoundingClientRect();
      return { l: r.left - band.left, r: r.right - band.left };
    });
    lines.forEach((th) => {
      const f = (th.k + 0.5) / Math.max(1, th.n);
      const x0 = stripX(strips[th.bi], f, 0.03, band.width, W);
      const dx = stripX(strips[th.bi], f, 0.14, band.width, W) - x0;
      th.ls.forEach((l) => {
        l.setAttribute('x1', String(x0));
        l.setAttribute('x2', String(x0));
      });
      th.dx = dx;
      if (settled) {
        th.g.style.transition = 'none';
        th.g.style.transform = `translateX(${dx}px)`;
      }
    });
  };
  const settle = (animate: boolean): void => {
    settled = true;
    lines.forEach((th, i) => {
      th.g.style.transition = animate ? `transform var(--t-slow) var(--ease-io) ${Math.min(i, 40) * (corpus ? 14 : 120)}ms` : 'none';
      th.g.style.transform = `translateX(${th.dx ?? 0}px)`;
    });
    nums.forEach((n, i) => (animate ? countTo(n, targets[i], 900) : (n.textContent = String(targets[i]))));
  };
  new ResizeObserver(place).observe(grid);
  place();
  if (reduced()) settle(false);
  else {
    lines.forEach((th) => (th.g.style.transform = 'scaleY(0.4)'));
    new IntersectionObserver((es, obs) => {
      if (es.some((e) => e.isIntersecting)) {
        obs.disconnect();
        settle(true);
      }
    }, { threshold: 0.4 }).observe(grid);
    // final values stay available to assistive tech even before the tween runs
    nums.forEach((n, i) => (n.dataset.final = String(targets[i])));
  }
}

/** Basket counts of the corpus. S1 and S2 agree on the real run; if a later run differed, the S2 numbers (the default segmentation) show. */
function totals(c: Corpus): Record<KhipuView['status'], number> {
  const s = c.segmentations.S2;
  return { compatible: s.compatible, not_compatible: s.not_compatible, not_evaluable: s.not_evaluable };
}
