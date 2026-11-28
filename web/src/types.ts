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
}
