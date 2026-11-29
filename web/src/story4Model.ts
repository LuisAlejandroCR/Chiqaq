// story4Model.ts: pure logic of story scene 4 ("Compare": the model against chance, and a khipu against the corpus): the S2 score
// histogram of the evaluable khipus of compare/index.json other than the model, the top five by p, the count at or above the model, the 5 %-95 % band of
// a khipu's own null bins, the order in which the 1000 published shuffles drop, beads per bin, the travel from scene 3 and the
// decimal mark of each language, and the rows, chips, search and pages of the benchmark table (level 4). No DOM, so vitest runs it
// in node.
import type { IndexEntry, Score, Status } from './compareLogic';
import { codesOf, keyOf } from './compareLogic';

export type Mode4 = 'chance' | 'bench';
export type Level4 = 1 | 2 | 3 | 4;
export const NBINS = 20;
/** One bead stands for up to this many shuffles (chance) or khipus (bench). */
export const PER_BEAD = { chance: 20, bench: 5 } as const;
export const DROP_MS = 3000;

/** Evaluable under S2: a status other than not_evaluable and an observed score. */
export const evaluable = (entries: IndexEntry[]): IndexEntry[] =>
  entries.filter((e) => e.S2.status !== 'not_evaluable' && e.S2.observed !== null && e.S2.observed !== undefined);

/** 20 bins of 0.05 of the S2 observed score (a score of 1 falls in the last bin). */
export function scoreBins(ev: IndexEntry[], n = NBINS): number[] {
  const b = new Array<number>(n).fill(0);
  for (const e of ev) b[Math.min(n - 1, Math.floor((e.S2.observed as number) * n))]++;
  return b;
}

/** The five lowest S2 p (stable on ties, as the data lists them). */
export const topByP = (ev: IndexEntry[], n = 5): IndexEntry[] =>
  [...ev].filter((e) => e.S2.p !== null).sort((a, b) => (a.S2.p as number) - (b.S2.p as number)).slice(0, n);

/** The corpus of the benchmark: the evaluable khipus without the model (QU1001 is the control, the reference line, not a dot). */
export const corpus = (ev: IndexEntry[], modelKey: string): IndexEntry[] => ev.filter((e) => keyOf(e) !== modelKey);

/** How many corpus khipus (the model left out) score at or above the model, and how many of them meet the full rule. */
export function atOrAbove(ev: IndexEntry[], modelObs: number, modelKey: string): { n: number; compatible: number } {
  const ge = corpus(ev, modelKey).filter((e) => (e.S2.observed as number) >= modelObs);
  return { n: ge.length, compatible: ge.filter((e) => e.S2.status === 'compatible').length };
}

/** 1-based place of a khipu among the evaluable ones other than the model, by S2 p. */
export function rankByP(ev: IndexEntry[], key: string, modelKey: string): number | null {
  const others = ev.filter((e) => keyOf(e) !== modelKey && e.S2.p !== null).sort((a, b) => (a.S2.p as number) - (b.S2.p as number));
  const i = others.findIndex((e) => keyOf(e) === key);
  return i < 0 ? null : i + 1;
}

/** The 5 %-95 % band of a null histogram: the low edge of the bin where 5 % is reached, the high edge of the bin where 95 % is. */
export function band(bins: number[]): [number, number] | null {
  const tot = bins.reduce((a, b) => a + b, 0);
  if (!tot) return null;
  let acc = 0;
  let lo: number | null = null;
  let hi: number | null = null;
  bins.forEach((n, i) => {
    acc += n;
    if (lo === null && acc >= 0.05 * tot) lo = i / bins.length;
    if (hi === null && acc >= 0.95 * tot) hi = (i + 1) / bins.length;
  });
  return lo !== null && hi !== null ? [lo, hi] : null;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The order the shuffles drop in: one bin label per shuffle, seeded, so every bin fills a little at a time. */
export function dropOrder(bins: number[], seed = 1549): number[] {
  const out: number[] = [];
  bins.forEach((n, i) => {
    for (let k = 0; k < n; k++) out.push(i);
  });
  const rnd = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The bins after the first `k` shuffles of the order have dropped. */
export function droppedBins(order: number[], k: number, n = NBINS): number[] {
  const b = new Array<number>(n).fill(0);
  for (let i = 0; i < Math.min(k, order.length); i++) b[order[i]]++;
  return b;
}

/** Shuffles dropped `ms` after the start: an ease-out over DROP_MS, all of them at the end. */
export function shownAt(ms: number, total: number): number {
  if (ms >= DROP_MS) return total;
  if (ms <= 0) return 0;
  const u = ms / DROP_MS;
  return Math.min(total, Math.floor(total * (1 - (1 - u) ** 2)));
}

export const beads = (count: number, per: number): number => Math.ceil(count / per);

/** "1 in N" of a p value: the nearest whole N (p 0.33 -> 3). */
export const oneIn = (p: number): number => Math.max(1, Math.round(1 / p));

/** A number with the decimal mark of the language (ES comma). */
export const dec = (x: number, lang: 'es' | 'en', nd = 2): string => {
  const s = x.toFixed(nd);
  return lang === 'es' ? s.replace('.', ',') : s;
};

/** The four parts of a score; null stays null (it does not count as 0). */
export const PARTS = ['sum', 'structure', 'color', 'round'] as const;
export const partsOf = (s: Score | null): (number | null)[] => PARTS.map((p) => (s ? s[p] : null));
/** How many parts apply (are not null). */
export const applying = (s: Score | null): number => partsOf(s).filter((v) => v !== null).length;

/** Progress 0..1 of the travel from the scene 3 basket into the histogram, from the scene's top in the viewport. */
export const travelScroll = (top: number, vh: number): number => Math.max(0, Math.min(1, (vh - top) / (vh * 0.6)));

export const scene4Active = (top4: number, vh: number): boolean => top4 <= vh * 0.4;

/** The code of a typed query: "qu 0504" -> "QU0504"; a QU with or without its KH. */
export function findKey(ev: IndexEntry[], q: string): string | null {
  const s = q.toUpperCase().replace(/\s+/g, '');
  if (!s) return null;
  const hit = ev.find((e) => keyOf(e) === s) ?? ev.find((e) => e.id === s) ?? ev.find((e) => keyOf(e).startsWith(s));
  return hit ? keyOf(hit) : null;
}

/** A status chip of the benchmark table: every khipu, or one status of the compare index. */
export type BenchFilter = 'all' | Status;
export const BENCH_FILTERS: BenchFilter[] = ['all', 'compatible', 'not_compatible', 'not_evaluable'];
export const BENCH_PAGE = 10;

/** The rows of the benchmark table: the corpus khipus (never the model), highest S2 score first, the not evaluable ones (no score)
 *  last, ties by code. */
export function benchRows(entries: IndexEntry[], modelKey: string): IndexEntry[] {
  const sc = (e: IndexEntry): number => (typeof e.S2.observed === 'number' ? e.S2.observed : -1);
  return entries.filter((e) => keyOf(e) !== modelKey).sort((a, b) => sc(b) - sc(a) || keyOf(a).localeCompare(keyOf(b)));
}

/** Count of each chip. */
export function benchCounts(rows: IndexEntry[]): Record<BenchFilter, number> {
  const c: Record<BenchFilter, number> = { all: rows.length, compatible: 0, not_compatible: 0, not_evaluable: 0 };
  for (const e of rows) c[e.S2.status]++;
  return c;
}

/** The rows of a chip whose code matches the query: QU/KH codes as typed ("qu 0504", "KH05") are prefixes, as in the search of
 *  the old page; any other text is looked for inside the code (letters and digits only). An empty query keeps every row. */
export function benchFilter(rows: IndexEntry[], f: BenchFilter, query: string): IndexEntry[] {
  const byStatus = f === 'all' ? rows : rows.filter((e) => e.S2.status === f);
  const codes = codesOf(query);
  if (codes.length) return byStatus.filter((e) => codes.every((c) => (c.startsWith('QU') ? e.id.startsWith(c) : (e.kh ?? '').startsWith(c))));
  const s = query.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s ? byStatus.filter((e) => keyOf(e).replace(/[^A-Z0-9]/g, '').includes(s)) : byStatus;
}

/** Page p (0-based, clamped) of the rows, and its first and last place (1-based; 0 and 0 when there are none). */
export function benchPage(rows: IndexEntry[], p: number, size = BENCH_PAGE): { rows: IndexEntry[]; page: number; pages: number; from: number; to: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.max(0, Math.min(pages - 1, p));
  const out = rows.slice(page * size, page * size + size);
  return { rows: out, page, pages, from: out.length ? page * size + 1 : 0, to: page * size + out.length };
}

/** The score against the model, signed from the rounded figure: "+0,08", "−0,12", "0,00"; null when the khipu has no score. */
export function vsModel(obs: number | null | undefined, modelObs: number, lang: 'es' | 'en', nd = 2): string | null {
  if (typeof obs !== 'number') return null;
  const d = obs - modelObs;
  const s = dec(Math.abs(d), lang, nd);
  return s === dec(0, lang, nd) ? s : `${d < 0 ? '−' : '+'}${s}`;
}
