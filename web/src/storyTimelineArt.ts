// storyTimelineArt.ts: the small drawn illustration beside each milestone of the scene 1 history timeline.
// One inline SVG of cords per milestone (wrapped cords, administrative tree, the 1549 two blocks, fading cords, decimal knots,
// a book, the repository grid). Colors come from the site tokens through CSS classes; numbers sit outside the SVG as HTML text.
import { el, svg } from './util';
import { GOALS } from './storyModel';

type Draw = (g: SVGSVGElement, fig: HTMLElement) => void;

const line = (x1: number, y1: number, x2: number, y2: number, cls = 'tla-cord') => svg('line', { x1, y1, x2, y2, class: cls });
const dot = (cx: number, cy: number, r: number, cls = 'tla-knot') => svg('circle', { cx, cy, r, class: cls });

/** A label outside the SVG (HTML text, so it keeps its real font size), placed by a class. */
function label(fig: HTMLElement, cls: string, text: string): void {
  const s = el('span', `story-tl-lab mono ${cls}`, text);
  s.setAttribute('aria-hidden', 'true');
  fig.append(s);
}

/** c. 600–1000: cords wrapped in colors, thick dashed strokes in red, gold and indigo. */
const wrapped: Draw = (g) => {
  g.append(line(6, 10, 74, 10, 'tla-main'));
  ['tla-red', 'tla-gold', 'tla-indigo', 'tla-red', 'tla-gold'].forEach((c, i) => {
    const x = 14 + i * 13;
    g.append(line(x, 10, x, 54), line(x, 14, x, 46, `tla-wrap ${c}`));
  });
};

/** 15th–16th centuries: a tree of administrative levels, 1 -> 2 -> 6 knots joined by lines. */
const tree: Draw = (g) => {
  const top = { x: 40, y: 9 };
  const mid = [{ x: 22, y: 30 }, { x: 58, y: 30 }];
  const low = [8, 22, 36, 44, 58, 72].map((x) => ({ x, y: 51 }));
  for (const m of mid) g.append(line(top.x, top.y, m.x, m.y));
  low.forEach((l, i) => g.append(line(mid[i < 3 ? 0 : 1].x, mid[0].y, l.x, l.y)));
  g.append(dot(top.x, top.y, 5, 'tla-knot tla-fill-red'));
  for (const m of mid) g.append(dot(m.x, m.y, 4, 'tla-knot tla-fill-gold'));
  for (const l of low) g.append(dot(l.x, l.y, 3.5));
};

/** 1549: the main cord with 5 gold and 5 blue cords; the two block totals of the model go below, as text. */
const huanuco: Draw = (g, fig) => {
  g.append(line(4, 8, 76, 8, 'tla-main'));
  for (let i = 0; i < 10; i++) {
    const x = 9 + i * 7 + (i >= 5 ? 4 : 0);
    g.append(line(x, 8, x, 52, `tla-cord ${i < 5 ? 'tla-gold' : 'tla-indigo'}`));
  }
  fig.classList.add('has-foot');
  const foot = el('span', 'story-tl-foot mono');
  foot.setAttribute('aria-hidden', 'true');
  foot.append(el('span', 'tla-txt-gold', String(GOALS.left)), el('span', 'tla-txt-indigo', String(GOALS.right)));
  fig.append(foot);
};

/** 1583: cords that fade from left to right. */
const fading: Draw = (g) => {
  g.append(line(4, 8, 76, 8, 'tla-main'));
  for (let i = 0; i < 7; i++) {
    const x = 10 + i * 10;
    const c = line(x, 8, x, 30 + ((i * 7) % 20));
    c.setAttribute('opacity', String(1 - i * 0.13));
    g.append(c);
  }
};

/** 1912: one cord with a row of 2 knots (x100) and a row of 4 knots (x10); the labels are HTML beside the rows. */
const decimal: Draw = (g, fig) => {
  g.append(line(18, 2, 18, 58));
  for (const y of [10, 18]) g.append(dot(18, y, 3.5, 'tla-knot tla-fill-red'));
  for (const y of [32, 39, 46, 53]) g.append(dot(18, y, 3.5, 'tla-knot tla-fill-gold'));
  g.append(line(26, 14, 32, 14, 'tla-tick'), line(26, 42, 32, 42, 'tla-tick'));
  label(fig, 'is-100', '×100');
  label(fig, 'is-10', '×10');
};

/** 1981: a book, a rectangle with lines. */
const book: Draw = (g) => {
  g.append(svg('rect', { x: 14, y: 6, width: 52, height: 48, rx: 3, class: 'tla-book' }));
  g.append(line(40, 6, 40, 54, 'tla-spine'));
  for (const y of [16, 24, 32, 40]) g.append(line(20, y, 35, y, 'tla-text'), line(45, y, 60, y, 'tla-text'));
};

/** Today: a grid of dots (the repository), one in red. */
const grid: Draw = (g) => {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) g.append(dot(12 + c * 11.2, 12 + r * 12, 3, r === 1 && c === 3 ? 'tla-knot tla-fill-red is-on' : 'tla-dot'));
  }
};

const DRAWINGS: Draw[] = [wrapped, tree, huanuco, fading, decimal, book, grid];

/** The 80 x 60 framed drawing for the milestone at index i of TIMELINE (a plain cord drawing if a milestone is added later). */
export function milestoneArt(i: number): HTMLElement {
  const fig = el('span', 'story-tl-fig');
  fig.setAttribute('aria-hidden', 'true');
  const g = svg('svg', { viewBox: '0 0 80 60', width: 80, height: 60, 'aria-hidden': 'true', focusable: 'false', class: 'story-tl-svg' });
  fig.append(g);
  (DRAWINGS[i] ?? fading)(g, fig);
  return fig;
}
