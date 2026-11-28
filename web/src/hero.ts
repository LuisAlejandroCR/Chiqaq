// hero.ts: chapter 0, "A record that hangs": QU1001 as a living khipu, with the Real | Shuffled toggle.
import type { KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { el, mulberry32, shuffled } from './util';
import type { Mode } from './header';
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
  const hint = el('p', 'hero-hint', t('hero.hint'));
  const toSearch = el('a', 'hero-search', t('hero.searchLink'));
  toSearch.setAttribute('href', '#search');
  left.append(h1, hint, toSearch);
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
