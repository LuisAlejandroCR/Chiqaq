// header.ts: fixed top bar: brand, the progress cord (one knot per chapter), search, Real|Shuffled toggle and theme switch.
import type { KhipuView } from './types';
import { el, svg, cssVar, reduced } from './util';
import { closeState, shown, showNotEvaluable, showNotFound } from './states';
import { isModel } from './model';

export const CHAPTERS = [
  { id: 'ch0', title: 'A record that hangs' },
  { id: 'ch1', title: 'The signature' },
  { id: 'ch2', title: 'The preregistration' },
  { id: 'ch3', title: 'The corpus' },
  { id: 'ch4', title: 'Chance' },
  { id: 'ch5', title: 'The five' },
];

export type Mode = 'real' | 'shuffled';
export let mode: Mode = 'real';

function safeGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function safeSet(k: string, v: string): void {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage unavailable: the choice just is not remembered */
  }
}

export function initTheme(): void {
  const saved = safeGet('chiqaq-theme');
  const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function scrollToId(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
}

export function buildHeader(host: HTMLElement, views: KhipuView[]): void {
  const brand = el('a', 'brand', 'Chiqaq');
  brand.setAttribute('href', '#ch0');

  // ---- progress cord ----
  const prog = el('nav', 'progress');
  prog.setAttribute('aria-label', 'Chapters');
  const board = svg('svg', { 'aria-hidden': 'true' });
  prog.append(board);
  const stops = CHAPTERS.map((c, i) => {
    const b = el('button', 'stop');
    b.type = 'button';
    b.setAttribute('aria-label', `Chapter ${i}: ${c.title}`);
    b.title = c.title;
    b.addEventListener('click', () => scrollToId(c.id));
    prog.append(b);
    return b;
  });
  let current = 0;
  const draw = (): void => {
    const w = prog.clientWidth;
    if (!w) return;
    board.replaceChildren();
    const y = 22;
    const xs = CHAPTERS.map((_, i) => ((i + 0.5) / CHAPTERS.length) * w);
    const line = cssVar('--line');
    const ink = cssVar('--ink');
    board.append(svg('line', { x1: 0, y1: y, x2: w, y2: y, stroke: line, 'stroke-width': 1.5 }));
    board.append(svg('line', { x1: 0, y1: y, x2: xs[current], y2: y, stroke: ink, 'stroke-width': 1.5 }));
    xs.forEach((x, i) => {
      stops[i].style.left = `${x}px`;
      if (i < current) {
        // tied knot: a simple overhand glyph
        board.append(svg('circle', { cx: x, cy: y, r: 6, fill: ink }));
        board.append(svg('path', { d: `M${x - 4} ${y - 1} q4 -5 8 0 M${x - 4} ${y + 2} q4 4 8 0`, stroke: cssVar('--bg'), 'stroke-width': 1.2, fill: 'none' }));
      } else if (i === current) {
        board.append(svg('circle', { cx: x, cy: y, r: 4.5, fill: ink }));
        board.append(svg('circle', { cx: x, cy: y, r: 9, fill: 'none', stroke: ink, 'stroke-width': 1.5 }));
      } else {
        board.append(svg('circle', { cx: x, cy: y, r: 5, fill: cssVar('--bg'), stroke: line, 'stroke-width': 2 }));
      }
    });
  };
  new ResizeObserver(draw).observe(prog);
  document.addEventListener('themechange', draw);
  let ticking = false;
  const onScroll = (): void => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const probe = window.innerHeight * 0.4;
      let c = 0;
      CHAPTERS.forEach((ch, i) => {
        const e = document.getElementById(ch.id);
        if (e && e.getBoundingClientRect().top <= probe) c = i;
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) c = CHAPTERS.length - 1;
      if (c !== current) {
        current = c;
        draw();
      }
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- controls ----
  const controls = el('div', 'controls');
  const search = el('form', 'search');
  search.setAttribute('role', 'search');
  search.addEventListener('submit', (e) => e.preventDefault());
  const input = el('input');
  input.type = 'search';
  input.placeholder = 'Search QU/KH…';
  input.setAttribute('aria-label', 'Search a QU or KH code');
  input.autocomplete = 'off';
  let hideTimer = 0;
  const msg = el('div', 'search-msg');
  msg.setAttribute('role', 'status');
  msg.hidden = true;
  search.append(input, msg);
  const sToggle = el('button', 'iconbtn search-toggle', 'Find');
  sToggle.type = 'button';
  sToggle.setAttribute('aria-label', 'Search a QU or KH code');
  sToggle.addEventListener('click', () => {
    search.classList.toggle('open');
    if (search.classList.contains('open')) input.focus();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = input.value.trim().toUpperCase();
    if (!q) return;
    const v = views.find((x) => x.id.toUpperCase() === q || (x.kh ?? '').toUpperCase() === q);
    msg.hidden = true;
    if (hideTimer) window.clearTimeout(hideTimer);
    if (!v) {
      showNotFound(input.value.trim());
      return;
    }
    closeState();
    if (v.status === 'not_evaluable') {
      showNotEvaluable(v);
      return;
    }
    const label = v.placeholder ? 'QU••••' : v.id;
    if (isModel(v)) {
      scrollToId('ch0');
      msg.textContent = `${label}: the public model, shown at the top.`;
    } else if (shown.has(v.id)) {
      document.dispatchEvent(new CustomEvent('selectkhipu', { detail: v.id }));
      scrollToId('ch5');
      msg.textContent = `${label}: ${v.status.replace('_', ' ')}.${v.placeholder ? ' PLACEHOLDER view.' : ''}`;
    } else {
      msg.textContent = `${label} is evaluable but is not among the khipus shown in this page.`;
    }
    msg.hidden = false;
    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => (msg.hidden = true), 6000);
  });

  const seg = el('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', 'Cord order');
  const mk = (label: string, m: Mode): HTMLButtonElement => {
    const b = el('button', undefined, label);
    b.type = 'button';
    b.addEventListener('click', () => {
      mode = m;
      seg.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String((i === 0) === (m === 'real'))));
      document.dispatchEvent(new CustomEvent('modechange', { detail: m }));
    });
    return b;
  };
  const bReal = mk('Real', 'real');
  const bShuf = mk('Shuffled', 'shuffled');
  bReal.setAttribute('aria-pressed', 'true');
  bShuf.setAttribute('aria-pressed', 'false');
  seg.append(bReal, bShuf);

  const themeBtn = el('button', 'iconbtn');
  themeBtn.type = 'button';
  const label = (): void => {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.textContent = dark ? 'Light' : 'Dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  };
  label();
  themeBtn.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    safeSet('chiqaq-theme', dark ? 'dark' : 'light');
    label();
    document.dispatchEvent(new Event('themechange'));
  });

  controls.append(search, sToggle, seg, themeBtn);
  host.append(brand, prog, controls);
  // the toggle is placed right after the search: Search | Real Shuffled | theme
  draw();
}
