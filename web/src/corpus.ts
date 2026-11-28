// corpus.ts: chapter 3, "The corpus": threads fall into three baskets (compatible, not compatible, not evaluable with reasons).
import type { KhipuView } from './types';
import { anchors } from './anchors';
import { countTo, el, reduced, svg } from './util';

const BASKETS: { key: KhipuView['status']; title: string }[] = [
  { key: 'compatible', title: 'Compatible' },
  { key: 'not_compatible', title: 'Not compatible' },
  { key: 'not_evaluable', title: 'Not evaluable' },
];
const W = 600;

export function buildCorpus(host: HTMLElement, views: KhipuView[]): void {
  host.append(el('p', 'eyebrow', 'Chapter 3'));
  const h2 = el('h2', undefined, 'The corpus');
  h2.id = 'h3';
  host.append(h2);
  const anyPh = views.some((v) => v.placeholder);
  const lede = el(
    'p',
    'lede',
    'Every khipu is read, and none is hidden. Each lands in one of three baskets, and the ones that cannot be read say why.',
  );
  host.append(lede);
  if (anyPh) {
    const b = el('span', 'badge', 'PLACEHOLDER');
    const note = el('span', 'mono', `  ${views.length} loaded views, not the corpus`);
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
    targets.push(mine.length);
    if (b.key === 'not_evaluable') {
      const ul = el('ul');
      const reasons = new Map<string, number>();
      mine.forEach((v) => reasons.set(v.reason ?? 'unknown', (reasons.get(v.reason ?? 'unknown') ?? 0) + 1));
      reasons.forEach((n, r) => ul.append(el('li', undefined, `${n} · ${r}`)));
      box.append(ul);
    }
    grid.append(box);
  });
  host.append(grid);

  // one thread per loaded view, colored with its first cord's recorded color
  const lines: { g: SVGGElement; dx: number }[] = [];
  views.forEach((v, i) => {
    const bi = BASKETS.findIndex((b) => b.key === v.status);
    const x0 = ((i + 1) / (views.length + 1)) * W;
    const x1 = ((bi + 0.5) / 3) * W;
    const g = svg('g');
    const rgb = v.cords[0]?.rgb;
    const first = rgb ? (Array.isArray(rgb[0]) ? (rgb as number[][])[0] : (rgb as number[])) : null;
    g.append(svg('line', { x1: x0, y1: 0, x2: x0, y2: 120, stroke: 'var(--ink-muted)', 'stroke-width': 4.5, opacity: 0.5, 'vector-effect': 'non-scaling-stroke' }));
    g.append(svg('line', { x1: x0, y1: 0, x2: x0, y2: 120, stroke: first ? `rgb(${first.join(',')})` : 'var(--ink-muted)', 'stroke-width': 3, 'vector-effect': 'non-scaling-stroke', 'stroke-dasharray': v.cords[0]?.value === null ? '0.1 7' : 'none' }));
    const t = svg('title');
    t.textContent = `${v.id}: ${v.status.replace('_', ' ')}`;
    g.append(t);
    threads.append(g);
    lines.push({ g, dx: x1 - x0 });
  });

  const settle = (animate: boolean): void => {
    lines.forEach(({ g, dx }, i) => {
      g.style.transition = animate ? `transform var(--t-slow) var(--ease-io) ${i * 120}ms` : 'none';
      g.style.transform = `translateX(${dx * (W > 0 ? 1 : 0)}px)`;
    });
    nums.forEach((n, i) => (animate ? countTo(n, targets[i], 900) : (n.textContent = String(targets[i]))));
  };
  if (reduced()) settle(false);
  else {
    new IntersectionObserver((es, obs) => {
      if (es.some((e) => e.isIntersecting)) {
        obs.disconnect();
        // threads are in viewBox units; scale of the svg is uniform in x, so translate in the same units
        settle(true);
      }
    }, { threshold: 0.4 }).observe(grid);
    // final values stay available to assistive tech even before the tween runs
    nums.forEach((n, i) => (n.dataset.final = String(targets[i])));
  }
}
