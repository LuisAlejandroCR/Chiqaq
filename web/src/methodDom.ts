// methodDom.ts: small DOM builders shared by the method, digitize and closing sections (closed details, source links, "why does it matter?").
import { el } from './util';
import { t } from './i18n';

/** A link to a source: always a 44 px target, never inline in a sentence. */
export function srcLink(label: string, href: string, external = false): HTMLAnchorElement {
  const a = el('a', 'src', label);
  a.href = href;
  if (external) {
    a.rel = 'noopener';
    a.target = '_blank';
  }
  return a;
}

/** A closed <details>: the summary is the one visible line, the rest opens on a gesture. */
export function det(summary: string, ...body: Node[]): HTMLDetailsElement {
  const d = el('details', 'm-det');
  d.append(el('summary', undefined, summary), ...body);
  return d;
}

/** "Why does it matter?" layer: shown or hidden by the global switch through [data-extra]. */
export function whyLine(text: string): HTMLParagraphElement {
  const p = el('p', 'matters');
  p.dataset.extra = '';
  p.append(el('b', 'matters-label', `${t('why.label')} `), document.createTextNode(text));
  return p;
}

/** A figure quoted from a source: the verifier requires a link to that source beside every one. */
export function fig(text: string): HTMLSpanElement {
  const s = el('span', 'fig', text);
  s.dataset.fig = '';
  return s;
}

export function heading(tag: 'h2' | 'h3', id: string, text: string): HTMLHeadingElement {
  const h = el(tag, undefined, text);
  h.id = id;
  return h;
}

export async function getJson<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(import.meta.env.BASE_URL + path);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
