// digitize.ts: how Chiqaq ranks which khipus to digitize in 3D (Amendment 3 D, table read from the served JSON) and what stays open
// (code license, OKR data license, preregistration and scripts).
import { el } from './util';
import { fixed, fmtInt, t } from './i18n';
import { absentRatio, asset, doiUrl, DOI, isCollection, preregUrl, priorityLevels } from './methodCore';
import type { Level, Priority } from './methodCore';
import { det, getJson, heading, srcLink, whyLine } from './methodDom';

const PRIORITY_PATH = 'amendment-3/prioridad_digitalizacion_out.json';
const LEVELS_SHOWN = 5;

/** A collection name is a proper noun; an English one is marked lang="en" so a Spanish page does not read it as Spanish. */
function nameNode(name: string): Node {
  if (!/\b(of|the|and)\b/i.test(name)) return document.createTextNode(name);
  const i = el('i', 'raw', name);
  i.lang = 'en';
  return i;
}

/** Label of a level: the 20 tied absent collections are one aggregated row; any other tie lists its names and says so. */
function levelLabel(l: Level): Node[] {
  if (l.n_corpus === 0 && l.names.length > 1) return [document.createTextNode(t('d.groupAbsent', { k: fmtInt(l.names.length) }))];
  const out: Node[] = [];
  l.names.forEach((n, i) => out.push(...(i ? [document.createTextNode(' · ')] : []), nameNode(n)));
  if (l.names.length > 1) out.push(document.createTextNode(` (${t('d.tied')})`));
  return out;
}

function rankTable(levels: Level[], collections: number): HTMLTableElement {
  const table = el('table', 'm-table dg-table');
  table.append(el('caption', undefined, t('d.cap', { n: LEVELS_SHOWN, m: fmtInt(collections) })));
  const head = el('thead');
  const hr = el('tr');
  const cols = [t('d.col'), t('d.in'), t('d.bits'), t('d.x')];
  for (const h of cols) {
    const th = el('th', undefined, h);
    th.scope = 'col';
    hr.append(th);
  }
  head.append(hr);
  const body = el('tbody');
  for (const l of levels.slice(0, LEVELS_SHOWN)) {
    const tr = el('tr');
    const name = el('th');
    name.scope = 'row';
    name.append(...levelLabel(l));
    const cell = (label: string, v: string): HTMLTableCellElement => {
      const td = el('td', 'num', v);
      td.dataset.label = label; // on a phone each row is a stacked card and this names the value
      return td;
    };
    tr.append(name, cell(cols[1], fmtInt(l.n_corpus)), cell(cols[2], fixed(l.eig_bits, 4)), cell(cols[3], fixed(l.ratio, 1)));
    body.append(tr);
  }
  table.append(head, body);
  return table;
}

/** The tied collections of the top level, alphabetical, one per line. */
function absentList(l: Level): HTMLElement {
  const ul = el('ul', 'dg-absent');
  for (const n of l.names) {
    const li = el('li');
    li.append(nameNode(n));
    ul.append(li);
  }
  return det(t('d.absentList', { k: fmtInt(l.names.length) }), ul);
}

function openList(): HTMLElement {
  const ul = el('ul', 'dg-open');
  const item = (...kids: Node[]): void => {
    const li = el('li');
    li.append(...kids);
    ul.append(li);
  };
  item(el('span', undefined, t('d.open.code')), el('br'), srcLink(t('d.open.license'), asset('LICENSE.txt')));
  item(el('span', undefined, t('d.open.okr')), el('br'), srcLink(t('d.open.okrLink'), doiUrl(DOI.okr), true));
  item(el('span', undefined, t('d.open.prereg')), el('br'), srcLink('PREREGISTRO.md', preregUrl('amendment-3')));
  return ul;
}

export function buildDigitize(host: HTMLElement | null): void {
  if (!host) return;
  const lede = el('p', 'lede', `${t('d.lede')} ${t('d.ledeNo')}`);
  const rank = el('div', 'dg-rank');
  host.append(heading('h2', 'hd', t('d.title')), lede, whyLine(t('d.why')), rank, det(t('d.open'), openList()));
  void getJson<Priority>(PRIORITY_PATH).then((p) => {
    if (!p || !Array.isArray(p.estratos)) {
      rank.append(el('p', 'm-err', t('d.loadErr')));
      return;
    }
    const x = absentRatio(p);
    lede.textContent = `${t('d.lede')} ${x === null ? t('d.ledeNo') : t('d.ledeRatio', { x: fmtInt(x) })}`;
    const levels = priorityLevels(p);
    const links = el('p', 'm-refs');
    links.append(srcLink(t('m.src.a3d'), preregUrl('amendment-3-d')), srcLink(t('d.json'), asset(PRIORITY_PATH)));
    const parts: Node[] = [rankTable(levels, p.estratos.filter(isCollection).length), el('p', 'dg-note', t('d.note'))];
    if (levels[0] && levels[0].names.length > 1) parts.push(absentList(levels[0]));
    if (p.estratos.some((e) => !isCollection(e))) parts.push(el('p', 'dg-note', t('d.census')));
    rank.append(det(t('d.rank'), ...parts, links));
  });
}
