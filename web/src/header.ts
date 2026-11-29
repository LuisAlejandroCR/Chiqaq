// header.ts: fixed top bar: brand, search, theme switch (with its spreading circle) and the two flag language buttons.
// The progress cord and the global "More explanation" switch were removed with the story rail (it is the only index now).
import type { KhipuView } from './types';
import { el, svg, reduced } from './util';
import { closeState, shown, showNotEvaluable } from './states';
import { isModel } from './model';
import { LANGS, chooseLang, getLang, t } from './i18n';
import type { Key } from './i18n';
import { FLAGS, FLAG_H, FLAG_W, langButtonState } from './flags';
import { applyTheme, otherTheme, readSavedTheme, resolveTheme, saveTheme } from './theme';
import type { Theme } from './theme';

export const CHAPTERS = ['ch0', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5'].map((id, i) => ({ id, title: t(`ch${i}.title` as Key) }));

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

  controls.append(search, sToggle, themeBtn, lang);
  host.append(brand, controls);
}
