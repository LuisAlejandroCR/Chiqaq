// atmosphere.ts: the page changes with the chapter. Pastel washes crossfade (opacity only) as chapters pass, and the hero caption
// lifts away while the khipu is pinned. Reduced motion keeps the base background and a still hero.
import { anchors } from './anchors';
import { clamp01, onScroll, smooth, state } from './scroll';
import { reduced } from './util';

const IDS = ['ch0', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5'];

export function initAtmosphere(): void {
  if (reduced()) return;
  const layers: HTMLElement[] = [];
  for (let k = 1; k < IDS.length; k++) {
    const d = document.createElement('div');
    d.className = `wash w${k}`;
    d.setAttribute('aria-hidden', 'true');
    document.body.prepend(d);
    layers[k] = d;
  }
  let cf = 0;
  let hp = 0;
  let pin = 1;
  const measure = (): void => {
    const sec = anchors.heroSection;
    const st = anchors.heroStage;
    if (!sec || !st) return;
    pin = Math.max(1, sec.offsetHeight - st.offsetHeight - (parseFloat(getComputedStyle(sec).paddingTop) || 0));
  };
  measure();
  window.addEventListener('resize', measure);
  onScroll({
    read: () => {
      const probe = state.vh * 0.6;
      const tops = IDS.map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? 1e9);
      let c = 0;
      tops.forEach((t, i) => {
        if (t <= probe) c = i;
      });
      let f = 0;
      if (c < IDS.length - 1) f = smooth((clamp01((probe - tops[c]) / Math.max(1, tops[c + 1] - tops[c])) - 0.5) / 0.5);
      cf = c + f;
      const sec = anchors.heroSection;
      hp = sec ? clamp01(-sec.getBoundingClientRect().top / pin) : 0;
    },
    write: () => {
      for (let k = 1; k < IDS.length; k++) layers[k].style.opacity = Math.max(0, 1 - Math.abs(cf - k)).toFixed(3);
      anchors.heroSection?.style.setProperty('--hp', hp.toFixed(3));
    },
  });
}
