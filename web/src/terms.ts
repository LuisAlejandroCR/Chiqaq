// terms.ts: turns the first appearance of each technical term in a section into a button that opens its glossary definition in a
// native popover (keyboard: Enter opens, Esc closes and returns focus; no script is needed for the open/close itself), and builds
// the #glosario section with all the terms. Definitions live in glossary.ts, texts in i18n.ts.
import { GLOSSARY, byKey, linkLabel, linksFor } from './glossary';
import type { Term } from './glossary';
import { getLang, t } from './i18n';
import { el } from './util';

/** First appearance of a term in a section: where it is wrapped, and the words that mark it in each language. */
interface Spot {
  sec: string;
  key: string;
  es: RegExp;
  en: RegExp;
}

const SPOTS: Spot[] = [
  { sec: 'cover', key: 'khipu', es: /khipus/, en: /khipus/ },
  { sec: 'cover', key: 'preregistro', es: /preregistr/i, en: /preregistered/i },
  { sec: 'cover', key: 'firma', es: /\bfirma\b/, en: /\bsignature\b/ },
  { sec: 'cover', key: 'control-negativo', es: /controles/, en: /controls/ },
  { sec: 'reto', key: 'khipu', es: /khipu/i, en: /khipu/i },
  { sec: 'reto', key: 'cordon', es: /cuerda principal/, en: /primary cord/ },
  { sec: 'reto', key: 'colgante', es: /cuerdas colgantes/, en: /pendant cords/ },
  { sec: 'reto', key: 'bloques', es: /dos bloques/, en: /two blocks/ },
  { sec: 'reto', key: 'preregistro', es: /PREREGISTRO\.md/, en: /PREREGISTRO\.md/ },
  { sec: 'reto', key: 'qu-kh', es: /QU1001/, en: /QU1001/ },
  { sec: 'reto', key: 'visita-1549', es: /visita colonial/, en: /colonial inspection/ },
  { sec: 'reto', key: 'kfg', es: /Khipu Field Guide/, en: /Khipu Field Guide/ },
  { sec: 'reto', key: 'okr', es: /Open Khipu Repository/, en: /Open Khipu Repository/ },
  { sec: 'reto', key: 'nudo-largo', es: /Nudo largo/, en: /Long knot/ },
  { sec: 'ch0', key: 'locke', es: /Locke/, en: /Locke/ },
  { sec: 'ch0', key: 'nudo-largo', es: /nudo largo/, en: /long knot/ },
  { sec: 'ch1', key: 's1-s2', es: /grupos espaciales/, en: /Spatial groups/ },
  { sec: 'ch1', key: 'bloques', es: /bloques?\b/i, en: /blocks?\b/i },
  { sec: 'ch1', key: 'firma', es: /firma\b/i, en: /signature/i },
  { sec: 'ch2', key: 'commit', es: /commit/, en: /commit/ },
  { sec: 'ch2', key: 'preregistro', es: /PREREGISTRO\.md/, en: /PREREGISTRO\.md/ },
  { sec: 'ch2', key: 'enmienda', es: /Enmendado/, en: /Amended/ },
  { sec: 'ch2', key: 'control-negativo', es: /control negativo/, en: /negative control/ },
  { sec: 'ch3', key: 'compatible', es: /Compatibles/, en: /Compatible/ },
  { sec: 'ch3', key: 'no-evaluable', es: /no evaluables?/i, en: /not evaluable/i },
  { sec: 'ch3', key: 's1-s2', es: /S1 y S2/, en: /S1 and S2/ },
  { sec: 'ch4', key: 'control-positivo', es: /es el control/, en: /is the control/ },
  { sec: 'ch4', key: 'nulo', es: /mezclan las cuerdas/, en: /shuffle the cords/i },
  { sec: 'ch4', key: 'p-valor', es: /\bp\b(?= \d)/, en: /\bp\b(?= \d)/ },
  { sec: 'ch4', key: 'permutacion', es: /mezclas en la corrida/, en: /shuffles in the/ },
  { sec: 'ch5', key: 'comparaciones-multiples', es: /comparaciones múltiples/, en: /multiple.comparison/ },
  { sec: 'ch5', key: 'bh', es: /BH/, en: /BH/ },
  { sec: 'ch5', key: 'p-global', es: /p_global/, en: /p_global/ },
  { sec: 'ch5', key: 'control-positivo', es: /el control y/, en: /The control and/ },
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
  pop.append(linkRow(term, 'gl-links', () => pop.hidePopover()));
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

/** The #glosario section: every term with its definition and its "go deeper" links; each entry has the id g-<key>. */
export function buildGlossary(host: HTMLElement): void {
  const lang = getLang();
  host.append(el('p', 'eyebrow', t('gloss.eyebrow')));
  const h2 = el('h2', undefined, t('gloss.title'));
  h2.id = 'hg';
  host.append(h2, el('p', 'lede', t('gloss.lede', { n: GLOSSARY.length })));
  const dl = el('dl', 'gloss-list');
  for (const term of GLOSSARY) {
    const item = el('div', 'gloss-item');
    item.id = `g-${term.key}`;
    item.append(el('dt', undefined, term.name[lang]), el('dd', undefined, term[lang]));
    const dd = el('dd', 'gl-links-row');
    dd.append(linkRow(term, 'gl-links'));
    item.append(dd);
    dl.append(item);
  }
  host.append(dl);
}
