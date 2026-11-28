// search.ts: in-memory search over the same-origin search index: loading, ES/EN lexicon with synonyms, closed scope, ranking.
// Pure logic with no DOM, so it runs in the test runner; every figure shown comes from the index entries, never from this file.
// The index format is contracts/search_index.schema.json (entry types: khipu, finding, source).

export interface Text {
  en: string;
  es: string;
}
export type Status = 'compatible' | 'not_compatible' | 'not_evaluable';
export type Seg = 'S1' | 'S2';

export interface ContrastItem {
  kind: 'null' | 'erratum' | 'external';
  relation?: 'origin' | 'differs';
  segmentation?: Seg;
  figures?: { p: number | null; p_bh: number | null };
  source_id?: string;
  text: Text;
  url: string;
}
interface Provenance {
  fuente: Text;
  url: string;
  consultado: string;
}
export interface SegRecord {
  status: Status;
  reason: string | null;
  reason_label?: Text;
  p: number | null;
  p_bh: number | null;
  view: string;
}
export interface KhipuEntry extends Provenance {
  type: 'khipu';
  id: string;
  qu: string;
  kh: string | null;
  collection: string | null;
  provenance: string | null;
  control: boolean;
  segmentations: Partial<Record<Seg, SegRecord>>;
  contrast: ContrastItem[];
}
export interface FindingEntry extends Provenance {
  type: 'finding';
  id: string;
  segmentation: Seg;
  records: number;
  counts: Record<Status, number>;
  reasons: Record<string, number>;
  p_global: number | null;
  survivors_bh: number;
  title: Text;
  contrast: ContrastItem[];
}
export interface SourceEntry extends Provenance {
  type: 'source';
  id: string;
  name: string;
  title: string;
  identifier?: string;
  license: string;
  license_url: string;
}
export type Result = KhipuEntry | FindingEntry;
export interface SearchIndex {
  generated: string;
  results: Result[];
  sources: Record<string, SourceEntry>;
}

/** BH threshold of the preregistration (same value as corpus.json q); a test keeps the two equal. */
export const Q_BH = 0.05;

export type Outcome = { kind: 'empty' } | { kind: 'out_of_scope' } | { kind: 'ok'; results: Result[] };

const STATUSES: readonly string[] = ['compatible', 'not_compatible', 'not_evaluable'];
const SEGS: readonly Seg[] = ['S1', 'S2'];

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

const isText = (x: unknown): x is Text => !!x && typeof (x as Text).en === 'string' && typeof (x as Text).es === 'string';

/** Keeps the entries the page knows how to show; anything malformed is dropped instead of breaking the whole search. */
export function parseIndex(x: unknown): SearchIndex | null {
  const o = x as { generated?: string; entries?: unknown[] } | null;
  if (!o || !Array.isArray(o.entries)) return null;
  const results: Result[] = [];
  const sources: Record<string, SourceEntry> = {};
  for (const raw of o.entries) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const e = raw as Record<string, any> | null;
    if (!e || typeof e.id !== 'string') continue;
    if (typeof e.fuente === 'string') e.fuente = { en: e.fuente, es: e.fuente };
    const contrast = Array.isArray(e.contrast) ? e.contrast.filter((c: ContrastItem) => c && isText(c.text) && typeof c.url === 'string') : [];
    if (e.type === 'khipu' && typeof e.qu === 'string' && e.segmentations && typeof e.segmentations === 'object') {
      const segmentations: Partial<Record<Seg, SegRecord>> = {};
      for (const s of SEGS) {
        const r = e.segmentations[s];
        if (r && STATUSES.includes(r.status)) segmentations[s] = r;
      }
      results.push({ ...(e as KhipuEntry), kh: e.kh ?? null, collection: e.collection ?? null, provenance: e.provenance ?? null, control: !!e.control, segmentations, contrast });
    } else if (e.type === 'finding' && isText(e.title) && e.counts) {
      results.push({ ...(e as FindingEntry), reasons: e.reasons ?? {}, contrast });
    } else if (e.type === 'source' && typeof e.name === 'string') {
      sources[e.id] = e as SourceEntry;
    }
  }
  return { generated: String(o.generated ?? ''), results, sources };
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

/** Where a link of the index points: an absolute web link, a file the site publishes under data/, a file of the repository, or nowhere. */
export function resolveUrl(u: string, base: string, repo: string): string | null {
  try {
    const abs = new URL(u);
    return abs.protocol === 'https:' ? abs.href : null;
  } catch {
    /* not absolute: a path of this site or of the repository */
  }
  if (u.startsWith('data/')) return base + u;
  return repo ? `${repo}/blob/main/${u}` : null;
}

// ---- lexicon: each concept lists its ES and EN terms; plurals are resolved by canon() ----
type Family = 'topic' | 'status' | 'seg' | 'reason' | 'flag';
interface Concept {
  id: string;
  family: Family;
  terms: string[];
  /** When set, the concept limits the answer to this kind of entry. */
  only?: Result['type'];
}

const LEXICON: Concept[] = [
  { id: 'khipu', family: 'topic', only: 'khipu', terms: ['khipu', 'quipu', 'kipu', 'qhipu'] },
  { id: 'cord', family: 'topic', terms: ['cuerda', 'cord', 'cuerda principal', 'primary cord'] },
  { id: 'pendant', family: 'topic', terms: ['colgante', 'pendant'] },
  { id: 'knot', family: 'topic', terms: ['nudo', 'knot', 'nudo largo', 'long knot', 'nudo simple', 'single knot', 'nudo en ocho', 'figure eight', 'figure eight knot'] },
  { id: 'color', family: 'topic', terms: ['color', 'colour'] },
  { id: 'group', family: 'topic', terms: ['grupo', 'group', 'bloque', 'block', 'tramo', 'run'] },
  { id: 'signature', family: 'topic', terms: ['firma', 'signature', 'modelo', 'model', 'huanuco', 'huanuco 1549', 'locke', 'decimal'] },
  { id: 'stat', family: 'topic', terms: ['p', 'valor p', 'p value', 'p bh', 'bh', 'p global', 'benjamini hochberg', 'estadistico', 'statistic', 'significancia', 'significance'] },
  { id: 'null', family: 'topic', terms: ['nulo', 'null', 'azar', 'chance', 'permutacion', 'permutation', 'mezcla', 'shuffle', 'shuffled', 'mezclado'] },
  { id: 'finding', family: 'topic', only: 'finding', terms: ['hallazgo', 'finding', 'corpus', 'sobrevive', 'survivor', 'survive', 'superviviente'] },
  { id: 'analysis', family: 'topic', terms: ['analisis', 'analysis', 'filtro', 'gate', 'umbral', 'threshold', 'correccion', 'correction'] },
  { id: 'control', family: 'flag', terms: ['control'] },
  { id: 'project', family: 'topic', terms: ['chiqaq'] },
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
  { id: 'reason:color_missing', family: 'reason', terms: ['sin color', 'color faltante', 'falta de color', 'missing color', 'color missing', 'no color'] },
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
    const m = /^(qu|kh)(\d{1,5})$/.exec(toks[i]);
    if (m) {
      codes.push(codeOf(m[1], m[2]));
      i++;
      continue;
    }
    if ((toks[i] === 'qu' || toks[i] === 'kh') && /^\d{1,5}$/.test(toks[i + 1] ?? '')) {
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

const STATUS_WORDS: Record<Status, string> = {
  compatible: 'compatible',
  not_compatible: 'no compatible not compatible',
  not_evaluable: 'no evaluable not evaluable',
};

const textOf = (t: Text): string => `${t.en} ${t.es}`;

function haystack(e: Result): string[] {
  const parts: string[] = [e.id, textOf(e.fuente), ...e.contrast.map((c) => textOf(c.text))];
  if (e.type === 'khipu') {
    parts.push(e.qu, e.kh ?? '', e.collection ?? '', e.provenance ?? '');
    for (const [seg, r] of Object.entries(e.segmentations)) {
      parts.push(seg, STATUS_WORDS[r.status], r.reason ?? '', r.reason_label ? textOf(r.reason_label) : '');
    }
  } else {
    parts.push(e.segmentation, textOf(e.title), ...Object.keys(e.reasons));
    for (const s of Object.keys(e.counts) as Status[]) if (e.counts[s] > 0) parts.push(STATUS_WORDS[s]);
  }
  return normalize(parts.join(' ')).split(' ');
}

const cache = new WeakMap<Result, string[]>();
function words(e: Result): string[] {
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

function statusMatches(e: Result, id: string): boolean {
  const want = id.slice('status:'.length);
  if (e.type === 'khipu') return Object.values(e.segmentations).some((r) => (want === 'evaluable' ? r.status !== 'not_evaluable' : r.status === want));
  return want === 'evaluable' ? e.counts.compatible + e.counts.not_compatible > 0 : (e.counts[want as Status] ?? 0) > 0;
}

function passes(e: Result, byFamily: Map<Family, Concept[]>, codes: string[], only: Set<Result['type']>): boolean {
  if (only.size && !only.has(e.type)) return false;
  if (codes.length && !(e.type === 'khipu' && codes.some((c) => e.qu.toUpperCase() === c || (e.kh ?? '').toUpperCase() === c))) return false;
  const st = byFamily.get('status');
  if (st && !st.some((c) => statusMatches(e, c.id))) return false;
  const sg = byFamily.get('seg');
  if (sg && !sg.some((c) => (e.type === 'khipu' ? c.id.slice(4) in e.segmentations : c.id === `seg:${e.segmentation}`))) return false;
  if (byFamily.has('flag') && !(e.type === 'khipu' && e.control)) return false;
  const rs = byFamily.get('reason');
  if (rs && !rs.some((c) => (e.type === 'khipu' ? Object.values(e.segmentations).some((r) => c.id === `reason:${r.reason}`) : (e.reasons[c.id.slice(7)] ?? 0) > 0))) return false;
  return true;
}

/** The whole answer for one question. Out of scope means: it names no khipu concept or code and some of its words are not in the index. */
export function search(index: SearchIndex | null, query: string): Outcome {
  const q = parseQuery(query);
  if (!q.concepts.length && !q.codes.length && !q.free.length) return { kind: 'empty' };
  const entries = index?.results ?? [];
  const wordsHit = q.free.map((tok) => entries.some((e) => tokenHits(tok, words(e))));
  // without a khipu concept or code, every word of the question has to be a word of the index: one common word is not enough
  const inScope = q.concepts.length > 0 || q.codes.length > 0 || (q.free.length > 0 && wordsHit.every(Boolean));
  if (!inScope) return { kind: 'out_of_scope' };

  const byFamily = new Map<Family, Concept[]>();
  const only = new Set<Result['type']>();
  for (const c of q.concepts) {
    if (c.only) only.add(c.only);
    if (c.family !== 'topic') byFamily.set(c.family, [...(byFamily.get(c.family) ?? []), c]);
  }
  const scored: { e: Result; score: number; at: number }[] = [];
  entries.forEach((e, at) => {
    if (!passes(e, byFamily, q.codes, only)) return;
    const w = words(e);
    if (!q.free.every((tok) => tokenHits(tok, w))) return;
    scored.push({ e, score: (q.codes.length ? 10 : 0) + q.free.length, at });
  });
  scored.sort((a, b) => b.score - a.score || a.at - b.at);
  return { kind: 'ok', results: scored.map((s) => s.e) };
}
