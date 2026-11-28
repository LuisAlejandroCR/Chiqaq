// hero.ts: chapter 0, "A record that hangs": QU1001 as a living khipu, with the Real | Shuffled toggle.
import type { KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { el, mulberry32, shuffled } from './util';
import type { Mode } from './header';
import { anchors } from './anchors';

export function buildHero(host: HTMLElement, view: KhipuView | null): KhipuCanvas | null {
  const stage = el('div', 'hero-stage');
  host.append(stage);
  if (!view) {
    stage.append(el('p', 'errbox', 'No khipu view could be loaded from data/ or fixtures/.'));
    return null;
  }
  const small = window.innerWidth < 720;
  const canvas = new KhipuCanvas(stage, view, {
    height: small ? 330 : 400,
    label: `${view.id}, the public Huánuco model`,
    cordWidth: 3,
  });
  anchors.hero = canvas;
  anchors.heroSection = host;
  anchors.heroStage = stage;
  const meta = el('div', 'hero-meta');
  const left = el('div');
  const h1 = el('h1', undefined, 'A record that hangs');
  h1.id = 'h0';
  const hint = el(
    'p',
    'hero-hint',
    'Brush the cords, drag one, or hover for its value. Knots are tied in the Locke decimal system: singles for tens and hundreds, a long knot for units 2 to 9, a figure-eight for 1.',
  );
  left.append(h1, hint);
  const code = el('div', 'hero-code', `${view.id} · CONTROL · CHIQAQ`);
  meta.append(left, code);
  stage.append(meta);

  const perm = shuffled(
    view.cords.map((_, i) => i),
    mulberry32(1549),
  );
  document.addEventListener('modechange', (e) => {
    const m = (e as CustomEvent<Mode>).detail;
    canvas.setOrder(m === 'shuffled' ? perm : null, 900);
  });
  return canvas;
}
