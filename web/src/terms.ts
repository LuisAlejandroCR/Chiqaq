// terms.ts: turns the first appearance of each technical term in a section into a button that opens its glossary definition in a
// native popover (keyboard: Enter opens, Esc closes and returns focus; no script is needed for the open/close itself); each popover
// also links to the term in scene 5's A-Z list (#g-<key>). Definitions live in glossary.ts, texts in i18n.ts.
import { byKey, linkLabel, linksFor } from './glossary';
import type { Term } from './glossary';
import { getLang, t } from './i18n';
import type { Key } from './i18n';
import { el } from './util';

/** First appearance of a term in a section: where it is wrapped, and the words that mark it in each language. */
interface Spot {
  sec: string;
  key: string;
  es: RegExp;
  en: RegExp;
}

// 29-nov: the old chapters (cover, reto, ch0-ch5) were retired; the first appearances are now in the five scenes' prose
const SPOTS: Spot[] = [
  { sec: 'scene-1', key: 'khipu', es: /khipus/, en: /khipus/ },
  { sec: 'scene-1', key: 'firma', es: /firma/, en: /signature/ },
  { sec: 'scene-2', key: 'visita-1549', es: /visita/, en: /inspection/ },
  { sec: 'scene-2', key: 'bloques', es: /dos bloques/, en: /two-block/ },
  { sec: 'scene-3', key: 'preregistro', es: /preregistró/, en: /preregistered/ },
  { sec: 'scene-4', key: 'permutacion', es: /mezcla/, en: /shuffle/ },
  { sec: 'scene-5', key: 'control-negativo', es: /controles/, en: /controls/ },
  { sec: 'scene-5', key: 'bh', es: /BH/, en: /BH/ },
];

/** Places whose text changes while the page runs, or that are not prose: never wrapped. */
const EXCLUDE =
  'a, button, summary, h1, h2, svg, canvas, script, style, label, [popover], [aria-live], .term, .rail-bubble, .guide, .khipu-readout, .ref, .sources, .counter';

const popId = (key: string): string => `pop-${key}`;
let invoker: HTMLElement | null = null;

function linkRow(term: Term, cls: string, onNavigate?: () => void): HTMLElement {
  const lang = getLang();
  const row = el('p', cls);
  row.append(el('span', 'gl-deeper', `${t('gloss.deeper')}: `));
  linksFor(term, lang).forEach((href, i) => {
    if (i) row.append(document.createTextNode(' · '));
    const a = el('a', 'gl-link', linkLabel(href, lang));
    a.href = href;
    if (href.startsWith('https://')) {
      a.rel = 'noopener noreferrer';
      a.target = '_blank';
    } else if (onNavigate) a.addEventListener('click', onNavigate);
    row.append(a);
  });
  return row;
}

/** Places a popover next to its button, inside the viewport. */
function place(pop: HTMLElement): void {
  const b = invoker;
  if (!b) return;
  const r = b.getBoundingClientRect();
  const w = Math.min(340, window.innerWidth - 24);
  pop.style.width = `${w}px`;
  const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
  const h = pop.offsetHeight;
  const below = r.bottom + 6;
  const top = below + h > window.innerHeight - 8 && r.top - 6 - h > 8 ? r.top - 6 - h : Math.min(below, Math.max(8, window.innerHeight - h - 8));
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}

function ensurePopover(term: Term): void {
  const id = popId(term.key);
  if (document.getElementById(id)) return;
  const lang = getLang();
  const pop = el('div', 'gloss-pop');
  pop.id = id;
  pop.setAttribute('popover', 'auto');
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', term.name[lang]);
  pop.append(el('p', 'gl-name', term.name[lang]), el('p', 'gl-def', term[lang]));
  const row = linkRow(term, 'gl-links', () => pop.hidePopover());
  // the A-Z list at the foot of scene 5 ("How it was computed"); scene 5 opens its mode and the list on the click
  const az = el('a', 'gl-link', t('story5.gloss' as Key));
  az.href = `#g-${term.key}`;
  az.addEventListener('click', () => pop.hidePopover());
  row.append(document.createTextNode(' · '), az);
  pop.append(row);
  pop.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState === 'open') place(pop);
  });
  document.body.append(pop);
}

function wrapFirst(root: HTMLElement, re: RegExp, term: Term): boolean {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && !n.parentElement.closest(EXCLUDE) && n.nodeValue && re.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const node = walker.nextNode() as Text | null;
  if (!node) return false;
  const m = re.exec(node.nodeValue ?? '');
  if (!m) return false;
  const hit = node.splitText(m.index);
  hit.splitText(m[0].length);
  const b = el('button', 'term', m[0]);
  b.type = 'button';
  b.dataset.term = term.key;
  b.setAttribute('popovertarget', popId(term.key));
  b.setAttribute('aria-describedby', popId(term.key));
  b.addEventListener('click', () => (invoker = b));
  hit.replaceWith(b);
  return true;
}

/** Wraps the first appearance of each term per section. Without the Popover API the page is left as it is (the glossary stays). */
export function initTerms(): void {
  if (!('popover' in HTMLElement.prototype)) return;
  const lang = getLang();
  for (const spot of SPOTS) {
    const root = document.getElementById(spot.sec);
    const term = byKey(spot.key);
    if (!root || !term) continue;
    if (wrapFirst(root, lang === 'es' ? spot.es : spot.en, term)) ensurePopover(term);
  }
}
