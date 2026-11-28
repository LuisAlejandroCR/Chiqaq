// methodCore.ts: pure data and helpers of the method, digitize and closing sections (figures quoted from PREREGISTRO.md, the top
// collections of the priority JSON, the notebook links). No DOM, so tests can check every figure against its source file.
import { fixed, t } from './i18n';
import type { Corpus } from './types';

/** Figures the sections quote; web/tests/method.test.ts greps each one in PREREGISTRO.md and in docs/amendment-3/*.json. */
export const CONTROL = {
  limit: 1,
  amend1: { s1: 10.7, s2: 10.8 },
  erratum: { s1: { rate: 6.1, lo: 4.7, hi: 7.8 }, s2: { rate: 10.2, lo: 8.4, hi: 12.2 } },
} as const;
export const BOUNDS = { jeffreys: 0.317, clopper: 0.494 } as const;
/** "20 OKR collections have no record in the corpus" (Amendment 3 B). */
export const OKR_MISSING = 20;
export const DOI = {
  willroth: '10.1177/25152459231213802',
  lipsitch: '10.1097/EDE.0b013e3181d61eeb',
  okr: '10.5281/zenodo.18025748',
} as const;

/** Steps of the pipeline: the repository file and the commit that added it (all reachable from this branch). */
export const TRACE = [
  { key: 'm.trace.prereg', file: 'PREREGISTRO.md', commit: 'c1b3639' },
  { key: 'm.trace.download', file: 'pipeline/download.py', commit: 'f1acaf4' },
  { key: 'm.trace.rule', file: 'pipeline/rule.py', commit: '94271d6' },
  { key: 'm.trace.null', file: 'pipeline/nulls.py', commit: 'fecf3a4' },
  { key: 'm.trace.bh', file: 'pipeline/stats.py', commit: 'fecf3a4' },
  { key: 'm.trace.global', file: 'pipeline/analysis.py', commit: 'fecf3a4' },
] as const;

/** Where a section of the preregistration lives on this site (the repository is private, so the site serves a copy with anchors). */
export const preregUrl = (anchor: string, base = import.meta.env.BASE_URL): string => `${base}PREREGISTRO.html#${anchor}`;
export const asset = (path: string, base = import.meta.env.BASE_URL): string => `${base}${path}`;
export const doiUrl = (doi: string): string => `https://doi.org/${doi}`;

export const pct = (x: number, d = 1): string => `${fixed(x, d)} %`;
export const range = (lo: number, hi: number): string => `${fixed(lo, 1)}–${fixed(hi, 1)} %`;

export interface Stratum {
  estrato: string;
  n_corpus: number;
  eig_bits: number;
  eig_relativo_al_global: number;
}
export interface Priority {
  estratos: Stratum[];
}

/** The first n collections by expected information gain; the sort is stable, so ties keep the order of the JSON. */
export function topStrata(p: Priority, n = 5): Stratum[] {
  return p.estratos
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.eig_bits - a.e.eig_bits || a.i - b.i)
    .slice(0, n)
    .map((x) => x.e);
}

/** How many collections share the highest information gain (all of them absent from the corpus): the top 5 is a pick among ties. */
export function tiedAtTop(p: Priority): number {
  const max = Math.max(...p.estratos.map((e) => e.eig_bits));
  return p.estratos.filter((e) => e.eig_bits === max).length;
}

/** How many times a collection absent from the corpus is worth one more khipu of the global stratum (null when none is absent). */
export function absentRatio(p: Priority): number | null {
  const absent = p.estratos.filter((e) => e.n_corpus === 0).map((e) => e.eig_relativo_al_global);
  return absent.length ? Math.round(Math.max(...absent)) : null;
}

/** The closest record under the rule, as the closing section writes it. */
export function closestParts(lp: Corpus['lowest_p']): { id: string; seg: string; p: string; pbh: string } {
  return { id: lp.kh ? `${lp.id}-${lp.kh}` : lp.id, seg: lp.segmentation, p: fixed(lp.p, 3), pbh: fixed(lp.p_bh, 1) };
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The two notebook entries of "How it was made". Enabled, each is a link that opens in a new tab with rel="noopener";
 * disabled (the repository is private), each is plain text and the note says when it will be available. No href either way
 * until the single switch in colab.ts is turned on.
 */
export function colabHtml(enabled: boolean, colabUrl: string, ipynbUrl: string): string {
  const entries = [
    { label: t('m.colab'), url: colabUrl, cls: 'colab' },
    { label: t('m.ipynb'), url: ipynbUrl, cls: 'ipynb' },
  ];
  const items = entries.map((e) =>
    enabled
      ? `<li><a class="src ${e.cls}" href="${esc(e.url)}" rel="noopener" target="_blank">${esc(e.label)}</a></li>`
      : `<li><span class="colab-off ${e.cls}">${esc(e.label)}</span></li>`,
  );
  const note = enabled ? '' : `<li class="colab-note">${esc(t('m.colabOff'))}</li>`;
  return `<ul class="m-colab">${items.join('')}${note}</ul>`;
}
