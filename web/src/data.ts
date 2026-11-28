// data.ts: loads khipu views from data/ (pipeline output) and falls back to fixtures/ while data/ is empty.
import type { KhipuView } from './types';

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
    const v = (fromData ? await getJson(`data/${name}.json`) : null) ?? (await getJson(`fixtures/${name}.json`));
    if (isView(v)) out.push(v);
  }
  return out;
}

export function describeCordValue(v: number | null): string {
  return v === null ? 'empty' : String(v);
}
