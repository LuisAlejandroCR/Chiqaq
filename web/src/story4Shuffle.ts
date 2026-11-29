// story4Shuffle.ts: the shuffle by hand of story scene 4: one N0 permutation of QU1001 (whole cords move, color and value
// together; the S1 group id of each position stays, PREREGISTRO.md section 6) scored with the S2 statistic of the pipeline. It is a
// line-by-line port of pipeline/rule.py (runs, recode, alternating_windows, g2_ok, g3 without the contiguous row, evaluate) and
// pipeline/score.py (score_record, statistic) for records with every color, value and group id, as QU1001 has; exact fractions
// (BigInt) wherever the pipeline uses Fraction, so a shuffle lands on the same statistic as the published null. No DOM.

export interface SCord {
  color: string;
  value: number;
  group: number;
}

const GROUPS = 6; // G1: six consecutive S2 groups
const UNIT = 40; // G2: multiples of 40
const COLOR_CAP = 6;
const MIN_CORDS = 6;

/** An exact fraction n / d (d > 0), normalised. */
interface Frac {
  n: bigint;
  d: bigint;
}
const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
};
const fr = (n: bigint | number, d: bigint | number = 1n): Frac => {
  let N = BigInt(n);
  let D = BigInt(d);
  if (D < 0n) [N, D] = [-N, -D];
  const g = gcd(N, D);
  return { n: N / g, d: D / g };
};
const add = (a: Frac, b: Frac): Frac => fr(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Frac, b: Frac): Frac => fr(a.n * b.d - b.n * a.d, a.d * b.d);
const cmp = (a: Frac, b: Frac): number => {
  const x = a.n * b.d - b.n * a.d;
  return x < 0n ? -1 : x > 0n ? 1 : 0;
};
/** float(Fraction): both parts are exact doubles here (well under 2^53), so one division rounds correctly, as Python does. */
const toNum = (a: Frac): number => Number(a.n) / Number(a.d);

type Run = [number, number];

/** Maximal runs of equal consecutive keys as [first, last] index pairs. */
export function runs<T>(keys: T[]): Run[] {
  const out: Run[] = [];
  let start = -1;
  keys.forEach((k, i) => {
    if (start >= 0 && k !== keys[start]) {
      out.push([start, i - 1]);
      start = -1;
    }
    if (start < 0) start = i;
  });
  if (start >= 0) out.push([start, keys.length - 1]);
  return out;
}

/** Recode in order of first appearance: A, B, C... as 0, 1, 2... */
function recode(codes: string[]): number[] {
  const seen = new Map<string, number>();
  return codes.map((c) => {
    if (!seen.has(c)) seen.set(c, seen.size);
    return seen.get(c) as number;
  });
}

/** Start indexes of n consecutive groups that read A B A B ... (exactly two codes). */
export function alternatingWindows(codes: string[], n = GROUPS): number[] {
  const r = recode(codes);
  const out: number[] = [];
  for (let i = 0; i <= r.length - n; i++) {
    if (r[i] === r[i + 1]) continue;
    let ok = true;
    for (let j = 0; j < n; j++) if (r[i + j] !== r[i + (j % 2)]) ok = false;
    if (ok) out.push(i);
  }
  return out;
}

/** Longest run of consecutive items that strictly alternate between two codes (a lone item is 1). */
export function alternatingRun(codes: string[]): number {
  let best = 0;
  let cur = 0;
  codes.forEach((c, j) => {
    if (j === 0) cur = 1;
    else if (c === codes[j - 1]) cur = 1;
    else if (cur >= 2 && c === codes[j - 2]) cur += 1;
    else cur = 2;
    best = Math.max(best, cur);
  });
  return best;
}

const g2ok = (values: number[]): boolean => values.length > 0 && 10 * values.filter((v) => v % UNIT === 0).length >= 7 * values.length;

/** Smallest |B - A| with B = fixed + S and A = free minus S (S a subset of free, A non-empty); null when none. */
function closestSplit(free: number[], fixed: number): number | null {
  const total = free.reduce((a, b) => a + b, 0);
  const reach = new Uint8Array(total + 1);
  reach[0] = 1;
  for (const s of free) for (let i = total; i >= s; i--) if (reach[i - s]) reach[i] = 1;
  reach[total] ^= 1; // S = all of free would leave block A empty
  const lo = Math.max(0, Math.min(Math.floor((total - fixed) / 2), total));
  let best: number | null = null;
  for (let i = lo; i >= 0; i--)
    if (reach[i]) {
      best = Math.abs(fixed - total + 2 * i);
      break;
    }
  for (let i = lo; i <= total; i++)
    if (reach[i]) {
      const c = Math.abs(fixed - total + 2 * i);
      best = best === null ? c : Math.min(best, c);
      break;
    }
  return best;
}

/** G3 over segment sums: the smallest relative block difference (exact) and whether it is within 10 %. */
function g3(sums: number[], stretch: Set<number>): { ok: boolean; best: Frac | null } {
  const total = sums.reduce((a, b) => a + b, 0);
  const fixed = [...stretch].reduce((a, i) => a + sums[i], 0);
  const others = sums.map((_, i) => i).filter((i) => !stretch.has(i));
  const small = others.filter((i) => total >= 10 * sums[i]);
  const options: number[][] = [[], ...small.map((i) => [i])];
  for (let x = 0; x < small.length; x++)
    for (let y = x + 1; y < small.length; y++) if (total >= 10 * (sums[small[x]] + sums[small[y]])) options.push([small[x], small[y]]);
  let best: Frac | null = null;
  for (const res of options) {
    const free = others.filter((i) => !res.includes(i)).map((i) => sums[i]);
    if (!free.length) continue;
    const diff = closestSplit(free, fixed);
    if (diff === null) continue;
    const twice = fixed + free.reduce((a, b) => a + b, 0) + diff; // 2 x the larger block
    const rel = twice ? fr(2 * diff, twice) : fr(0);
    if (best === null || cmp(rel, best) < 0) best = rel;
  }
  return { ok: best !== null && cmp(best, fr(1, 10)) <= 0, best };
}

type Seg = 'S1' | 'S2';

function passingWindows(cords: SCord[], s2g: Run[], windows: number[], segments: Run[], seg: Seg): Map<number, Frac> {
  const sums = segments.map(([x, y]) => cords.slice(x, y + 1).reduce((a, c) => a + c.value, 0));
  const passing = new Map<number, Frac>();
  for (const w of windows) {
    const a = s2g[w][0];
    const b = s2g[w + GROUPS - 1][1];
    if (!g2ok(cords.slice(a, b + 1).map((c) => c.value))) continue;
    const r = g3(sums, stretchOf(segments, a, b, seg));
    if (r.ok && r.best) passing.set(w, r.best);
  }
  return passing;
}

const stretchOf = (segments: Run[], a: number, b: number, seg: Seg): Set<number> =>
  new Set(segments.flatMap(([x, y], k) => ((seg === 'S2' ? x >= a && y <= b : x <= b && y >= a) ? [k] : [])));

export interface Verdict2 {
  status: 'compatible' | 'not_compatible';
  window: number | null;
}

/** The S2 verdict of PREREGISTRO.md for a record with every color, value and group id (evaluate() of rule.py). */
export function verdictS2(cords: SCord[]): Verdict2 {
  if (cords.length < MIN_CORDS) return { status: 'not_compatible', window: null };
  const colors = cords.map((c) => c.color);
  const s2g = runs(colors);
  const s1g = runs(cords.map((c) => c.group));
  const windows = alternatingWindows(s2g.map(([a]) => colors[a]));
  if (!windows.length) return { status: 'not_compatible', window: null };
  const pass2 = passingWindows(cords, s2g, windows, s2g, 'S2');
  const pass1 = passingWindows(cords, s2g, windows, s1g, 'S1');
  const s2cuts = new Set(s2g.map(([a]) => a - 1));
  const strong: number[] = [];
  for (const w of pass1.keys()) {
    if (!pass2.has(w)) continue;
    const a = s2g[w][0];
    const b = s2g[w + GROUPS - 1][1];
    if (s1g.every(([x]) => !(a < x && x <= b) || s2cuts.has(x - 1))) strong.push(w);
  }
  const keyMin = (ks: number[], val: (k: number) => Frac): number =>
    ks.reduce((m, k) => {
      const c = cmp(val(k), val(m));
      return c < 0 || (c === 0 && k < m) ? k : m;
    });
  const shared = strong.length ? keyMin(strong, (k) => add(pass1.get(k) as Frac, pass2.get(k) as Frac)) : null;
  if (!pass2.size) return { status: 'not_compatible', window: null };
  const w = shared !== null ? shared : keyMin([...pass2.keys()], (k) => pass2.get(k) as Frac);
  return { status: 'compatible', window: w };
}

/** The S2 statistic (score_record(...).statistic): mean of the non-null parts read on the stretch, 0 when none applies. */
export function statisticS2(cords: SCord[]): number {
  const v = verdictS2(cords);
  const colors = cords.map((c) => c.color);
  const s2g = runs(colors);
  const s1g = runs(cords.map((c) => c.group));
  const codes = s2g.map(([a]) => colors[a]);
  const color = codes.length ? fr(Math.min(alternatingRun(codes), COLOR_CAP), COLOR_CAP) : null;
  const windows = v.status === 'compatible' && v.window !== null ? [v.window] : alternatingWindows(codes);
  const sums = s2g.map(([x, y]) => cords.slice(x, y + 1).reduce((a, c) => a + c.value, 0));
  let best: number | null = null;
  for (const w of windows) {
    const a = s2g[w][0];
    const b = s2g[w + GROUPS - 1][1];
    const vals = cords.slice(a, b + 1).map((c) => c.value);
    const parts: Frac[] = [];
    const r = g3(sums, stretchOf(s2g, a, b, 'S2')).best;
    if (r) parts.push(sub(fr(1), r));
    const c1 = new Set(s1g.map(([x]) => x).filter((x) => a < x && x <= b));
    const c2 = new Set(s2g.map(([x]) => x).filter((x) => a < x && x <= b));
    const union = new Set([...c1, ...c2]);
    if (union.size) parts.push(fr([...c1].filter((x) => c2.has(x)).length, union.size));
    if (color) parts.push(color);
    parts.push(fr(vals.filter((x) => x % UNIT === 0).length, vals.length));
    const tot = parts.reduce((s, p) => add(s, p), fr(0));
    const st = toNum(fr(tot.n, tot.d * BigInt(parts.length)));
    if (best === null || st > best) best = st;
  }
  if (best === null) return color ? toNum(color) : 0;
  return best;
}

/** One N0 shuffle: cord i of the result takes the color and value of cord order[i]; the group id of position i stays. */
export const permute = (cords: SCord[], order: number[]): SCord[] =>
  order.map((j, i) => ({ color: cords[j].color, value: cords[j].value, group: cords[i].group }));

/** A uniform random order of n cords (Fisher-Yates) from a source of numbers in [0, 1). */
export function randomOrder(n: number, rnd: () => number = Math.random): number[] {
  const o = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}

/** The cords of a compare document as SCords, or null when any color, value or group id is missing (the port covers only those). */
export function scordsOf(cords: { color: string | null; value: number | null; group_s1: number | null }[]): SCord[] | null {
  if (cords.some((c) => c.color === null || c.value === null || c.group_s1 === null)) return null;
  return cords.map((c) => ({ color: c.color as string, value: c.value as number, group: c.group_s1 as number }));
}
