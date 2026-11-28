// reto.test.ts: the "Complete the khipu" challenge on the real QU1001 view: targets read from the data, start state, moves,
// knot steps (0 knots = no value), verdicts, and the slot layout used by the canvas.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SECTION_IDS, digit, focusAfterStep, initialState, stepForSection, move, slots, step, totals, verify } from '../src/reto';
import type { KhipuView } from '../src/types';

const view = JSON.parse(readFileSync(new URL('../public/data/QU1001.S1.json', import.meta.url), 'utf8')) as KhipuView;
const fresh = () => {
  const s = initialState(view);
  if (!s) throw new Error('no state');
  return s;
};
const solve = (s: ReturnType<typeof fresh>) => {
  move(s, 13);
  for (let k = 0; k < 4; k++) step(s, 11, 100);
  for (let k = 0; k < 5; k++) step(s, 25, 100);
};

describe('reto: completa el khipu', () => {
  it('reads the targets from the real view: 2,000 state and 1,880 local', () => {
    const s = fresh();
    expect(s.targetL).toBe(2000);
    expect(s.targetR).toBe(1880);
    expect(s.cords).toHaveLength(23); // 26 cords minus the residual 22-24
    expect(s.cords.some((c) => [22, 23, 24].includes(c.order))).toBe(false);
  });
  it('starts unsolved: cord 13 on the wrong side, cords 11 and 25 without knots', () => {
    const s = fresh();
    expect(s.cords.find((c) => c.order === 13)?.side).toBe('L');
    expect(s.cords.filter((c) => c.value === null).map((c) => c.order)).toEqual([11, 25]);
    expect(verify(s)).toEqual({ kind: 'untied', n: 2 });
    expect(totals(s)).toEqual({ left: 1500 + 240, right: 1880 - 400 - 240, untied: 2 });
  });
  it('only the marked cord moves and only the untied cords take knots', () => {
    const s = fresh();
    expect(move(s, 1)).toBe(false);
    expect(step(s, 1, 100)).toBe(false);
    expect(move(s, 13)).toBe(true);
    expect(s.cords.find((c) => c.order === 13)?.side).toBe('R');
  });
  it('taking every knot off leaves the cord with no value, never 0', () => {
    const s = fresh();
    step(s, 11, 10);
    expect(s.cords.find((c) => c.order === 11)?.value).toBe(10);
    step(s, 11, -10);
    expect(s.cords.find((c) => c.order === 11)?.value).toBeNull();
    expect(step(s, 11, -10)).toBe(false);
  });
  it('counts knots per level', () => {
    expect(digit(440, 100)).toBe(4);
    expect(digit(440, 10)).toBe(4);
    expect(digit(500, 10)).toBe(0);
    expect(digit(null, 100)).toBe(0);
  });
  it('the recorded arrangement verifies as real', () => {
    const s = fresh();
    solve(s);
    expect(totals(s)).toEqual({ left: 2000, right: 1880, untied: 0 });
    expect(verify(s)).toEqual({ kind: 'real' });
  });
  it('another arrangement with the same sums is told apart from the record', () => {
    const s = fresh(); // cord 13 stays left: 1500 + 240 + 260 = 2000, 1240 + 640 = 1880
    for (let k = 0; k < 2; k++) step(s, 25, 100);
    for (let k = 0; k < 6; k++) step(s, 25, 10);
    for (let k = 0; k < 6; k++) step(s, 11, 100);
    for (let k = 0; k < 4; k++) step(s, 11, 10);
    expect(verify(s)).toEqual({ kind: 'other' });
  });
  it('reports how far each side is from its target', () => {
    const s = fresh();
    step(s, 11, 100);
    step(s, 25, 100);
    expect(verify(s)).toEqual({ kind: 'off', dl: 2000 - 1840, dr: 1880 - 1340 });
  });
  it('lays out the left block first, then the right block, in recorded order', () => {
    const s = fresh();
    const { slotOf, nLeft } = slots(s);
    expect(nLeft).toBe(8);
    const at = (o: number) => slotOf[s.cords.findIndex((c) => c.order === o)];
    expect(at(13)).toBe(6); // between cord 6 and cord 25
    expect(at(25)).toBe(7);
    expect(at(7)).toBe(8);
    move(s, 13);
    expect(slots(s).nLeft).toBe(7);
  });
  it('keeps keyboard focus on a live button after a knot step', () => {
    expect(focusAfterStep(null, 100, '-')).toBe('+'); // 100 - 100: no knots, the minus button is now disabled
    expect(focusAfterStep(900, 100, '+')).toBe('-'); // nine knots: the plus button is now disabled
    expect(focusAfterStep(300, 100, '-')).toBe('-');
    expect(focusAfterStep(40, 10, '+')).toBe('+');
  });
  it('maps every section of the page to its journey step, in order', () => {
    expect(SECTION_IDS.map(stepForSection)).toEqual([0, 1, 1, 2, 2, 2, 3, 4]);
    expect(stepForSection('unknown')).toBe(0);
  });
});
