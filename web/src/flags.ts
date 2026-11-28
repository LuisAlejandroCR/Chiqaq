// flags.ts: inline SVG flag data (Peru = Spanish, United States = English) and the pure state of each language button.
import type { Lang } from './i18n';

export interface FlagShape {
  kind: 'rect' | 'circle';
  fill: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
}

export const FLAG_W = 30;
export const FLAG_H = 20;

const RED = '#d91023';
const WHITE = '#ffffff';
const rect = (x: number, y: number, w: number, h: number, fill: string): FlagShape => ({ kind: 'rect', x, y, w, h, fill });

const PERU: FlagShape[] = [rect(0, 0, 7.5, 20, RED), rect(7.5, 0, 15, 20, WHITE), rect(22.5, 0, 7.5, 20, RED)];

function unitedStates(): FlagShape[] {
  const sh: FlagShape[] = [rect(0, 0, FLAG_W, FLAG_H, WHITE)];
  const stripe = FLAG_H / 13;
  for (let i = 0; i < 13; i += 2) sh.push(rect(0, i * stripe, FLAG_W, stripe, '#b22234'));
  sh.push(rect(0, 0, 12, stripe * 7, '#3c3b6e'));
  for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) sh.push({ kind: 'circle', x: 1.6 + col * 2.2, y: 1.5 + row * 2.2, r: 0.55, fill: WHITE });
  return sh;
}

export const FLAGS: Record<Lang, FlagShape[]> = { es: PERU, en: unitedStates() };

export interface LangButtonState {
  code: string;
  ariaLabel: string;
  ariaPressed: 'true' | 'false';
}

/** What a flag button shows and announces: the visible code, the translated language name, and whether it is the current language. */
export function langButtonState(lang: Lang, current: Lang, name: string): LangButtonState {
  return { code: lang.toUpperCase(), ariaLabel: name, ariaPressed: lang === current ? 'true' : 'false' };
}
