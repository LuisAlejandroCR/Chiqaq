// verdict.ts: chapter 5 when no khipu passes the gate: the real totals, five empty places, and two labeled references (the control and the lowest p).
// It never ranks or suggests a candidate; every number comes from public/data/corpus.json and the control's own view.
import type { Corpus, KhipuView } from './types';
import { drawMini } from './mini';
import { anchors } from './anchors';
import { el, fmt, fmt4, fmtP, svg } from './util';

/** One value for both segmentations: a single number when S1 and S2 agree, otherwise both, never a silent pick. */
function both(c: Corpus, f: (s: Corpus['segmentations']['S1']) => number, fmtv: (n: number) => string = fmt): string {
  const a = f(c.segmentations.S1);
  const b = f(c.segmentations.S2);
  return a === b ? fmtv(b) : `S1 ${fmtv(a)} / S2 ${fmtv(b)}`;
}

function stat(big: string, label: string): HTMLElement {
  const box = el('div', 'vstat');
  box.append(el('div', 'vbig num', big), el('p', 'vlabel', label));
  return box;
}

/** Appends the chapter 5 body for an empty ranking and returns the row of empty places (the anchor of the spine). */
export function buildVerdict(
  host: HTMLElement,
  corpus: Corpus,
  control: KhipuView | null,
  refCards: { btn: HTMLButtonElement; view: KhipuView }[],
): HTMLElement {
  const wrap = el('div', 'verdict');
  wrap.append(
    stat(`${both(corpus, (s) => s.compatible)} of ${both(corpus, (s) => s.evaluable)}`, 'evaluable khipus pass the gate'),
    stat(both(corpus, (s) => s.survivors_bh), `survive BH correction (q ${corpus.q})`),
    stat(both(corpus, (s) => s.p_global, fmtP), 'p_global'),
  );
  host.append(wrap);
  const s1 = corpus.segmentations.S1;
  const s2 = corpus.segmentations.S2;
  host.append(
    el(
      'p',
      'note mono',
      `${both(corpus, (s) => s.evaluable)} evaluable of ${fmt(corpus.records)} records · ${fmt(corpus.shuffles)} shuffles each · S1 and S2 ${
        JSON.stringify([s1.compatible, s1.survivors_bh, s1.p_global]) === JSON.stringify([s2.compatible, s2.survivors_bh, s2.p_global]) ? 'agree' : 'differ'
      }.`,
    ),
  );

  // five places, none filled: dotted pendants hanging from the primary cord
  const row = el('div', 'five-row slots');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Five candidate places, all empty');
  const slots: HTMLElement[] = [];
  for (let i = 1; i <= 5; i++) {
    const slot = el('div', 'slot');
    const art = svg('svg', { class: 'slot-art', viewBox: '0 0 40 96', 'aria-hidden': 'true', focusable: 'false' });
    art.append(svg('line', { class: 'slot-cord', x1: 20, y1: 0, x2: 20, y2: 70 }), svg('circle', { class: 'slot-ring', cx: 20, cy: 82, r: 8 }));
    slot.append(art, el('span', 'mono slot-cap', `#${i} · empty`));
    slots.push(slot);
    row.append(slot);
  }
  host.append(row);
  anchors.five = slots;

  // references: labeled for what they are
  const refs = el('div', 'refs');
  refs.append(el('h3', 'refs-h', 'For reference, not candidates'));
  const grid = el('div', 'ref-grid');

  if (control) {
    const b = el('button', 'card ref');
    b.type = 'button';
    b.append(drawMini(control, { w: 150, h: 100, cordW: 1.5 }).el);
    const cap = el('span', 'card-cap');
    cap.append(el('span', 'mono card-id', `Control · ${control.id}${control.kh ? ' / ' + control.kh : ''}`));
    cap.append(el('span', 'mono ref-line', `${corpus.control.S1} in S1, ${corpus.control.S2} in S2${corpus.control.strong ? ', strong' : ''}`));
    if (control.null) cap.append(el('span', 'mono ref-line', `real ${fmt4(control.null.observed)} · p ${fmtP(control.null.p)}`));
    cap.append(el('span', 'mono ref-note', 'Outside the BH family. Open it below.'));
    b.append(cap);
    b.setAttribute('aria-label', `Control ${control.id}, reference only. Open it in the reading panel.`);
    b.setAttribute('aria-pressed', 'false');
    refCards.push({ btn: b, view: control });
    grid.append(b);
  }

  const lp = corpus.lowest_p;
  const low = el('div', 'card ref data');
  const lcap = el('span', 'card-cap');
  lcap.append(
    el('span', 'mono card-id', `Lowest p · ${lp.id}${lp.kh ? ' / ' + lp.kh : ''}`),
    el('span', 'mono ref-line', `${lp.status.replace('_', ' ')} · ${lp.segmentation}`),
    el('span', 'mono ref-line', `real ${fmt4(lp.observed)} · p ${fmtP(lp.p)} · p_bh ${fmtP(lp.p_bh)}`),
    el('span', 'mono ref-note', `Not a finding: p_bh is ${fmtP(lp.p_bh)} and the khipu does not pass the gate.`),
  );
  low.append(lcap);
  grid.append(low);
  refs.append(grid);
  host.append(refs);
  return row;
}
