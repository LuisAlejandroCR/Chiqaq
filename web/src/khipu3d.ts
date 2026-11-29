// khipu3d.ts: Chiqaq khipus drawn in 3D on a 2D canvas with our own perspective projection (no library, no model download).
// Rotates with pointer drag, arrow keys and buttons; draws only when something changes. The shape follows the "Quipu" model by Daganibulo (CC BY-NC 4.0), credited under the canvas.
import { t, type Key } from './i18n';
import { el } from './util';
import type { Rgb } from './types';
import { colorStops, knotsFor, layoutPanels, mainCord, pendant, anchorXs, project, STEPS, type Panel, type V3, type View } from './khipu3dMath';

const MODEL_URL = 'https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f';
const LICENSE_URL = 'https://creativecommons.org/licenses/by-nc/4.0/';
const BASE = import.meta.env.BASE_URL;
const PITCH = 0.16;
const STEP = 0.18;
const AUTO_AMP = 0.5;

interface DrawCord {
  rgb: Rgb | Rgb[] | null;
  value: number | null;
}
interface Item {
  id: string;
  cords: DrawCord[];
}

const isRgb = (c: unknown): c is Rgb => Array.isArray(c) && c.length === 3 && c.every((n) => typeof n === 'number');

/** Reads the cords of an untrusted payload (a fetched view or an event detail); null when it is not a khipu. */
export function readItem(x: unknown): Item | null {
  const o = x as { id?: unknown; cords?: unknown } | null;
  if (!o || typeof o.id !== 'string' || !Array.isArray(o.cords)) return null;
  const cords = (o.cords as unknown[]).map((c): DrawCord => {
    const k = (c ?? {}) as { rgb?: unknown; value?: unknown };
    const rgb = isRgb(k.rgb) ? k.rgb : Array.isArray(k.rgb) && k.rgb.every(isRgb) && k.rgb.length ? (k.rgb as Rgb[]) : null;
    return { rgb, value: typeof k.value === 'number' ? k.value : null };
  });
  return { id: o.id, cords };
}

async function getJson(path: string): Promise<unknown | null> {
  try {
    const r = await fetch(BASE + path);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

function linked(text: string, href: string): HTMLAnchorElement {
  const a = el('a', 'k3-link', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

/** The credit line: {model} and {lic} of the translated sentence become links. */
function creditLine(): HTMLElement {
  const p = el('p');
  for (const part of t('k3.credit' as Key).split(/(\{model\}|\{lic\})/)) {
    if (part === '{model}') p.append(linked(t('k3.model' as Key), MODEL_URL));
    else if (part === '{lic}') p.append(linked(t('k3.lic' as Key), LICENSE_URL));
    else if (part) p.append(document.createTextNode(part));
  }
  return p;
}

export function buildKhipu3d(host: HTMLElement | null): void {
  if (!host) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const h2 = el('h2', undefined, t('k3.h2' as Key));
  h2.id = 'h3d';
  const why = el('p', 'k3-why', t('k3.why' as Key));
  why.dataset.extra = '';
  const wrap = el('div', 'k3-wrap');
  const canvas = el('canvas', 'k3-canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  const status = el('p', 'k3-status', t('k3.loading' as Key));
  status.setAttribute('role', 'status');
  wrap.append(canvas, status);

  const controls = el('div', 'k3-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', t('k3.rotate' as Key));
  const label = el('span', 'k3-rotate', t('k3.rotate' as Key));
  const left = el('button', 'btn k3-btn', '◀');
  const right = el('button', 'btn k3-btn', '▶');
  left.type = right.type = 'button';
  left.setAttribute('aria-label', t('k3.left' as Key));
  right.setAttribute('aria-label', t('k3.right' as Key));
  controls.append(label, left, right);

  const credit = el('div', 'k3-credit ref');
  credit.append(creditLine(), el('p', undefined, t('k3.changes' as Key)));
  host.append(h2, why, wrap, controls, credit);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    status.textContent = t('k3.fail' as Key);
    canvas.dataset.cords = '0';
    return;
  }

  let items: Item[] = [];
  let userYaw = 0.25;
  let auto = !reduced;
  let visible = true;
  let raf = 0;
  let eventSeen = false;

  const currentYaw = (now: number): number => userYaw + (auto ? AUTO_AMP * Math.sin(now / 2800) : 0);
  const animating = (): boolean => auto && visible && !document.hidden;

  function describe(): void {
    const [a, b] = items;
    if (!a) return;
    const label2 = b
      ? t('k3.aria.two' as Key, { a: a.id, na: a.cords.length, b: b.id, nb: b.cords.length })
      : t('k3.aria.one' as Key, { a: a.id, na: a.cords.length });
    canvas.setAttribute('aria-label', label2);
    canvas.dataset.cords = String(items.reduce((s, i) => s + i.cords.length, 0));
  }

  function palette() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string, d: string): string => cs.getPropertyValue(n).trim() || d;
    return { ink: v('--ink', '#1f1a16'), muted: v('--ink-muted', '#5e554b'), font: v('--font-mono', 'monospace') };
  }

  function draw(now: number): void {
    const width = Math.max(240, Math.round(wrap.clientWidth || host!.clientWidth || 320));
    const { panels, height } = layoutPanels(width, Math.max(1, items.length));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.height = `${height}px`;
    }
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, width, height);
    if (!items.length) return;
    const pal = palette();
    const view: View = { yaw: currentYaw(now), pitch: PITCH };
    items.forEach((it, i) => drawKhipu(ctx!, it, { ...panels[i], y: panels[i].y + 34, h: panels[i].h - 34 }, view, pal, panels[i]));
  }

  function frame(now: number): void {
    raf = 0;
    draw(now);
    if (animating()) request();
  }
  function request(): void {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function turn(by: number): void {
    userYaw = currentYaw(performance.now()) + by;
    auto = false;
    request();
  }

  left.addEventListener('click', () => turn(-STEP));
  right.addEventListener('click', () => turn(STEP));
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') turn(-STEP);
    else if (e.key === 'ArrowRight') turn(STEP);
    else return;
    e.preventDefault();
  });

  let dragX: number | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    userYaw = currentYaw(performance.now());
    auto = false;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    userYaw += (e.clientX - dragX) * 0.009;
    dragX = e.clientX;
    request();
  });
  const endDrag = (): void => {
    dragX = null;
    canvas.classList.remove('is-dragging');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  new ResizeObserver(() => request()).observe(wrap);
  new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    if (visible) request();
  }).observe(canvas);
  document.addEventListener('visibilitychange', request);
  new MutationObserver(request).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', request);
  void document.fonts?.ready.then(request);

  function setItems(next: Item[]): void {
    items = next;
    status.hidden = true;
    describe();
    request();
  }

  document.addEventListener('chiqaq:compare', (e) => {
    const d = (e as CustomEvent).detail as { a?: unknown; b?: unknown } | null;
    const a = readItem(d?.a);
    if (!a) return;
    eventSeen = true;
    const b = d?.b ? readItem(d.b) : null;
    setItems(b ? [a, b] : [a]);
  });

  void (async () => {
    const v = (await getJson('data/QU1001.S1.json')) ?? (await getJson('fixtures/QU1001.json'));
    const it = readItem(v);
    if (eventSeen) return;
    if (!it) {
      status.textContent = t('k3.fail' as Key);
      canvas.dataset.cords = '0';
      return;
    }
    setItems([it]);
  })();
}

type Pal = { ink: string; muted: string; font: string };

function rgbCss([r, g, b]: Rgb, a = 1): string {
  return `rgba(${r},${g},${b},${a})`;
}

/** Draws one khipu (title, primary cord, pendants sorted far to near, knots) inside its panel. */
function drawKhipu(ctx: CanvasRenderingContext2D, item: Item, area: Panel, view: View, pal: Pal, titlePanel: Panel): void {
  ctx.font = `600 16px ${pal.font}`;
  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t('k3.title' as Key, { id: item.id, n: item.cords.length }), titlePanel.x + titlePanel.w / 2, titlePanel.y + 24);

  const neutral: Rgb = [140, 128, 112];
  const xs = anchorXs(item.cords.length);
  const lineW = (s: number, u: number): number => Math.max(1.6, s * u);
  const outline = 'rgba(31,26,22,0.55)';

  interface Job {
    depth: number;
    run: () => void;
  }
  const jobs: Job[] = [];
  const proj = (pts: V3[]) => pts.map((p) => project(p, view, area));

  const main = mainCord();
  const mp = proj(main);
  jobs.push({
    depth: mp.reduce((s, p) => s + p.depth, 0) / mp.length,
    run: () => {
      path(ctx, mp);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW(mp[Math.floor(mp.length / 2)].s, 0.04);
      ctx.stroke();
      ctx.strokeStyle = rgbCss([120, 98, 72]);
      ctx.lineWidth = lineW(mp[Math.floor(mp.length / 2)].s, 0.028);
      ctx.stroke();
    },
  });

  item.cords.forEach((c, i) => {
    const pts3 = pendant(xs[i], i, STEPS);
    const pp = proj(pts3);
    const depth = pp.reduce((s, p) => s + p.depth, 0) / pp.length;
    const cols = colorStops(c.rgb, neutral);
    jobs.push({
      depth,
      run: () => {
        const mid = pp[Math.floor(pp.length / 2)].s;
        const fog = Math.min(1, Math.max(0.62, 1.3 - 0.4 * (depth - 3.7)));
        ctx.globalAlpha = fog;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        path(ctx, pp);
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW(mid, 0.022) + 1.6;
        ctx.stroke();
        if (cols.length === 1) {
          path(ctx, pp);
          ctx.strokeStyle = rgbCss(cols[0]);
          ctx.lineWidth = lineW(mid, 0.022);
          ctx.stroke();
        } else {
          for (let k = 0; k < pp.length - 1; k++) {
            ctx.beginPath();
            ctx.moveTo(pp[k].x, pp[k].y);
            ctx.lineTo(pp[k + 1].x, pp[k + 1].y);
            ctx.strokeStyle = rgbCss(cols[Math.floor(k / 2) % cols.length]);
            ctx.lineWidth = lineW(mid, 0.022);
            ctx.stroke();
          }
        }
        for (const kn of knotsFor(c.value)) drawKnot(ctx, pts3, kn.frac, kn.kind, kn.turns, cols[0], view, area, pal);
        ctx.globalAlpha = 1;
      },
    });
  });

  jobs.sort((a, b) => b.depth - a.depth);
  for (const j of jobs) j.run();
}

function path(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
}

/** A point of the 3D polyline at fraction f (0 to 1), by linear interpolation in model space. */
function along(pts: V3[], f: number): V3 {
  const x = Math.min(pts.length - 1.0001, Math.max(0, f * (pts.length - 1)));
  const i = Math.floor(x);
  const u = x - i;
  const a = pts[i];
  const b = pts[i + 1];
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
}

function drawKnot(ctx: CanvasRenderingContext2D, pts: V3[], f: number, kind: 'single' | 'long' | 'eight', turns: number, fill: Rgb, view: View, area: Panel, pal: Pal): void {
  const c = project(along(pts, f), view, area);
  const ahead = project(along(pts, Math.min(1, f + 0.02)), view, area);
  const ang = Math.atan2(ahead.y - c.y, ahead.x - c.x);
  const r = Math.max(2.4, c.s * 0.016);
  ctx.fillStyle = rgbCss(fill);
  ctx.strokeStyle = 'rgba(31,26,22,0.7)';
  ctx.lineWidth = 1;
  if (kind === 'single') {
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'eight') {
    for (const off of [-0.7, 0.7]) {
      ctx.beginPath();
      ctx.arc(c.x + Math.cos(ang) * r * off, c.y + Math.sin(ang) * r * off, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.1, r * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.ink;
    ctx.globalAlpha *= 0.6;
    for (let k = 0; k < turns; k++) {
      const x = -r * 1.6 + (r * 3.2 * (k + 0.5)) / turns;
      ctx.beginPath();
      ctx.moveTo(x - 0.6, -r * 0.8);
      ctx.lineTo(x + 0.6, r * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }
}

