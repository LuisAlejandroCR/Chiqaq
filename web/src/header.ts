// header.ts: fixed top bar: brand, the progress cord (one knot per chapter), search, Real|Shuffled toggle and theme switch.
import type { KhipuView } from './types';
import { el, svg, reduced } from './util';
import { clamp01, lerp, onScroll, state as scrollState, wake } from './scroll';
import { closeState, shown, showNotEvaluable } from './states';
import { isModel } from './model';
import { LANGS, chooseLang, getLang, t } from './i18n';
import type { Key } from './i18n';
import { FLAGS, FLAG_H, FLAG_W, langButtonState } from './flags';
import { applyTheme, otherTheme, readSavedTheme, resolveTheme, saveTheme } from './theme';
import type { Theme } from './theme';

export const CHAPTERS = ['ch0', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5'].map((id, i) => ({ id, title: t(`ch${i}.title` as Key) }));

export type Mode = 'real' | 'shuffled';
export let mode: Mode = 'real';

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function initTheme(): void {
  document.documentElement.dataset.theme = resolveTheme(readSavedTheme(store()), window.matchMedia('(prefers-color-scheme: dark)').matches);
}

const ICON_ATTRS = { viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' };

/** Inline icon: a crescent moon (switch to dark) or a sun with eight rays (switch to light). */
function themeIcon(target: Theme): SVGSVGElement {
  const s = svg('svg', ICON_ATTRS);
  if (target === 'dark') {
    s.append(svg('path', { d: 'M20 14.2A8 8 0 0 1 9.8 4 8.5 8.5 0 1 0 20 14.2z' }));
  } else {
    s.append(svg('circle', { cx: 12, cy: 12, r: 4 }));
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const c = Math.cos(a);
      const n = Math.sin(a);
      s.append(svg('line', { x1: (12 + 7 * c).toFixed(2), y1: (12 + 7 * n).toFixed(2), x2: (12 + 9.5 * c).toFixed(2), y2: (12 + 9.5 * n).toFixed(2) }));
    }
  }
  return s;
}

function flagIcon(l: (typeof LANGS)[number]): SVGSVGElement {
  const s = svg('svg', { viewBox: `0 0 ${FLAG_W} ${FLAG_H}`, width: 24, height: 16, 'aria-hidden': 'true', focusable: 'false', class: 'flag' });
  for (const sh of FLAGS[l]) {
    s.append(sh.kind === 'rect' ? svg('rect', { x: sh.x, y: sh.y, width: sh.w ?? 0, height: sh.h ?? 0, fill: sh.fill }) : svg('circle', { cx: sh.x, cy: sh.y, r: sh.r ?? 0, fill: sh.fill }));
  }
  s.append(svg('rect', { x: 0.5, y: 0.5, width: FLAG_W - 1, height: FLAG_H - 1, fill: 'none', stroke: '#000', 'stroke-opacity': 0.35 }));
  return s;
}

function scrollToId(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
}

export function buildHeader(host: HTMLElement, views: KhipuView[]): void {
  const brand = el('a', 'brand', 'Chiqaq');
  brand.setAttribute('href', '#ch0');

  // ---- progress cord ----
  // A continuous cord: it fills as the page scrolls, ties a knot as each chapter is passed, and sags and swings with scroll speed.
  const prog = el('nav', 'progress');
  prog.setAttribute('aria-label', t('chapters.aria'));
  const board = svg('svg', { 'aria-hidden': 'true' });
  const baseP = svg('path', { class: 'pc-base', fill: 'none' });
  const fillP = svg('path', { class: 'pc-fill', fill: 'none' });
  board.append(baseP, fillP);
  prog.append(board);
  const stops = CHAPTERS.map((c, i) => {
    const b = el('button', 'stop');
    b.type = 'button';
    b.setAttribute('aria-label', t('chapters.stop', { i, title: c.title }));
    b.title = c.title;
    b.addEventListener('click', () => scrollToId(c.id));
    prog.append(b);
    return b;
  });
  const knots = CHAPTERS.map((_, i) => {
    const g = svg('g', { class: `pc-knot k${i}` });
    const ring = svg('circle', { class: 'pc-ring', r: 5, fill: 'none' });
    const dot = svg('circle', { class: 'pc-dot', r: 5 });
    const glyph = svg('path', { class: 'pc-glyph', d: 'M-4 -1 q4 -5 8 0 M-4 2 q4 4 8 0', fill: 'none' });
    g.append(ring, dot, glyph);
    board.append(g);
    return { g, ring, dot, glyph };
  });
  let W = 0;
  let xs: number[] = [];
  const Y = 22;
  const layout = (): void => {
    W = prog.clientWidth;
    xs = CHAPTERS.map((_, i) => ((i + 0.5) / CHAPTERS.length) * W);
    stops.forEach((b, i) => (b.style.left = `${xs[i]}px`));
    wake();
  };
  new ResizeObserver(layout).observe(prog);
  layout();
  let cf = 0; // continuous chapter position
  let sag = 0;
  let sagV = 0;
  const backOut = (t: number): number => {
    const c1 = 2.2;
    return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const sagAt = (x: number): number => sag * 4 * (x / W) * (1 - x / W);
  onScroll({
    read: () => {
      const probe = window.innerHeight * 0.4;
      const tops = CHAPTERS.map((ch) => document.getElementById(ch.id)?.getBoundingClientRect().top ?? 1e9);
      let c = 0;
      tops.forEach((t, i) => {
        if (t <= probe) c = i;
      });
      let frac = 0;
      if (c < CHAPTERS.length - 1) frac = clamp01((probe - tops[c]) / Math.max(1, tops[c + 1] - tops[c]));
      cf = c + frac;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cf = CHAPTERS.length - 1;
    },
    busy: () => Math.abs(sag) > 0.05 || Math.abs(sagV) > 0.02,
    write: () => {
      if (!W) return;
      const still = reduced();
      const target = still ? 0 : Math.max(-7, Math.min(7, scrollState.vel * 0.45));
      sagV += (target - sag) * 0.12 - sagV * 0.18;
      sag += sagV;
      if (Math.abs(sag - target) < 0.04 && Math.abs(sagV) < 0.02) {
        sag = target;
        sagV = 0;
      }
      baseP.setAttribute('d', `M0 ${Y} Q${W / 2} ${Y + 2 * sag} ${W} ${Y}`);
      const ci = Math.min(CHAPTERS.length - 1, Math.floor(cf));
      const fx = ci >= CHAPTERS.length - 1 ? xs[ci] : lerp(xs[ci], xs[ci + 1], cf - ci);
      const steps = Math.max(2, Math.ceil(fx / 24));
      let d = '';
      for (let k = 0; k <= steps; k++) {
        const x = (fx * k) / steps;
        d += `${k === 0 ? 'M' : 'L'}${x.toFixed(1)} ${(Y + sagAt(x)).toFixed(2)}`;
      }
      fillP.setAttribute('d', d);
      knots.forEach((k, i) => {
        const u = still ? (cf >= i ? 1 : 0) : clamp01((cf - (i - 0.2)) / 0.4);
        const here = Math.abs(cf - i) < 0.5;
        const scale = u <= 0 ? 1 : u >= 1 ? 1 : backOut(u);
        const r = 5 + 2 * (u > 0 ? scale : 0) + (here && u >= 1 ? 1 : 0);
        k.g.setAttribute('transform', `translate(${xs[i].toFixed(1)} ${(Y + sagAt(xs[i])).toFixed(2)})`);
        k.dot.setAttribute('r', (u > 0 ? r : 0).toFixed(2));
        k.dot.setAttribute('opacity', String(Math.min(1, u * 2)));
        k.ring.setAttribute('r', (here ? 9.5 : 5).toFixed(1));
        k.ring.setAttribute('class', `pc-ring${u > 0 || here ? ' on' : ''}`);
        k.glyph.setAttribute('opacity', String(clamp01(u * 2 - 1)));
      });
      const now = Math.round(cf);
      if (now !== current) {
        current = now;
        prog.dataset.current = String(now);
      }
    },
  });
  let current = -1;
  document.addEventListener('themechange', wake);

  // ---- controls ----
  const controls = el('div', 'controls');
  const search = el('form', 'search');
  search.setAttribute('role', 'search');
  search.addEventListener('submit', (e) => e.preventDefault());
  const input = el('input');
  input.type = 'search';
  input.placeholder = t('hsearch.placeholder');
  input.setAttribute('aria-label', t('hsearch.aria'));
  input.autocomplete = 'off';
  let hideTimer = 0;
  const msg = el('div', 'search-msg');
  msg.setAttribute('role', 'status');
  msg.hidden = true;
  search.append(input, msg);
  const sToggle = el('button', 'iconbtn search-toggle', t('hsearch.find'));
  sToggle.type = 'button';
  sToggle.setAttribute('aria-label', t('hsearch.aria'));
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
      // not an exact QU/KH code of this page: the question goes to the index search
      document.dispatchEvent(new CustomEvent('askcorpus', { detail: input.value.trim() }));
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
      msg.textContent = t('hsearch.model', { label });
    } else if (shown.has(v.id)) {
      document.dispatchEvent(new CustomEvent('selectkhipu', { detail: v.id }));
      scrollToId('ch5');
      msg.textContent = t('hsearch.shown', { label, status: t(`status.${v.status}` as Key), ph: v.placeholder ? t('hsearch.phView') : '' });
    } else {
      msg.textContent = t('hsearch.notShown', { label });
    }
    msg.hidden = false;
    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => (msg.hidden = true), 6000);
  });

  const seg = el('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', t('seg.cordOrder'));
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
  const bReal = mk(t('mode.real'), 'real');
  const bShuf = mk(t('mode.shuffled'), 'shuffled');
  bReal.setAttribute('aria-pressed', 'true');
  bShuf.setAttribute('aria-pressed', 'false');
  seg.append(bReal, bShuf);

  // theme switch: one icon button (moon to go dark, sun to go light); the new theme spreads from the button as a circle
  const themeBtn = el('button', 'iconbtn theme-btn');
  themeBtn.type = 'button';
  const activeTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const label = (): void => {
    const target = otherTheme(activeTheme());
    themeBtn.replaceChildren(themeIcon(target));
    const text = t(target === 'dark' ? 'theme.toDark.aria' : 'theme.toLight.aria');
    themeBtn.setAttribute('aria-label', text);
    themeBtn.title = text;
  };
  label();
  themeBtn.addEventListener('click', () => {
    const next = otherTheme(activeTheme());
    const b = themeBtn.getBoundingClientRect();
    applyTheme(
      next,
      { x: b.left + b.width / 2, y: b.top + b.height / 2 },
      () => {
        document.documentElement.dataset.theme = next;
        saveTheme(store(), next);
        label();
        document.dispatchEvent(new Event('themechange'));
      },
      reduced(),
    );
  });

  // language selector: two touch-sized buttons; the pick is remembered and the page rebuilds in that language
  const lang = el('div', 'seg lang');
  lang.setAttribute('role', 'group');
  lang.setAttribute('aria-label', t('lang.label'));
  LANGS.forEach((l) => {
    const st = langButtonState(l, getLang(), t(`lang.${l}` as Key));
    const b = el('button', 'flagbtn');
    b.type = 'button';
    b.lang = l;
    b.title = st.ariaLabel;
    b.setAttribute('aria-label', st.ariaLabel);
    b.setAttribute('aria-pressed', st.ariaPressed);
    b.append(flagIcon(l), el('span', 'flag-code', st.code));
    b.addEventListener('click', () => chooseLang(l));
    lang.append(b);
  });

  controls.append(search, sToggle, seg, themeBtn, lang);
  host.append(brand, prog, controls);
}
