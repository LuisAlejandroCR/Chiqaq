// khipu-behavior.test.ts: behavior of KhipuCanvas on a hand-made DOM stub (no new dependency): it never draws text or a rectangle, and the exposed selection, strip and listbox always agree.
// The stub replaces HTMLCanvasElement.prototype.getContext-style creation: every canvas gets a recording 2D context that spies fillText/strokeText/strokeRect.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { KhipuView } from '../src/types';

type Listener = (e: unknown) => void;
const calls = { text: 0, rects: [] as number[][] };

class FakeEl {
  children: FakeEl[] = [];
  attrs = new Map<string, string>();
  listeners = new Map<string, Listener[]>();
  style: Record<string, unknown> = { setProperty() {} };
  dataset: Record<string, string> = {};
  className = '';
  id = '';
  hidden = false;
  tabIndex = 0;
  width = 0;
  height = 0;
  scrollLeft = 0;
  clientWidth = 900;
  offsetWidth = 100;
  parentElement: FakeEl | null = null;
  private own = '';
  constructor(public tag: string) {}
  get classList() {
    const self = this;
    return {
      toggle(c: string, on?: boolean) {
        const cur = new Set(self.className.split(' ').filter(Boolean));
        const want = on ?? !cur.has(c);
        if (want) cur.add(c);
        else cur.delete(c);
        self.className = [...cur].join(' ');
      },
      add(c: string) {
        this.toggle(c, true);
      },
      remove(c: string) {
        this.toggle(c, false);
      },
      contains: (c: string) => self.className.split(' ').includes(c),
    };
  }
  set textContent(v: string) {
    this.own = v;
    this.children = [];
  }
  get textContent(): string {
    return this.own + this.children.map((c) => c.textContent).join('');
  }
  append(...n: (FakeEl | string)[]): void {
    for (const x of n) {
      if (typeof x === 'string') this.own += x;
      else {
        x.parentElement = this;
        this.children.push(x);
      }
    }
  }
  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
  }
  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null;
  }
  removeAttribute(k: string): void {
    this.attrs.delete(k);
  }
  addEventListener(type: string, fn: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string, e: unknown = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(e);
  }
  querySelectorAll(sel: string): FakeEl[] {
    const out: FakeEl[] = [];
    const walk = (n: FakeEl): void => n.children.forEach((c) => (c.tag === sel && out.push(c), walk(c)));
    walk(this);
    return out;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: this.width, height: this.height, right: this.width, bottom: this.height, x: 0, y: 0 };
  }
  getContext(): unknown {
    const rec = new Proxy(
      {},
      {
        get: (_t, k) => {
          if (k === 'fillText' || k === 'strokeText') return () => void calls.text++;
          if (k === 'strokeRect') return (x: number, y: number, w: number, h: number) => void calls.rects.push([x, y, w, h]);
          if (k === 'measureText') return () => ({ width: 0 });
          if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
          return () => undefined;
        },
        set: () => true,
      },
    );
    return rec;
  }
  focus(): void {}
  blur(): void {}
  setPointerCapture(): void {}
  scrollTo(): void {}
  replaceChildren(): void {}
}

let KhipuCanvas: typeof import('../src/khipuCanvas').KhipuCanvas;
const g = globalThis as Record<string, unknown>;
const saved: Record<string, unknown> = {};
const set = (k: string, v: unknown): void => {
  saved[k] = Object.getOwnPropertyDescriptor(g, k);
  Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
};

beforeAll(async () => {
  const root = new FakeEl('html');
  const doc = {
    createElement: (tag: string) => new FakeEl(tag),
    createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
    documentElement: root,
    visibilityState: 'visible',
    addEventListener() {},
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
  };
  const mq = { matches: false, addEventListener() {} };
  set('document', doc);
  set('window', { matchMedia: () => mq, devicePixelRatio: 1, innerWidth: 900, addEventListener() {}, localStorage: { getItem: () => null, setItem() {} } });
  set('getComputedStyle', () => ({ getPropertyValue: () => '#222222' }));
  set('requestAnimationFrame', () => 1);
  set('IntersectionObserver', class { observe() {} });
  set('ResizeObserver', class { observe() {} });
  ({ KhipuCanvas } = await import('../src/khipuCanvas'));
});

afterAll(() => {
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(g, k, d as PropertyDescriptor);
    else delete g[k];
  }
});

const view = {
  id: 'QU1001',
  kh: null,
  status: 'compatible',
  reason: null,
  cords: Array.from({ length: 9 }, (_, i) => ({ order: i + 1, color: 'AB', rgb: [200, 160, 40], value: (i + 1) * 11, group_s1: 1, group_s2: 1 })),
  groups: [],
  score: null,
  null: null,
  rank: null,
  placeholder: false,
} as unknown as KhipuView;

interface Peek {
  ropes: { x: number[]; y: number[]; n: number }[];
  canvas: FakeEl;
  readout: FakeEl;
  list: FakeEl;
  cell: number;
  draw(): void;
}
const make = (): Peek => new KhipuCanvas(new FakeEl('div') as unknown as HTMLElement, view, { height: 300, label: 'QU1001' }) as unknown as Peek;
const pointer = (k: Peek, cord: number, type = 'pointermove'): void => {
  const r = k.ropes[cord];
  const m = Math.floor(r.n * 0.5);
  k.canvas.fire(type, { clientX: r.x[m], clientY: r.y[m], pointerType: 'mouse', pointerId: 1 });
};
const key = (k: Peek, name: string): void => k.canvas.fire('keydown', { key: name, preventDefault() {} });
/** What box, strip and listbox say after a redraw: the cord order each of them points at. */
const state = (k: Peek): { box: number; strip: number; active: number; selected: number[] } => {
  calls.rects.length = 0;
  k.draw();
  expect(calls.rects).toEqual([]); // the full-height rectangle is gone: the selection is the cord itself
  const sel = k.canvas.getAttribute('data-selected-index');
  const box = sel === null ? 0 : Number(sel) + 1;
  const strip = Number(/^(?:cord|cuerda) (\d+) /.exec(k.readout.textContent)?.[1] ?? 0);
  const ad = k.canvas.getAttribute('aria-activedescendant');
  const items = k.list.children;
  const active = ad ? items.findIndex((li) => li.id === ad) + 1 : 0;
  const selected = items.map((li, i) => (li.getAttribute('aria-selected') === 'true' ? i + 1 : 0)).filter(Boolean);
  return { box, strip, active, selected };
};

describe('KhipuCanvas selection (stubbed DOM)', () => {
  it('never draws text on the canvas while cords are hovered, tapped and moved by keyboard', () => {
    calls.text = 0;
    const k = make();
    for (const i of [0, 4, 7]) {
      pointer(k, i);
      k.draw();
      pointer(k, i, 'pointerdown');
      k.draw();
    }
    key(k, 'ArrowRight');
    k.draw();
    expect(calls.text).toBe(0);
  });

  it('keeps box, strip and listbox on the same cord for a resting pointer plus arrow keys', () => {
    const k = make();
    pointer(k, 6); // pointer rests on cord 7
    let s = state(k);
    expect([s.box, s.strip, s.active]).toEqual([7, 7, 7]);
    key(k, 'ArrowRight'); // the last interaction (a key) wins; no hover left behind
    s = state(k);
    expect(new Set([s.box, s.strip, s.active]).size).toBe(1);
    expect(s.selected).toEqual([s.box]);
    const first = s.box;
    key(k, 'ArrowRight');
    s = state(k);
    expect([s.box, s.strip, s.active]).toEqual([first + 1, first + 1, first + 1]);
    pointer(k, 2); // the pointer really moves: it wins again
    s = state(k);
    expect([s.box, s.strip, s.active]).toEqual([3, 3, 3]);
  });

  it('keeps the strip on the hovered cord when focus is lost, and syncs a tap with the listbox', () => {
    const k = make();
    key(k, 'ArrowRight');
    pointer(k, 5);
    k.canvas.fire('blur');
    let s = state(k);
    expect([s.box, s.strip, s.active]).toEqual([6, 6, 6]);
    pointer(k, 3, 'pointerdown'); // a tap
    s = state(k);
    expect([s.box, s.strip, s.active]).toEqual([4, 4, 4]);
    expect(s.selected).toEqual([4]);
  });

  it('drops the stale pointer selection when the cords are reordered', () => {
    const k = make() as Peek & { setOrder(o: number[] | null, ms: number): void };
    pointer(k, 5);
    k.setOrder([8, 7, 6, 5, 4, 3, 2, 1, 0], 0);
    const s = state(k);
    expect(s.strip).toBe(0); // idle hint: nothing selected, nothing drawn
    expect(s.box).toBe(0);
    expect(s.active).toBe(0);
  });

  it('exposes the reading level through data attributes and counts the cords at full alpha', () => {
    const k = make() as Peek & { setActive(o: Set<number> | null, ms: number): void };
    expect(k.canvas.getAttribute('data-active-cords')).toBe('9');
    k.setActive(new Set([1, 2, 3]), 0);
    expect(k.canvas.getAttribute('data-active-cords')).toBe('3');
    expect(k.canvas.getAttribute('data-active-orders')).toBe('1,2,3');
    expect(k.canvas.getAttribute('data-fading')).toBe('0');
    k.setActive(null, 0);
    expect(k.canvas.getAttribute('data-active-cords')).toBe('9');
  });

  it('keeps data-order in step with setOrder', () => {
    const k = make() as Peek & { setOrder(o: number[] | null, ms: number): void };
    expect(k.canvas.getAttribute('data-order')).toBe('0,1,2,3,4,5,6,7,8');
    k.setOrder([8, 7, 6, 5, 4, 3, 2, 1, 0], 0);
    expect(k.canvas.getAttribute('data-order')).toBe('8,7,6,5,4,3,2,1,0');
    k.setOrder(null, 0);
    expect(k.canvas.getAttribute('data-order')).toBe('0,1,2,3,4,5,6,7,8');
  });
});
