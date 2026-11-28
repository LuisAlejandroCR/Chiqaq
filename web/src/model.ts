// model.ts: fixed structure of the public Huanuco model (PREREGISTRO.md section 2); sums are always computed from the fixture.
import type { KhipuView } from './types';
import { t } from './i18n';

/** The six local categories of the model: cord ranges inside the S2 stretch. */
export const LOCAL_CATEGORIES: { label: string; from: number; to: number }[] = [
  { label: 'L1', from: 7, to: 10 },
  { label: 'L2', from: 11, to: 12 },
  { label: 'L3', from: 13, to: 13 },
  { label: 'L4', from: 14, to: 17 },
  { label: 'L5', from: 18, to: 18 },
  { label: 'L6', from: 19, to: 21 },
];

/** State block = cords 1-6 and 25; local block = cords 7-21 and 26; cords 22-24 are residual. */
export const STATE_CORDS = [1, 2, 3, 4, 5, 6, 25];
export const LOCAL_CORDS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 26];

export function isModel(v: KhipuView): boolean {
  return v.id === 'QU1001' && v.cords.length === 26;
}

export function sumCords(v: KhipuView, orders: number[]): number | null {
  let s = 0;
  for (const o of orders) {
    const c = v.cords.find((x) => x.order === o);
    if (!c || c.value === null) return null;
    s += c.value;
  }
  return s;
}

/** Group label used in tooltips: L1..L6 for the model, otherwise S2 group number. */
export function groupLabel(v: KhipuView, order: number): string {
  if (isModel(v)) {
    for (const c of LOCAL_CATEGORIES) if (order >= c.from && order <= c.to) return c.label;
  }
  const cord = v.cords.find((c) => c.order === order);
  return cord?.group_s2 != null ? `S2.${cord.group_s2}` : t('cord.noGroup');
}

export function cordText(v: KhipuView, order: number): string {
  const c = v.cords.find((x) => x.order === order);
  if (!c) return '';
  const val = c.value === null ? t('cord.empty') : String(c.value);
  return t('cord.text', { order: c.order, color: c.color ?? t('cord.noColor'), value: val, group: groupLabel(v, order) });
}

/** Text of the fixed cord readout: the selected cord's value, group and level, or the idle hint when none is selected. */
export function readoutText(v: KhipuView, order: number | null): string {
  return order === null ? t('readout.idle') : cordText(v, order);
}
