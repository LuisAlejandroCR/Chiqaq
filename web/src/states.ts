// states.ts: empty states: "no khipu found", "not evaluable" result card, and the loading cord. Always plain about why, never silent.
import type { KhipuView } from './types';
import { drawMini } from './mini';
import { el, svg } from './util';

const REASONS: Record<string, string> = {
  color_missing: 'a cord has no recorded color, so the color runs cannot be read',
  no_level1_cords: 'no first-level cords were recorded',
  null_value_in_block: 'a cord inside a block has no value',
  null_value_in_candidate_stretch: 'a cord inside the candidate stretch has no value',
};

export function describeReason(reason: string | null): string {
  if (!reason) return 'no reason was recorded';
  return REASONS[reason] ?? 'the data does not allow a reading';
}

let card: HTMLElement | null = null;
let returnTo: HTMLElement | null = null;

/** Ids of the khipus the page can show in chapter 5; the search uses it to answer honestly. */
export const shown = new Set<string>();

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && card) closeState();
});

export function closeState(): void {
  card?.remove();
  card = null;
  returnTo?.focus();
  returnTo = null;
}

function open(title: string, body: Element[]): void {
  closeState();
  returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const c = el('aside', 'state-card');
  c.setAttribute('role', 'dialog');
  c.setAttribute('aria-label', title);
  const close = el('button', 'btn state-close', 'Close');
  close.type = 'button';
  close.addEventListener('click', closeState);
  c.append(...body, close);
  document.body.append(c);
  card = c;
  // moved after the key event that opened the card, so that the same Enter does not press Close
  window.setTimeout(() => close.focus(), 60);
}

/** State 1: a search that matches nothing. */
export function showNotFound(query: string): void {
  const s = svg('svg', { class: 'state-cord', viewBox: '0 0 24 120', width: 24, height: 120, 'aria-hidden': 'true' });
  s.append(svg('circle', { cx: 12, cy: 8, r: 5, class: 'ring' }));
  s.append(svg('line', { x1: 12, y1: 16, x2: 12, y2: 116, class: 'dot' }));
  const h = el('h3', undefined, `No khipu found for “${query}”`);
  const p = el('p', 'state-sub', 'Only the khipus drawn on this page can be searched. Enter a QU or KH code that appears here.');
  const wrap = el('div', 'state-body center');
  wrap.append(s, h, p);
  open(`No khipu found for ${query}`, [wrap]);
}

/** State 2: found, but it cannot be evaluated; shown, greyed, with its reason. */
export function showNotEvaluable(v: KhipuView): void {
  const head = el('p', 'mono state-head');
  const ph = v.placeholder;
  head.textContent = `${ph ? 'QU••••' : v.id}${v.kh ? ` / ${ph ? 'KH••••' : v.kh}` : ''} · NOT EVALUABLE${ph ? ' (PLACEHOLDER)' : ''}`;
  const art = drawMini(v, { w: 560, h: 150, cordW: 2, muted: true, padX: 18, top: 10 });
  art.el.setAttribute('class', 'mini state-mini');
  const reason = el('p', 'state-reason');
  const b = el('strong', undefined, 'Reason: ');
  reason.append(b, document.createTextNode(`${describeReason(v.reason)}`));
  const code = el('span', 'mono state-code', ` (${v.reason ?? 'none'})`);
  reason.append(code);
  open(`${v.id} is not evaluable`, [head, art.el, reason]);
}

/** State 3: loading. The primary cord draws itself; replaced when the data arrives. */
export function loadingCord(): { done: () => void } {
  const box = el('div', 'loading');
  box.setAttribute('role', 'status');
  const line = el('div', 'loading-cord');
  line.setAttribute('aria-hidden', 'true');
  line.append(el('span', 'loading-done'));
  box.append(line, el('p', 'mono', 'Loading corpus…'));
  document.querySelector('main')?.prepend(box);
  return {
    done: () => {
      box.classList.add('gone');
      window.setTimeout(() => box.remove(), 400);
    },
  };
}
