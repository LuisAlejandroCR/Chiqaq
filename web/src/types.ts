// types.ts: TypeScript shape of the khipu view contract (DESIGN.md section 7, contracts/khipu_view.schema.json).
export type Rgb = [number, number, number];
export interface Cord {
  order: number;
  color: string | null;
  rgb: Rgb | Rgb[] | null;
  value: number | null;
  group_s1: number | null;
  group_s2: number | null;
}
export interface Group {
  seg: 'S1' | 'S2';
  from: number;
  to: number;
  sum: number | null;
}
export interface NullSummary {
  n: number;
  bins: number[];
  observed: number;
  p: number;
  p_bh: number;
}
export interface KhipuView {
  id: string;
  kh: string | null;
  status: 'compatible' | 'not_compatible' | 'not_evaluable';
  reason: string | null;
  segmentation?: 'S1' | 'S2';
  cords: Cord[];
  groups: Group[];
  score: { sum: number | null; structure: number | null; color: number | null; round: number | null } | null;
  null: NullSummary | null;
  rank: number | null;
  placeholder: boolean;
  /** Published path the view was read from (e.g. data/QU1001.S2.json); set by data.ts at load time. */
  file?: string;
}

/** Per-segmentation totals of the corpus run (public/data/corpus.json, derived from the pipeline summary). */
export interface CorpusSeg {
  compatible: number;
  not_compatible: number;
  not_evaluable: number;
  not_evaluable_reasons: Record<string, number>;
  evaluable: number;
  survivors_bh: number;
  p_global: number;
}
export interface Corpus {
  records: number;
  source: string;
  shuffles: number;
  seed: number;
  q: number;
  segmentations: { S1: CorpusSeg; S2: CorpusSeg };
  control: { id: string; S1: string; S2: string; strong: boolean };
  lowest_p: { id: string; kh: string | null; segmentation: 'S1' | 'S2'; status: string; observed: number; p: number; p_bh: number };
}
