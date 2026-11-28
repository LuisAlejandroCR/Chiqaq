// compareLogic.ts: pure logic of the khipu comparison (no DOM): the compare index and per-khipu documents, finding a khipu by code,
// pairing the cords two khipus share, and the histogram geometry. Every figure shown is read from the exported JSON, never made up here.
import type { Cord, Group } from './types';

export type Seg = 'S1' | 'S2';
export type Status = 'compatible' | 'not_compatible' | 'not_evaluable';
export const COMPONENTS = ['sum', 'structure', 'color', 'round'] as const;
export type Component = (typeof COMPONENTS)[number];
export type Score = Record<Component, number | null>;

export interface SegSummary {
  status: Status;
  reason: string | null;
  score: Score | null;
  p: number | null;
  p_bh: number | null;
  observed: number | null;
}
export interface IndexEntry {
  id: string;
  kh: string | null;
  S1: SegSummary;
  S2: SegSummary;
}
export interface CompareIndex {
  source: string;
  count: number;
  entries: IndexEntry[];
}
export interface NullData {
  n: number;
  bins: number[];
  observed: number;
  p: number;
  p_bh: number;
}
export interface SegDoc {
  status: Status;
  reason: string | null;
  score: Score | null;
  null: NullData | null;
  rank: number | null;
  placeholder: boolean;
}
export interface KhipuDoc {
  id: string;
  kh: string | null;
  cords: Cord[];
  groups: Group[];
  S1: SegDoc;
  S2: SegDoc;
}

/** The name of a khipu in files and on screen: QU-KH, or the QU alone when the record has no KH. */
export const keyOf = (e: { id: string; kh: string | null }): string => (e.kh ? `${e.id}-${e.kh}` : e.id);

export const MODEL_KEY = 'QU1001';
const STATUSES: readonly string[] = ['compatible', 'not_compatible', 'not_evaluable'];

const isSummary = (x: unknown): x is SegSummary => !!x && typeof x === 'object' && STATUSES.includes((x as SegSummary).status);

/** Keeps only well-formed entries; a malformed index yields null so the page can say the data is unavailable. */
export function parseIndex(x: unknown): CompareIndex | null {
  const o = x as { source?: unknown; entries?: unknown } | null;
  if (!o || !Array.isArray(o.entries) || typeof o.source !== 'string') return null;
  const entries = (o.entries as IndexEntry[]).filter((e) => e && typeof e.id === 'string' && isSummary(e.S1) && isSummary(e.S2));
  return { source: o.source, count: entries.length, entries: entries.map((e) => ({ ...e, kh: e.kh ?? null })) };
}

export function parseDoc(x: unknown): KhipuDoc | null {
  const d = x as KhipuDoc | null;
  if (!d || typeof d.id !== 'string' || !Array.isArray(d.cords) || !Array.isArray(d.groups)) return null;
  const ok = (s: SegDoc | undefined): boolean => !!s && STATUSES.includes(s.status);
  return ok(d.S1) && ok(d.S2) ? { ...d, kh: d.kh ?? null } : null;
}

type Fetcher = typeof globalThis.fetch;

async function getJson(url: string, fetcher: Fetcher): Promise<unknown> {
  try {
    const r = await fetcher(url);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

let indexLoad: Promise<CompareIndex | null> | null = null;
/** The index is fetched once, the first time a search or a comparison needs it; a failure is not remembered so a retry can work. */
export function loadCompareIndex(base: string, fetcher: Fetcher = globalThis.fetch): Promise<CompareIndex | null> {
  if (!indexLoad) {
    indexLoad = getJson(`${base}data/compare/index.json`, fetcher).then(parseIndex);
    void indexLoad.then((i) => {
      if (!i) indexLoad = null;
    });
  }
  return indexLoad;
}

const docs = new Map<string, Promise<KhipuDoc | null>>();
/** One khipu file, on demand and cached. */
export function loadDoc(base: string, key: string, fetcher: Fetcher = globalThis.fetch): Promise<KhipuDoc | null> {
  let p = docs.get(key);
  if (!p) {
    p = getJson(`${base}data/compare/${encodeURIComponent(key)}.json`, fetcher).then(parseDoc);
    docs.set(key, p);
    void p.then((d) => {
      if (!d) docs.delete(key);
    });
  }
  return p;
}
/** Test hook: forget what was loaded. */
export function resetCompareCache(): void {
  indexLoad = null;
  docs.clear();
}

/** The QU/KH codes of a query as typed (QU0504, KH05, "qu 0504"), upper-cased, not padded: a short code is a prefix. */
export function codesOf(query: string): string[] {
  const out: string[] = [];
  const re = /\b(qu|kh)\s*(\d{1,5})\b/gi;
  for (let m = re.exec(query); m; m = re.exec(query)) out.push(m[1].toUpperCase() + m[2]);
  return out;
}

/** Khipus whose QU or KH starts with every code of the query; a query with no code finds nothing. */
export function findKhipus(index: CompareIndex, query: string, limit = 20): IndexEntry[] {
  const codes = codesOf(query);
  if (!codes.length) return [];
  const hits = index.entries.filter((e) => codes.every((c) => (c.startsWith('QU') ? e.id.startsWith(c) : (e.kh ?? '').startsWith(c))));
  return hits.slice(0, limit);
}

export type Match = 'both' | 'value' | 'none';
export interface SharedCords {
  a: Match[];
  b: Match[];
  both: number;
  value: number;
}

/**
 * Pairs the cords of two khipus one to one, in any position: first the ones with the same value and color ("both"),
 * then the ones left with the same value ("value"). A cord without value (or, for "both", without color) never matches.
 */
export function sharedCords(a: Cord[], b: Cord[]): SharedCords {
  const sa: Match[] = a.map(() => 'none');
  const sb: Match[] = b.map(() => 'none');
  const pair = (kind: Match, same: (x: Cord, y: Cord) => boolean): void => {
    a.forEach((ca, i) => {
      if (sa[i] !== 'none' || ca.value === null) return;
      const j = b.findIndex((cb, k) => sb[k] === 'none' && cb.value !== null && same(ca, cb));
      if (j >= 0) {
        sa[i] = kind;
        sb[j] = kind;
      }
    });
  };
  pair('both', (x, y) => x.value === y.value && x.color !== null && x.color === y.color);
  pair('value', (x, y) => x.value === y.value);
  return { a: sa, b: sb, both: sa.filter((m) => m === 'both').length, value: sa.filter((m) => m === 'value').length };
}

/** Matches of A's cords against B's counted from A's side; B's own counts come from sharedCords(b, a). */
export const countOf = (m: Match[], kind: Match): number => m.filter((x) => x === kind).length;

export interface Bar {
  bin: number;
  count: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Hist {
  bars: Bar[];
  markerX: number;
  max: number;
}
/** Geometry of the null histogram: the bins cover [0, 1] in equal widths (the pipeline's histogram); the marker sits at the observed value. */
export function histogram(bins: number[], observed: number, plot: { x: number; y: number; w: number; h: number }): Hist {
  const max = Math.max(1, ...bins);
  const bw = plot.w / bins.length;
  const bars = bins.map((count, bin) => {
    const h = (count / max) * plot.h;
    return { bin, count, x: plot.x + bin * bw, y: plot.y + plot.h - h, w: bw, h };
  });
  const o = Math.min(1, Math.max(0, observed));
  return { bars, markerX: plot.x + o * plot.w, max };
}

/** The k of p = (1 + k) / (n + 1) in the preregistration: shuffles that matched or beat the observed statistic. */
export const shufflesAtOrAbove = (p: number, n: number): number => Math.max(0, Math.round(p * (n + 1) - 1));

export type Reading = 'inside' | 'tail' | 'survives';
/** Which sentence applies: p over the threshold is inside chance; p under it but p_bh over it is the tail that the correction removes. */
export function readingOf(p: number, pBh: number, q: number): Reading {
  if (p >= q) return 'inside';
  return pBh >= q ? 'tail' : 'survives';
}

/** CSS background of a cord swatch: one color, a split for multi-color cords, a neutral for no recorded color. */
export function swatch(rgb: Cord['rgb']): string {
  if (!rgb) return 'transparent';
  const one = (t: number[]): string => `rgb(${t[0]},${t[1]},${t[2]})`;
  if (typeof rgb[0] === 'number') return one(rgb as number[]);
  const parts = rgb as number[][];
  const step = 100 / parts.length;
  return `linear-gradient(90deg, ${parts.map((c, i) => `${one(c)} ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
}
