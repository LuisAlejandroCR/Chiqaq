// hero.ts: chapter 0, "A record that hangs": QU1001 as a living khipu read in three levels (one group, the two blocks, every cord).
import type { KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { el } from './util';
import { levelOneGroup, levelOrders } from './khipuLevels';
import type { Level } from './khipuLevels';
import { anchors } from './anchors';
import { t } from './i18n';

export function buildHero(host: HTMLElement, view: KhipuView | null): KhipuCanvas | null {
  const stage = el('div', 'hero-stage');
  host.append(stage);
  if (!view) {
    stage.append(el('p', 'errbox', t('hero.noView')));
    return null;
  }
  const small = window.innerWidth < 720;
  // the interaction instruction goes ABOVE the cords, so it is read on arrival even if the pointer already rests on them
  stage.append(el('p', 'viewer-hint', t('hero.hint')));
  const canvas = new KhipuCanvas(stage, view, {
    height: small ? 330 : 400,
    label: t('hero.label', { id: view.id }),
    cordWidth: 3,
  });
  anchors.hero = canvas;
  anchors.heroSection = host;
  anchors.heroStage = stage;
  const meta = el('div', 'hero-meta');
  const left = el('div');
  const h1 = el('h1', undefined, t('hero.title'));
  h1.id = 'h0';
  left.append(h1);
  const code = el('div', 'hero-code', `${view.id} · CONTROL · CHIQAQ`);
  meta.append(left, code);
  stage.append(meta);

  buildLevels(canvas, view);
  return canvas;
}

/** Level buttons 1-3 above the cords and the one-line note of the level in force. Level 1 is the state on load. */
function buildLevels(canvas: KhipuCanvas, view: KhipuView): void {
  const n = view.cords.length;
  const box = el('div', 'khipu-levels');
  const seg = el('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', t('khipu.levelsAria'));
  const note = el('p', 'khipu-level-note');
  note.setAttribute('aria-live', 'polite');
  const noteFor = (lv: Level): string => {
    if (lv === 1) {
      const g = levelOneGroup(view);
      if (!g) return t('khipu.note3', { n });
      return t('khipu.note1', { from: g.from, to: g.to, sum: g.sum === null ? '' : t('khipu.note1sum', { sum: g.sum }) });
    }
    if (lv === 2) return t('khipu.note2', { state: `${t('sig.stateBlock')}`, local: `${t('sig.localBlock')}` });
    return t('khipu.note3', { n });
  };
  const labels: Record<Level, string> = { 1: t('khipu.level1'), 2: t('khipu.level2'), 3: t('khipu.level3', { n }) };
  const btns = ([1, 2, 3] as Level[]).map((lv) => {
    const b = el('button', undefined, labels[lv]);
    b.type = 'button';
    b.setAttribute('data-level-btn', String(lv));
    b.addEventListener('click', () => go(lv, true));
    seg.append(b);
    return b;
  });
  function go(lv: Level, animate: boolean): void {
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === lv)));
    canvas.setActive(levelOrders(view, lv), animate ? 350 : 0);
    note.textContent = noteFor(lv);
  }
  box.append(seg, note);
  canvas.wrap.before(box);
  go(1, false);
}
