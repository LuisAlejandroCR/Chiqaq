// storyData.ts: the "See data" switch shared by the story scenes: a button (aria-pressed, off by default) that shows or hides the
// data layer of a scene (group bars with their sums under the khipu, each label marked [data-story-sum]). The guide is never inside it.
import { el } from './util';

export interface DataBar {
  label: string;
  value: number;
  /** CSS color token of the bar, e.g. var(--gold) */
  color: string;
}

/** The switch: toggles `layer.hidden` and its own aria-pressed; returns the button. */
export function dataToggle(label: string, layer: HTMLElement): HTMLButtonElement {
  const b = el('button', 'story-data-btn');
  b.type = 'button';
  b.dataset.storyData = '';
  b.setAttribute('aria-pressed', 'false');
  b.setAttribute('aria-controls', layer.id);
  b.textContent = label;
  layer.hidden = true;
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    layer.hidden = !on;
  });
  return b;
}

/** The data layer: one bar per group, its width proportional to its sum (the largest fills the row), the sum written beside it. */
export function dataBars(id: string, bars: DataBar[], aria: string): HTMLElement {
  const box = el('div', 'story-databars');
  box.id = id;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', aria);
  const max = Math.max(1, ...bars.map((x) => x.value));
  for (const x of bars) {
    const row = el('div', 'story-databar');
    const track = el('span', 'story-databar-track');
    track.setAttribute('aria-hidden', 'true');
    const fill = el('span', 'story-databar-fill');
    fill.style.width = `${(x.value / max) * 100}%`;
    fill.style.background = x.color;
    track.append(fill);
    const lab = el('span', 'story-databar-label');
    lab.dataset.storySum = '';
    lab.textContent = `${x.label} ${x.value}`;
    row.append(lab, track);
    box.append(row);
  }
  return box;
}
