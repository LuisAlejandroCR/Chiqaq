// data.ts: loads khipu views from data/ (pipeline output) and falls back to fixtures/ while data/ is empty.
import type { Corpus, KhipuView } from './types';
import { t } from './i18n';

const BASE = import.meta.env.BASE_URL;
const DEFAULT_NAMES = ['QU1001', 'placeholder_compatible_full', 'placeholder_not_compatible', 'placeholder_not_evaluable'];

async function getJson(path: string): Promise<unknown | null> {
  try {
    const r = await fetch(BASE + path, { cache: 'no-cache' });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

function isView(x: unknown): x is KhipuView {
  const v = x as KhipuView;
  return !!v && typeof v.id === 'string' && Array.isArray(v.cords) && Array.isArray(v.groups) && 'placeholder' in v;
}

export async function loadViews(): Promise<KhipuView[]> {
  const idx = __HAS_DATA__ ? await getJson('data/index.json') : null;
  const fromData = Array.isArray(idx) && idx.length > 0;
  const names = fromData ? (idx as string[]).filter((n) => typeof n === 'string') : DEFAULT_NAMES;
  const out: KhipuView[] = [];
  for (const n of names) {
    const name = n.replace(/\.json$/, '');
    const fromDir = fromData ? await getJson(`data/${name}.json`) : null;
    const v = fromDir ?? (await getJson(`fixtures/${name}.json`));
    if (isView(v)) out.push({ ...v, file: `${fromDir ? 'data' : 'fixtures'}/${name}.json` });
  }
  return out;
}

export function describeCordValue(v: number | null): string {
  return v === null ? t('cord.empty') : String(v);
}

function isCorpus(x: unknown): x is Corpus {
  const c = x as Corpus;
  return !!c && typeof c.records === 'number' && !!c.segmentations?.S1 && !!c.segmentations?.S2 && !!c.control && !!c.lowest_p;
}

/** Corpus totals of the real run; null when data/ is absent (the page then falls back to the fixtures and says PLACEHOLDER). */
export async function loadCorpus(): Promise<Corpus | null> {
  if (!__HAS_DATA__) return null;
  const c = await getJson('data/corpus.json');
  return isCorpus(c) ? c : null;
}
