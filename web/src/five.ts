// five.ts: chapter 5, "The five": five ranked candidates side by side, the sixth a little apart, and a reading panel with the score components.
import type { Cord, KhipuView } from './types';
import { beadStack, cordX, drawMini } from './mini';
import { mode as currentMode } from './header';
import { isModel } from './model';
import { shown } from './states';
import { countTo, el, mulberry32, reduced, shuffled, svg } from './util';

const maskId = (v: KhipuView): string => (v.placeholder ? 'QU••••' : v.id);
const maskKh = (v: KhipuView): string => (v.kh ? (v.placeholder ? 'KH••••' : v.kh) : '');

/** Drawing helper only: a row of empty cords for a slot the ranking has not filled yet. */
function silhouette(n: number): KhipuView {
  const cords: Cord[] = Array.from({ length: n }, (_, i) => ({ order: i + 1, color: null, rgb: null, value: null, group_s1: null, group_s2: null }));
  return { id: '', kh: null, status: 'not_evaluable', reason: null, cords, groups: [], score: null, null: null, rank: null, placeholder: true };
}

function whyNot(v: KhipuView): string {
  if (v.placeholder) return 'PLACEHOLDER';
  return v.status === 'compatible' ? `ranked #${v.rank ?? '?'}, below the top five` : v.status.replace('_', ' ') + ' with the rule';
}

const COMPONENTS: { key: 'sum' | 'structure' | 'color' | 'round'; label: string }[] = [
  { key: 'sum', label: 'sum' },
  { key: 'structure', label: 'structure' },
  { key: 'color', label: 'color' },
  { key: 'round', label: 'round' },
];

export function buildFive(host: HTMLElement, views: KhipuView[]): void {
  host.append(el('p', 'eyebrow', 'Chapter 5'));
  const h2 = el('h2', undefined, 'The five');
  h2.id = 'h5';
  host.append(h2);
  host.append(
    el(
      'p',
      'lede',
      'Concrete khipus an archaeologist can go and look at: the five best-ranked candidates, and the sixth, a little apart. Pick one to read its groups, its sums and the parts of its score.',
    ),
  );

  const ranked = views
    .filter((v) => v.status === 'compatible' && v.rank !== null && !isModel(v))
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const top: (KhipuView | null)[] = Array.from({ length: 5 }, (_, i) => ranked[i] ?? null);
  const sixth: KhipuView | null = ranked[5] ?? views.find((v) => v.status === 'not_compatible' && v.score !== null) ?? null;
  const anyPh = [...top, sixth].some((v) => v === null || v.placeholder);
  if (anyPh) {
    const p = el('p');
    p.append(
      el('span', 'badge', 'PLACEHOLDER'),
      el('span', 'mono note', `  ${ranked.length} of 5 slots are fed by loaded views; the rest wait for the pipeline ranking`),
    );
    host.append(p);
  }

  const row = el('div', 'five-row');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Ranked candidates');
  const cards: { btn: HTMLButtonElement; view: KhipuView | null }[] = [];
  const mkCard = (v: KhipuView | null, rankLabel: string): HTMLButtonElement => {
    const b = el('button', 'card');
    b.type = 'button';
    const art = drawMini(v ?? silhouette(9), { w: 150, h: 100, cordW: 1.5, muted: v === null });
    b.append(art.el);
    const cap = el('span', 'card-cap');
    cap.append(el('span', 'mono card-id', `${rankLabel} · ${v ? maskId(v) : 'QU••••'}`));
    cap.append(el('span', 'mono card-ph', v === null || v.placeholder ? 'PLACEHOLDER' : ' '));
    b.append(cap);
    if (v === null) {
      b.setAttribute('aria-disabled', 'true');
      b.classList.add('empty');
      b.setAttribute('aria-label', `${rankLabel}: not yet filled by the ranking (placeholder)`);
    } else {
      b.setAttribute('aria-label', `${rankLabel}: ${v.id}${v.placeholder ? ' (placeholder)' : ''}`);
      b.setAttribute('aria-pressed', 'false');
    }
    cards.push({ btn: b, view: v });
    return b;
  };
  top.forEach((v, i) => row.append(mkCard(v, `#${i + 1}`)));
  const apart = el('div', 'five-apart');
  const rule = el('span', 'apart-rule');
  rule.setAttribute('aria-hidden', 'true');
  apart.append(rule, mkCard(sixth, '#6'));
  row.append(apart);
  host.append(row);
  host.append(el('p', 'why mono', `Why not top 5: ${sixth ? whyNot(sixth) : 'PLACEHOLDER'}`));
  [...top, sixth].forEach((v) => v && shown.add(v.id));

  const panel = el('div', 'reading panel');
  panel.setAttribute('aria-live', 'polite');
  host.append(panel);

  let shuffleOn = currentMode === 'shuffled';
  let cordEls: SVGGElement[] = [];
  let bracketEls: SVGElement[] = [];
  let perm: number[] = [];
  let nCords = 0;
  let geo = { w: 0, h: 0, padX: 20 };
  const applyShuffle = (): void => {
    cordEls.forEach((g, i) => {
      const dx = shuffleOn ? cordX(perm[i], nCords, geo) - cordX(i, nCords, geo) : 0;
      g.style.transform = `translateX(${dx}px)`;
    });
    bracketEls.forEach((b) => b.classList.toggle('faint', shuffleOn));
  };
  document.addEventListener('modechange', (e) => {
    shuffleOn = (e as CustomEvent<string>).detail === 'shuffled';
    applyShuffle();
  });

  const show = (v: KhipuView): void => {
    cards.forEach((c) => {
      if (c.btn.getAttribute('aria-pressed') !== null) c.btn.setAttribute('aria-pressed', String(c.view === v));
    });
    const rd = el('div', 'rd');
    const idLine = [maskId(v), maskKh(v)].filter(Boolean).join(' / ');
    rd.append(el('p', 'mono rd-id', `${idLine}${v.placeholder ? ' · PLACEHOLDER' : ''}`));

    const body = el('div', 'rd-body');
    // ---- left: the khipu, with its groups ----
    const left = el('div', 'rd-khipu');
    const frame = el('div', 'rd-frame');
    const n = v.cords.length;
    nCords = n;
    const W = Math.max(520, n * 24 + 24);
    const H = 210;
    geo = { w: W, h: H, padX: 20 };
    const art = drawMini(v, { w: W, h: H, cordW: 3, top: 10, padX: 20 });
    perm = shuffled(
      v.cords.map((_, i) => i),
      mulberry32(1549),
    );
    cordEls = art.cords;
    const useSeg = v.groups.some((g) => g.seg === 'S2') ? 'S2' : 'S1';
    const idx = (order: number): number => v.cords.findIndex((c) => c.order === order);
    const sums: { t: SVGTextElement; value: number }[] = [];
    bracketEls = [];
    art.el.setAttribute('viewBox', `0 0 ${W} ${H + 58}`);
    const segGroups = v.groups.filter((g) => g.seg === useSeg);
    segGroups.forEach((g) => {
      if (idx(g.from) < 0 || idx(g.to) < 0) return;
      const x1 = cordX(idx(g.from), n, geo) - 8;
      const x2 = cordX(idx(g.to), n, geo) + 8;
      const y = H + 6;
      const bg = svg('g', { class: 'bk' });
      bg.append(svg('path', { d: `M${x1} ${y - 5} V${y} H${x2} V${y - 5}`, class: 'bk-line' }));
      const t = svg('text', { class: 'bk-sum', x: (x1 + x2) / 2, y: y + 24, 'text-anchor': 'middle' });
      t.textContent = g.sum === null ? 'n/a' : '0';
      if (g.sum !== null) sums.push({ t, value: g.sum });
      bg.append(t);
      art.el.append(bg);
      bracketEls.push(bg);
    });
    art.el.setAttribute('class', 'mini big');
    art.el.setAttribute('width', String(W));
    art.el.setAttribute('role', 'img');
    art.el.removeAttribute('aria-hidden');
    art.el.setAttribute('aria-label', `${maskId(v)}: ${n} cords, ${segGroups.length} ${useSeg} groups`);
    frame.append(art.el);
    left.append(frame);
    body.append(left);

    // ---- right: evaluation ----
    const right = el('div', 'rd-eval');
    right.append(el('h3', undefined, 'Evaluation'));
    const bars: { fill: HTMLElement; w: number }[] = [];
    COMPONENTS.forEach((c) => {
      const val = v.score ? v.score[c.key] : null;
      const rowEl = el('div', 'bar-row');
      const head = el('div', 'bar-head mono');
      head.append(el('span', undefined, c.label), el('span', 'bar-val', val === null ? 'n/a' : v.placeholder ? 'PLACEHOLDER' : val.toFixed(2)));
      const hollow = val === null || v.placeholder;
      const track = el('div', hollow ? 'bar-track none' : 'bar-track');
      const fill = el('div', c.key === 'sum' ? 'bar-fill gold' : 'bar-fill');
      track.append(fill);
      rowEl.append(head, track);
      right.append(rowEl);
      bars.push({ fill, w: hollow ? 0 : Math.max(0, Math.min(1, val)) });
    });
    const missing: string[] = [];
    COMPONENTS.forEach((c) => {
      if (!v.score || v.score[c.key] === null) missing.push(`${c.label} not computed`);
    });
    const empties = v.cords.filter((c) => c.value === null).length;
    if (empties) missing.push(`${empties} cord${empties === 1 ? '' : 's'} without a value`);
    if (v === sixth) right.append(el('p', 'missing', `Why not top 5: ${whyNot(v)}`));
    right.append(el('p', 'missing', `What is missing: ${missing.length ? missing.join('; ') : 'nothing flagged'}`));

    const foot = el('div', 'rd-null');
    if (v.null) {
      const bs = beadStack(v.null.bins, 150, 58, 1.9);
      foot.append(bs.el);
      const pv = el('div', 'p-lines mono');
      pv.append(
        el('span', 'pill', v.placeholder ? 'p = PLACEHOLDER' : `p = ${v.null.p}`),
        el('span', undefined, v.placeholder ? 'p_bh = PLACEHOLDER' : `p_bh = ${v.null.p_bh}`),
      );
      foot.append(pv);
    } else {
      foot.append(el('p', 'missing', 'No permutation null has been run for this khipu.'));
    }
    right.append(foot);
    body.append(right);
    rd.append(body);
    panel.replaceChildren(rd);
    applyShuffle();

    // entrance: bars grow, the sums count up to their real values
    const go = (): void => {
      bars.forEach((b) => (b.fill.style.transform = `scaleX(${b.w})`));
      sums.forEach((s) => countTo(s.t, s.value, 900));
      if (!reduced()) art.el.classList.add('pluck');
    };
    if (reduced()) go();
    else requestAnimationFrame(() => requestAnimationFrame(go));
  };

  cards.forEach((c) => {
    if (c.view) c.btn.addEventListener('click', () => show(c.view!));
  });
  document.addEventListener('selectkhipu', (e) => {
    const id = (e as CustomEvent<string>).detail;
    const hit = cards.find((c) => c.view && c.view.id.toUpperCase() === id.toUpperCase());
    if (hit?.view) show(hit.view);
  });
  const first = top.find((v) => v !== null) ?? sixth;
  if (first) show(first);
  else panel.append(el('p', 'missing', 'No ranked candidate is loaded yet.'));
}
