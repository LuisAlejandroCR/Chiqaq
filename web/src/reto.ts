// reto.ts: pure state of the "Complete the khipu" challenge: cords of the two blocks of QU1001, one cord placed on the
// wrong side and two cords with their knots untied; moves, knot steps, totals and the verdict. No DOM, so it runs in tests.
// Targets are always computed from the view (state block = cords 1-6 and 25, local block = cords 7-21 and 26).
import type { Corpus, KhipuView } from './types';
import { LOCAL_CORDS, STATE_CORDS, sumCords } from './model';
import { t } from './i18n';

const fmtInt = (n: number): string => new Intl.NumberFormat('en-US').format(n);

export type Side = 'L' | 'R';

export interface RetoCord {
  order: number;
  real: number; // the recorded value
  realSide: Side;
  side: Side;
  value: number | null; // knots tied now; null = no knots (never 0, PREREGISTRO.md section 1)
  movable: boolean;
  editable: boolean;
}

export interface RetoState {
  cords: RetoCord[];
  targetL: number;
  targetR: number;
}

/** The cord that starts on the wrong side, and the cords that start with their knots untied. */
export const MOVABLE = [13];
export const EDITABLE = [11, 25];
export const MAX_VALUE = 990;

/** Builds the challenge from the real view; null when the view is not the full model or a block value is missing. */
export function initialState(view: KhipuView): RetoState | null {
  const targetL = sumCords(view, STATE_CORDS);
  const targetR = sumCords(view, LOCAL_CORDS);
  if (targetL === null || targetR === null) return null;
  const orders = [...STATE_CORDS, ...LOCAL_CORDS].sort((a, b) => a - b);
  const cords: RetoCord[] = [];
  for (const o of orders) {
    const c = view.cords.find((x) => x.order === o);
    if (!c || c.value === null) return null;
    const realSide: Side = STATE_CORDS.includes(o) ? 'L' : 'R';
    const movable = MOVABLE.includes(o);
    const editable = EDITABLE.includes(o);
    cords.push({
      order: o,
      real: c.value,
      realSide,
      side: movable ? other(realSide) : realSide,
      value: editable ? null : c.value,
      movable,
      editable,
    });
  }
  return { cords, targetL, targetR };
}

export const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');

function find(s: RetoState, order: number): RetoCord {
  const c = s.cords.find((x) => x.order === order);
  if (!c) throw new Error(`no cord ${order}`);
  return c;
}

/** Moves a movable cord to the other block; a fixed cord stays where it is (returns false). */
export function move(s: RetoState, order: number): boolean {
  const c = find(s, order);
  if (!c.movable) return false;
  c.side = other(c.side);
  return true;
}

/** Adds or removes knots on an editable cord: step is ±100 (hundreds level) or ±10 (tens level). Reaching 0 unties it (null). */
export function step(s: RetoState, order: number, delta: number): boolean {
  const c = find(s, order);
  if (!c.editable) return false;
  const next = (c.value ?? 0) + delta;
  if (next < 0 || next > MAX_VALUE) return false;
  c.value = next === 0 ? null : next;
  return true;
}

/** Button to keep focus on after a knot step: the same one, or its partner when this one just became disabled. */
export function focusAfterStep(value: number | null, place: 100 | 10, sign: '+' | '-'): '+' | '-' {
  const d = digit(value, place);
  if (sign === '-' && d === 0) return '+';
  if (sign === '+' && d === 9) return '-';
  return sign;
}

/** Knots on one level of a value: hundreds (100) or tens (10). */
export function digit(value: number | null, place: 100 | 10): number {
  return value === null ? 0 : Math.floor(value / place) % 10;
}

export interface Totals {
  left: number;
  right: number;
  untied: number; // editable cords still without knots
}

export function totals(s: RetoState): Totals {
  let left = 0;
  let right = 0;
  let untied = 0;
  for (const c of s.cords) {
    if (c.value === null) {
      untied++;
      continue;
    }
    if (c.side === 'L') left += c.value;
    else right += c.value;
  }
  return { left, right, untied };
}

export type Verdict =
  | { kind: 'untied'; n: number }
  | { kind: 'off'; dl: number; dr: number }
  | { kind: 'real' } // totals match and every cord is as recorded
  | { kind: 'other' }; // totals match with a different arrangement than the record

export function verify(s: RetoState): Verdict {
  const tt = totals(s);
  if (tt.untied > 0) return { kind: 'untied', n: tt.untied };
  const dl = s.targetL - tt.left;
  const dr = s.targetR - tt.right;
  if (dl !== 0 || dr !== 0) return { kind: 'off', dl, dr };
  const asRecorded = s.cords.every((c) => c.side === c.realSide && c.value === c.real);
  return asRecorded ? { kind: 'real' } : { kind: 'other' };
}

/** Records lost to a missing color and to a missing value (not-evaluable reasons of one segmentation). */
export function lossCounts(c: Corpus, seg: 'S1' | 'S2'): { color: number; value: number; records: number } | null {
  const r = c.segmentations[seg]?.not_evaluable_reasons;
  if (!r) return null;
  const value = Object.entries(r)
    .filter(([k]) => k.startsWith('null_value'))
    .reduce((a, [, n]) => a + n, 0);
  return { color: r.color_missing ?? 0, value, records: c.records };
}

/** Sections of the page in order, and the journey step each one belongs to (0 Learn ... 4 Go further). */
export const SECTION_IDS = ['reto', 'ch0', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'search'];
const STEP_OF: Record<string, number> = { reto: 0, ch0: 1, ch1: 1, ch2: 2, ch3: 2, ch4: 2, ch5: 3, search: 4 };
export function stepForSection(id: string): number {
  return STEP_OF[id] ?? 0;
}

/** Slot of every cord: left block first, then right block, each in recorded order. */
export function slots(s: RetoState): { slotOf: number[]; nLeft: number } {
  const idx = s.cords.map((_, i) => i);
  const left = idx.filter((i) => s.cords[i].side === 'L');
  const right = idx.filter((i) => s.cords[i].side === 'R');
  const slotOf = new Array<number>(s.cords.length);
  [...left, ...right].forEach((i, k) => (slotOf[i] = k));
  return { slotOf, nLeft: left.length };
}

/** The guide's hints in order; the corpus hint is left out when the corpus summary is not loaded. */
export function hintTexts(corpus: Corpus | null): string[] {
  const out = [t('guide.h1'), t('guide.h2')];
  const loss = corpus ? lossCounts(corpus, 'S1') : null;
  if (loss) out.push(t('guide.h3', { c: fmtInt(loss.color), v: fmtInt(loss.value), n: fmtInt(loss.records), seg: 'S1' }));
  return out;
}
