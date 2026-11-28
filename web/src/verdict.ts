// verdict.ts: chapter 5 when no khipu passes the gate: the real totals, five empty places, and two labeled references (the control and the lowest p).
// It never ranks or suggests a candidate; every number comes from public/data/corpus.json and the control's own view.
import type { Corpus, KhipuView } from './types';
import { drawMini } from './mini';
import { anchors } from './anchors';
import type { Key } from './i18n';
import { dec, el, fmt, fmt4, fmtP, svg } from './util';
import { t } from './i18n';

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
    stat(t('verdict.of', { a: both(corpus, (s) => s.compatible), b: both(corpus, (s) => s.evaluable) }), t('verdict.passGate')),
    stat(both(corpus, (s) => s.survivors_bh), t('verdict.survive', { q: dec(String(corpus.q)) })),
    stat(both(corpus, (s) => s.p_global, fmtP), 'p_global'),
  );
  host.append(wrap);
  const s1 = corpus.segmentations.S1;
  const s2 = corpus.segmentations.S2;
  host.append(
    el(
      'p',
      'note mono',
      t('verdict.note', {
        ev: both(corpus, (s) => s.evaluable),
        records: fmt(corpus.records),
        shuffles: fmt(corpus.shuffles),
        agree: JSON.stringify([s1.compatible, s1.survivors_bh, s1.p_global]) === JSON.stringify([s2.compatible, s2.survivors_bh, s2.p_global]) ? t('verdict.agree') : t('verdict.differ'),
      }),
    ),
  );

  // five places, none filled: dotted pendants hanging from the primary cord
  const row = el('div', 'five-row slots');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', t('verdict.slotsAria'));
  const slots: HTMLElement[] = [];
  for (let i = 1; i <= 5; i++) {
    const slot = el('div', 'slot');
    const art = svg('svg', { class: 'slot-art', viewBox: '0 0 40 96', 'aria-hidden': 'true', focusable: 'false' });
    art.append(svg('line', { class: 'slot-cord', x1: 20, y1: 0, x2: 20, y2: 70 }), svg('circle', { class: 'slot-ring', cx: 20, cy: 82, r: 8 }));
    slot.append(art, el('span', 'mono slot-cap', t('verdict.slotCap', { i })));
    slots.push(slot);
    row.append(slot);
  }
  host.append(row);
  anchors.five = slots;

  // references: labeled for what they are
  const refs = el('div', 'refs');
  refs.append(el('h3', 'refs-h', t('verdict.refsHead')));
  const grid = el('div', 'ref-grid');

  if (control) {
    const b = el('button', 'card ref');
    b.type = 'button';
    b.append(drawMini(control, { w: 150, h: 100, cordW: 1.5 }).el);
    const cap = el('span', 'card-cap');
    cap.append(el('span', 'mono card-id', t('verdict.control', { id: control.id, kh: control.kh ? ' / ' + control.kh : '' })));
    cap.append(el('span', 'mono ref-line', t('verdict.controlLine', { s1: t(`status.${corpus.control.S1}` as Key), s2: t(`status.${corpus.control.S2}` as Key), strong: corpus.control.strong ? t('verdict.strong') : '' })));
    if (control.null) cap.append(el('span', 'mono ref-line', t('verdict.realP', { obs: fmt4(control.null.observed), p: fmtP(control.null.p) })));
    cap.append(el('span', 'mono ref-note', t('verdict.outside')));
    b.append(cap);
    b.setAttribute('aria-label', t('verdict.controlAria', { id: control.id }));
    b.setAttribute('aria-pressed', 'false');
    refCards.push({ btn: b, view: control });
    grid.append(b);
  }

  const lp = corpus.lowest_p;
  const low = el('div', 'card ref data');
  const lcap = el('span', 'card-cap');
  lcap.append(
    el('span', 'mono card-id', t('verdict.lowest', { id: lp.id, kh: lp.kh ? ' / ' + lp.kh : '' })),
    el('span', 'mono ref-line', t('verdict.lowestLine', { status: t(`status.${lp.status}` as Key), seg: lp.segmentation })),
    el('span', 'mono ref-line', t('verdict.lowestStat', { obs: fmt4(lp.observed), p: fmtP(lp.p), pbh: fmtP(lp.p_bh) })),
    el('span', 'mono ref-note', t('verdict.notFinding', { pbh: fmtP(lp.p_bh) })),
  );
  low.append(lcap);
  grid.append(low);
  refs.append(grid);
  host.append(refs);
  return row;
}
