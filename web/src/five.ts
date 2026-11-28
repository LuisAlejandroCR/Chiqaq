// five.ts: chapter 5, "The five": five ranked candidates side by side, the sixth a little apart, and a reading panel with the score components.
import type { Corpus, Cord, KhipuView } from './types';
import { beadStack, cordX, drawMini } from './mini';
import { mode as currentMode } from './header';
import { isModel } from './model';
import { shown } from './states';
import { anchors } from './anchors';
import { buildVerdict } from './verdict';
import { clamp01, onScroll, smooth, state as scr, wake } from './scroll';
import { countTo, easeIO, easeOut, el, fixed, fmtP, mulberry32, reduced, shuffled, svg } from './util';
import { t } from './i18n';
import type { Key } from './i18n';

const maskId = (v: KhipuView): string => (v.placeholder ? 'QU••••' : v.id);
const maskKh = (v: KhipuView): string => (v.kh ? (v.placeholder ? 'KH••••' : v.kh) : '');

/** Drawing helper only: a row of empty cords for a slot the ranking has not filled yet. */
function silhouette(n: number): KhipuView {
  const cords: Cord[] = Array.from({ length: n }, (_, i) => ({ order: i + 1, color: null, rgb: null, value: null, group_s1: null, group_s2: null }));
  return { id: '', kh: null, status: 'not_evaluable', reason: null, cords, groups: [], score: null, null: null, rank: null, placeholder: true };
}

function whyNot(v: KhipuView): string {
  if (v.placeholder) return 'PLACEHOLDER';
  return v.status === 'compatible' ? t('five.whyRanked', { rank: v.rank ?? '?' }) : t('five.whyRule', { status: t(`status.${v.status}` as Key) });
}

const COMPONENTS: { key: 'sum' | 'structure' | 'color' | 'round'; label: string }[] = (['sum', 'structure', 'color', 'round'] as const).map((key) => ({
  key,
  label: t(`five.comp.${key}` as Key),
}));

export function buildFive(host: HTMLElement, views: KhipuView[], corpus: Corpus | null): void {
  host.append(el('p', 'eyebrow', t('eyebrow', { n: 5 })));
  const h2 = el('h2', undefined, t('five.title'));
  h2.id = 'h5';
  host.append(h2);
  const ranked = views
    .filter((v) => v.status === 'compatible' && v.rank !== null && !isModel(v))
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  // the real run can leave the ranking empty: nothing passes the gate, and the chapter says so instead of showing candidates
  const empty = !!corpus && ranked.length === 0;
  const control = empty ? (views.find((v) => isModel(v) && v.segmentation !== 'S1' && v.null) ?? views.find((v) => isModel(v)) ?? null) : null;
  const refCards: { btn: HTMLButtonElement; view: KhipuView }[] = [];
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
      b.setAttribute('aria-label', t('five.cardEmptyAria', { rank: rankLabel }));
    } else {
      b.setAttribute('aria-label', t('five.cardAria', { rank: rankLabel, id: v.id, ph: v.placeholder ? t('five.cardPh') : '' }));
      b.setAttribute('aria-pressed', 'false');
    }
    cards.push({ btn: b, view: v });
    return b;
  };
  let row: HTMLElement;
  let sixth: KhipuView | null = null;
  if (empty && corpus) {
    host.append(el('p', 'lede', t('five.ledeEmpty')));
    row = buildVerdict(host, corpus, control, refCards);
    anchors.fiveRow = row;
    if (control) shown.add(control.id);
  } else {
    host.append(el('p', 'lede', t('five.ledeRanked')));
    const top: (KhipuView | null)[] = Array.from({ length: 5 }, (_, i) => ranked[i] ?? null);
    sixth = ranked[5] ?? views.find((v) => v.status === 'not_compatible' && v.score !== null) ?? null;
    const anyPh = [...top, sixth].some((v) => v === null || v.placeholder);
    if (anyPh) {
      const p = el('p');
      p.append(
        el('span', 'badge', 'PLACEHOLDER'),
        el('span', 'mono note', t('five.phSlots', { n: ranked.length })),
      );
      host.append(p);
    }
    row = el('div', 'five-row');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', t('five.rowAria'));
    top.forEach((v, i) => row.append(mkCard(v, `#${i + 1}`)));
    const apart = el('div', 'five-apart');
    const rule = el('span', 'apart-rule');
    rule.setAttribute('aria-hidden', 'true');
    apart.append(rule, mkCard(sixth, '#6'));
    row.append(apart);
    host.append(row);
    anchors.fiveRow = row;
    anchors.five = cards.map((c) => c.btn);
    host.append(el('p', 'why mono', t('five.whyNot', { why: sixth ? whyNot(sixth) : 'PLACEHOLDER' })));
    [...top, sixth].forEach((v) => v && shown.add(v.id));
  }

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

  const show = (v: KhipuView, origin: HTMLElement | null = null): void => {
    [...cards, ...refCards].forEach((c) => {
      if (c.btn.getAttribute('aria-pressed') !== null) c.btn.setAttribute('aria-pressed', String(c.view === v));
    });
    const rd = el('div', 'rd');
    const idLine = [maskId(v), maskKh(v)].filter(Boolean).join(' / ');
    rd.append(el('p', 'mono rd-id', `${idLine}${v.placeholder ? ' · PLACEHOLDER' : empty && isModel(v) ? t('five.control', { seg: v.segmentation ?? 'S2' }) : ''}`));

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
      const tx = svg('text', { class: 'bk-sum', x: (x1 + x2) / 2, y: y + 24, 'text-anchor': 'middle' });
      tx.textContent = g.sum === null ? t('na') : '0';
      if (g.sum !== null) sums.push({ t: tx, value: g.sum });
      bg.append(tx);
      art.el.append(bg);
      bracketEls.push(bg);
    });
    art.el.setAttribute('class', 'mini big');
    art.el.setAttribute('width', String(W));
    art.el.setAttribute('role', 'img');
    art.el.removeAttribute('aria-hidden');
    art.el.setAttribute('aria-label', t('five.miniAria', { id: maskId(v), n, g: segGroups.length, seg: useSeg }));
    frame.append(art.el);
    left.append(frame);
    body.append(left);

    // ---- right: evaluation ----
    const right = el('div', 'rd-eval');
    right.append(el('h3', undefined, t('five.evaluation')));
    const bars: { fill: HTMLElement; w: number }[] = [];
    barP = 0;
    COMPONENTS.forEach((c) => {
      const val = v.score ? v.score[c.key] : null;
      const rowEl = el('div', 'bar-row');
      const head = el('div', 'bar-head mono');
      head.append(el('span', undefined, c.label), el('span', 'bar-val', val === null ? t('na') : v.placeholder ? 'PLACEHOLDER' : fixed(val, 2)));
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
      if (!v.score || v.score[c.key] === null) missing.push(t('five.missNotComputed', { label: c.label }));
    });
    const empties = v.cords.filter((c) => c.value === null).length;
    if (empties) missing.push(t(empties === 1 ? 'five.missOne' : 'five.missMany', { n: empties }));
    if (v === sixth) right.append(el('p', 'missing', t('five.whyNot', { why: whyNot(v) })));
    right.append(el('p', 'missing', t('five.missing', { list: missing.length ? missing.join('; ') : t('five.nothingFlagged') })));

    const foot = el('div', 'rd-null');
    if (v.null) {
      const bs = beadStack(v.null.bins, 150, 58, 1.9);
      foot.append(bs.el);
      const pv = el('div', 'p-lines mono');
      pv.append(
        el('span', 'pill', v.placeholder ? 'p = PLACEHOLDER' : `p = ${fmtP(v.null.p)}`),
        el('span', undefined, v.placeholder ? 'p_bh = PLACEHOLDER' : isModel(v) ? t('five.pbhControl') : `p_bh = ${fmtP(v.null.p_bh)}`),
      );
      foot.append(pv);
    } else {
      foot.append(el('p', 'missing', t('five.noNull')));
    }
    right.append(foot);
    body.append(right);
    rd.append(body);
    panel.replaceChildren(rd);
    applyShuffle();

    // entrance: the bars grow with the scroll (see the scroll block below), the sums count up to their real values,
    // and when a card was picked its khipu flies from the card into the panel
    liveBars = bars;
    const go = (): void => {
      sums.forEach((s2) => countTo(s2.t, s2.value, 900));
      if (!reduced()) art.el.classList.add('pluck');
      wake();
    };
    if (reduced()) {
      bars.forEach((b) => (b.fill.style.transform = `scaleX(${b.w})`));
      go();
    } else {
      requestAnimationFrame(() => requestAnimationFrame(go));
      if (origin) fly(origin, art.el);
    }
  };

  // ---- scroll-linked: the cards hang and swing in, the score bars grow with the scroll ----
  let liveBars: { fill: HTMLElement; w: number }[] = [];
  let barP = 0;
  let barTarget = 0;
  let rowP = 1;
  const phase = cards.map((_, i) => i * 0.9);
  const flyEl = (src: SVGSVGElement, from: DOMRect, to: DOMRect): void => {
    const clone = src.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('class', 'fly');
    clone.style.left = `${to.left}px`;
    clone.style.top = `${to.top}px`;
    clone.style.width = `${to.width}px`;
    clone.style.height = `${to.height}px`;
    document.body.append(clone);
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    const anim = clone.animate(
      [
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.9 },
        { transformOrigin: '0 0', transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
      ],
      { duration: 560, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'both' },
    );
    anim.finished.then(() => clone.remove(), () => clone.remove());
  };
  const fly = (origin: HTMLElement, dest: SVGSVGElement): void => {
    const srcArt = origin.querySelector('svg');
    if (!srcArt || typeof dest.animate !== 'function') return;
    const from = srcArt.getBoundingClientRect();
    const to = dest.getBoundingClientRect();
    if (!to.width || !from.width) return;
    dest.style.opacity = '0';
    flyEl(srcArt as SVGSVGElement, from, to);
    window.setTimeout(() => (dest.style.opacity = ''), 540);
  };
  if (!reduced()) {
    onScroll({
      read: () => {
        const rt = row.getBoundingClientRect().top;
        rowP = clamp01((scr.vh * 0.98 - rt) / (scr.vh * 0.62));
        barTarget = clamp01((scr.vh * 0.95 - panel.getBoundingClientRect().top) / (scr.vh * 0.5));
      },
      busy: () => Math.abs(barP - easeOut(barTarget)) > 0.002, // barP converges to easeOut(barTarget), not to barTarget
      write: () => {
        cards.forEach((c, i) => {
          if (rowP >= 1) {
            if (c.btn.style.transform) c.btn.style.transform = '';
            return;
          }
          const k = 1 - rowP;
          const ang = 17 * Math.exp(-3.2 * rowP) * Math.cos(rowP * 16 + phase[i]) * k;
          const drop = (1 - easeIO(rowP)) * -48;
          c.btn.style.transform = `translateY(${drop.toFixed(1)}px) rotate(${ang.toFixed(2)}deg)`;
        });
        barP += (easeOut(barTarget) - barP) * 0.1;
        if (Math.abs(barP - easeOut(barTarget)) < 0.002) barP = easeOut(barTarget);
        for (const b of liveBars) b.fill.style.transform = `scaleX(${(b.w * smooth(barP)).toFixed(4)})`;
      },
    });
  }

  cards.forEach((c) => {
    if (c.view) c.btn.addEventListener('click', () => show(c.view!, c.btn));
  });
  refCards.forEach((c) => c.btn.addEventListener('click', () => show(c.view, c.btn)));
  document.addEventListener('selectkhipu', (e) => {
    const id = (e as CustomEvent<string>).detail;
    const hit = [...cards, ...refCards].find((c) => c.view && c.view.id.toUpperCase() === id.toUpperCase());
    if (hit?.view) show(hit.view);
  });
  const first = empty ? control : (cards.find((c) => c.view)?.view ?? sixth);
  if (first) show(first);
  else panel.append(el('p', 'missing', t('five.noneLoaded')));
}
