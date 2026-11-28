// digitize.ts: how Chiqaq ranks which khipus to digitize in 3D (Amendment 3 D, table read from the served JSON) and what stays open
// (code license, OKR data license, preregistration and scripts).
import { el } from './util';
import { fixed, fmtInt, t } from './i18n';
import { absentRatio, asset, doiUrl, DOI, preregUrl, tiedAtTop, topStrata } from './methodCore';
import type { Priority } from './methodCore';
import { det, getJson, heading, srcLink, whyLine } from './methodDom';

const PRIORITY_PATH = 'amendment-3/prioridad_digitalizacion_out.json';

function rankTable(p: Priority): HTMLTableElement {
  const table = el('table', 'm-table dg-table');
  table.append(el('caption', undefined, t('d.cap', { n: 5, m: p.estratos.length })));
  const head = el('thead');
  const hr = el('tr');
  for (const h of [t('d.col'), t('d.in'), t('d.bits'), t('d.x')]) {
    const th = el('th', undefined, h);
    th.scope = 'col';
    hr.append(th);
  }
  head.append(hr);
  const body = el('tbody');
  for (const s of topStrata(p, 5)) {
    const tr = el('tr');
    const name = el('th');
    name.scope = 'row';
    // collection names are proper nouns; an English one is marked lang="en" so a Spanish page does not read it as Spanish
    if (/\b(of|the|and)\b/i.test(s.estrato)) {
      const i = el('i', 'raw', s.estrato);
      i.lang = 'en';
      name.append(i);
    } else name.textContent = s.estrato;
    tr.append(name, el('td', 'num', fmtInt(s.n_corpus)), el('td', 'num', fixed(s.eig_bits, 4)), el('td', 'num', fixed(s.eig_relativo_al_global, 1)));
    body.append(tr);
  }
  table.append(head, body);
  return table;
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
    const links = el('p', 'm-refs');
    links.append(srcLink(t('m.src.a3d'), preregUrl('amendment-3-d')), srcLink(t('d.json'), asset(PRIORITY_PATH)));
    rank.append(det(t('d.rank'), rankTable(p), el('p', undefined, t('d.tie', { k: fmtInt(tiedAtTop(p)) })), links));
  });
}
