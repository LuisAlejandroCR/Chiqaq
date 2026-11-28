// search.ts: in-memory search over the same-origin search index: loading, ES/EN lexicon with synonyms, closed scope, ranking.
// Pure logic with no DOM, so it runs in the test runner; every figure shown comes from the index entries, never from this file.

export interface ContrastItem {
  text_en: string;
  text_es: string;
  source: string;
  url: string;
  accessed: string;
}
export interface SourceRef {
  name: string;
  url: string;
  license: string;
  accessed: string;
}
export type EntryStatus = 'compatible' | 'not_compatible' | 'not_evaluable';
export interface SearchEntry {
  id: string;
  qu?: string | null;
  kh: string | null;
  status: EntryStatus;
  segmentation?: string | null;
  p: number | null;
  p_bh: number | null;
  reason: string | null;
  collection: string | null;
  provenance: string | null;
  contrast: ContrastItem[];
  sources: SourceRef[];
}
export interface SearchIndex {
  generated_at: string;
  entries: SearchEntry[];
}

export type Outcome =
  | { kind: 'empty' }
  | { kind: 'out_of_scope' }
  | { kind: 'ok'; results: SearchEntry[] };

const STATUSES: readonly string[] = ['compatible', 'not_compatible', 'not_evaluable'];

/** Same-origin loader; the fetcher is injected so tests need no network. Returns null when the index is missing or malformed. */
export async function loadIndex(url: string, fetcher: typeof globalThis.fetch = globalThis.fetch): Promise<SearchIndex | null> {
  try {
    const r = await fetcher(url, { cache: 'no-cache' });
    if (!r.ok) return null;
    return parseIndex(await r.json());
  } catch {
    return null;
  }
}

export function parseIndex(x: unknown): SearchIndex | null {
  const o = x as SearchIndex | null;
  if (!o || !Array.isArray(o.entries)) return null;
  const entries = o.entries.filter((e) => e && typeof e.id === 'string' && STATUSES.includes(e.status));
  return {
    generated_at: String(o.generated_at ?? ''),
    entries: entries.map((e) => ({ ...e, contrast: Array.isArray(e.contrast) ? e.contrast : [], sources: Array.isArray(e.sources) ? e.sources : [] })),
  };
}

/** Lowercase, accents removed, everything that is not a letter or digit becomes one space. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// ---- lexicon: each concept lists its ES and EN terms; plurals are resolved by canon() ----
type Family = 'topic' | 'status' | 'seg' | 'reason';
interface Concept {
  id: string;
  family: Family;
  terms: string[];
}

const LEXICON: Concept[] = [
  { id: 'khipu', family: 'topic', terms: ['khipu', 'quipu', 'kipu', 'qhipu', 'khipus'] },
  { id: 'cord', family: 'topic', terms: ['cuerda', 'cord', 'cuerda principal', 'primary cord'] },
  { id: 'pendant', family: 'topic', terms: ['colgante', 'pendant'] },
  { id: 'knot', family: 'topic', terms: ['nudo', 'knot', 'nudo largo', 'long knot', 'nudo simple', 'single knot', 'nudo en ocho', 'figure eight', 'figure eight knot'] },
  { id: 'color', family: 'topic', terms: ['color', 'colour'] },
  { id: 'group', family: 'topic', terms: ['grupo', 'group', 'bloque', 'block', 'tramo', 'run'] },
  { id: 'signature', family: 'topic', terms: ['firma', 'signature', 'modelo', 'model', 'huanuco 1549', 'locke', 'decimal'] },
  { id: 'stat', family: 'topic', terms: ['p', 'valor p', 'p value', 'p bh', 'bh', 'benjamini hochberg', 'estadistico', 'statistic', 'significancia', 'significance'] },
  { id: 'null', family: 'topic', terms: ['nulo', 'null', 'azar', 'chance', 'permutacion', 'permutation', 'mezcla', 'shuffle', 'shuffled', 'mezclado'] },
  { id: 'finding', family: 'topic', terms: ['hallazgo', 'finding', 'analisis', 'analysis', 'resultado de chiqaq', 'filtro', 'gate', 'umbral', 'threshold', 'correccion', 'correction'] },
  { id: 'control', family: 'topic', terms: ['control', 'corpus', 'chiqaq'] },
  { id: 'prereg', family: 'topic', terms: ['preregistro', 'preregistration', 'prereg', 'enmienda', 'amendment', 'fe de erratas', 'errata', 'erratas'] },
  { id: 'source', family: 'topic', terms: ['fuente', 'source', 'licencia', 'license', 'licence', 'coleccion', 'collection', 'procedencia', 'provenance', 'museo', 'museum', 'catalogo', 'catalog', 'repositorio', 'repository'] },
  // status filters
  { id: 'status:not_compatible', family: 'status', terms: ['no compatible', 'not compatible', 'incompatible', 'non compatible'] },
  { id: 'status:not_evaluable', family: 'status', terms: ['no evaluable', 'not evaluable', 'inevaluable', 'non evaluable', 'unevaluable', 'no se puede evaluar'] },
  { id: 'status:compatible', family: 'status', terms: ['compatible', 'compatibilidad', 'compatibility'] },
  { id: 'status:evaluable', family: 'status', terms: ['evaluable', 'evaluado', 'evaluated'] },
  // segmentation filters
  { id: 'seg:S1', family: 'seg', terms: ['s1', 'espacial', 'spatial'] },
  { id: 'seg:S2', family: 'seg', terms: ['s2', 'tramos de color', 'color runs', 'color run'] },
  // reason filters
  { id: 'reason:color_missing', family: 'reason', terms: ['sin color', 'color faltante', 'falta de color', 'missing color', 'color missing', 'no color', 'color_missing'] },
  { id: 'reason:no_level1_cords', family: 'reason', terms: ['sin cuerdas de primer nivel', 'sin cuerdas', 'no first level cords', 'no level1 cords', 'no cords', 'primer nivel', 'first level'] },
  { id: 'reason:null_value_in_block', family: 'reason', terms: ['valor nulo en bloque', 'sin valor en bloque', 'null value in block', 'null value block'] },
  { id: 'reason:null_value_in_candidate_stretch', family: 'reason', terms: ['tramo candidato', 'candidate stretch', 'null value in candidate stretch', 'valor nulo en tramo candidato'] },
];

const STOPWORDS = new Set(
  (
    'a al algo ante con contra cual cuales cuanto cuantos cuantas de del desde donde el ella ellos en entre es esa ese eso esta este esto ' +
    'estan hay la las le les lo los me mi mis muestra muestrame dame dime necesito quiero para pero por que se si son su sus sobre tambien tiene tienen un una unas uno unos y o u ' +
    'about all an and any are as at be by can do does for from give how i in is it list me of on or show tell that the their there these this to want was were what when where which who why with ' +
    'no not'
  ).split(' '),
);

/** Every single word that appears in a lexicon phrase: used to turn plurals into the lexicon form. */
const KNOWN = new Set<string>();
const PHRASES = new Map<string, Concept>();
let MAX_WORDS = 1;

function canon(tok: string): string {
  if (tok.length > 3 && tok.endsWith('s') && KNOWN.has(tok.slice(0, -1))) return tok.slice(0, -1);
  if (tok.length > 4 && tok.endsWith('es') && KNOWN.has(tok.slice(0, -2))) return tok.slice(0, -2);
  return tok;
}

for (const c of LEXICON) for (const term of c.terms) for (const w of normalize(term).split(' ')) KNOWN.add(w);
for (const c of LEXICON) {
  for (const term of c.terms) {
    const words = normalize(term).split(' ');
    MAX_WORDS = Math.max(MAX_WORDS, words.length);
    PHRASES.set(words.map(canon).join(' '), c);
  }
}

/** The "QU1001" / "KH0519" codes of a query, written with or without space, padded to four digits. */
function codeOf(prefix: string, digits: string): string {
  return prefix.toUpperCase() + digits.padStart(4, '0');
}

export interface ParsedQuery {
  concepts: Concept[];
  codes: string[];
  free: string[];
}

export function parseQuery(query: string): ParsedQuery {
  const toks = normalize(query).split(' ').filter(Boolean);
  const concepts: Concept[] = [];
  const codes: string[] = [];
  const free: string[] = [];
  let i = 0;
  while (i < toks.length) {
    const m = /^(qu|kh)(\d{1,4})$/.exec(toks[i]);
    if (m) {
      codes.push(codeOf(m[1], m[2]));
      i++;
      continue;
    }
    if ((toks[i] === 'qu' || toks[i] === 'kh') && /^\d{1,4}$/.test(toks[i + 1] ?? '')) {
      codes.push(codeOf(toks[i], toks[i + 1]));
      i += 2;
      continue;
    }
    let hit: Concept | null = null;
    let len = 0;
    for (let n = Math.min(MAX_WORDS, toks.length - i); n >= 1 && !hit; n--) {
      const c = PHRASES.get(toks.slice(i, i + n).map(canon).join(' '));
      if (c) {
        hit = c;
        len = n;
      }
    }
    if (hit) {
      if (!concepts.includes(hit)) concepts.push(hit);
      i += len;
      continue;
    }
    if (!STOPWORDS.has(toks[i])) free.push(toks[i]);
    i++;
  }
  return { concepts, codes, free };
}

const STATUS_WORDS: Record<EntryStatus, string> = {
  compatible: 'compatible',
  not_compatible: 'no compatible not compatible',
  not_evaluable: 'no evaluable not evaluable',
};

function haystack(e: SearchEntry): string[] {
  const parts = [
    e.id,
    e.qu ?? '',
    e.kh ?? '',
    STATUS_WORDS[e.status],
    e.segmentation ?? '',
    e.reason ?? '',
    e.collection ?? '',
    e.provenance ?? '',
    ...e.contrast.flatMap((c) => [c.text_en, c.text_es, c.source]),
    ...e.sources.map((s) => s.name),
  ];
  return normalize(parts.join(' ')).split(' ');
}

const cache = new WeakMap<SearchEntry, string[]>();
function words(e: SearchEntry): string[] {
  let w = cache.get(e);
  if (!w) {
    w = haystack(e);
    cache.set(e, w);
  }
  return w;
}

/** A free token matches a whole word, or is the start of a word when it is long enough to be meaningful. */
function tokenHits(tok: string, w: string[]): boolean {
  const alt = tok.length > 3 && tok.endsWith('s') ? tok.slice(0, -1) : tok;
  return w.some((x) => x === tok || x === alt || (tok.length >= 3 && x.startsWith(alt)));
}

const entryCode = (e: SearchEntry): string => (e.qu ?? e.id.split('.')[0]).toUpperCase();

function passes(e: SearchEntry, byFamily: Map<Family, Concept[]>, codes: string[]): boolean {
  if (codes.length && !codes.some((c) => entryCode(e) === c || (e.kh ?? '').toUpperCase() === c)) return false;
  const st = byFamily.get('status');
  if (st && !st.some((c) => (c.id === 'status:evaluable' ? e.status !== 'not_evaluable' : c.id === `status:${e.status}`))) return false;
  const sg = byFamily.get('seg');
  if (sg && !sg.some((c) => c.id === `seg:${e.segmentation ?? ''}`)) return false;
  const rs = byFamily.get('reason');
  if (rs && !rs.some((c) => c.id === `reason:${e.reason ?? ''}`)) return false;
  return true;
}

/** The whole answer for one question. Out of scope means: it names no khipu concept or code and some of its words are not in the index. */
export function search(index: SearchIndex | null, query: string): Outcome {
  const q = parseQuery(query);
  if (!q.concepts.length && !q.codes.length && !q.free.length) return { kind: 'empty' };
  const entries = index?.entries ?? [];
  const wordsHit = q.free.map((tok) => entries.some((e) => tokenHits(tok, words(e))));
  // without a khipu concept or code, every word of the question has to be a word of the index: one common word is not enough
  const inScope = q.concepts.length > 0 || q.codes.length > 0 || (q.free.length > 0 && wordsHit.every(Boolean));
  if (!inScope) return { kind: 'out_of_scope' };

  const byFamily = new Map<Family, Concept[]>();
  for (const c of q.concepts) if (c.family !== 'topic') byFamily.set(c.family, [...(byFamily.get(c.family) ?? []), c]);
  const scored: { e: SearchEntry; score: number; at: number }[] = [];
  entries.forEach((e, at) => {
    if (!passes(e, byFamily, q.codes)) return;
    const w = words(e);
    if (!q.free.every((tok) => tokenHits(tok, w))) return;
    const exact = q.codes.length ? 10 : 0;
    scored.push({ e, score: exact + q.free.length, at });
  });
  scored.sort((a, b) => b.score - a.score || a.at - b.at);
  return { kind: 'ok', results: scored.map((s) => s.e) };
}
