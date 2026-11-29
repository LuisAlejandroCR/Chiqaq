// levels.test.ts: level separators, stop levels and the Colab block (link when enabled, plain text when not).
import { describe, expect, it } from 'vitest';
import { COLAB_URL, IPYNB_URL } from '../src/colab';
import { BANDS, colabItems, stopLevel } from '../src/levelsModel';

const urls = { colabUrl: 'https://colab.example/x.ipynb', ipynbUrl: 'https://github.example/x.ipynb' };

describe('levels', () => {
  it('orders the bands III, II, I with their ids', () => {
    expect(BANDS.map((b) => b.id)).toEqual(['nivel-iii', 'nivel-ii', 'nivel-i']);
  });
  it('maps chapters 0-4 to III and chapter 5 to II', () => {
    expect([0, 1, 2, 3, 4, 5].map(stopLevel)).toEqual(['III', 'III', 'III', 'III', 'III', 'II']);
  });
  it('enabled: anchors with the injected hrefs and rel=noopener', () => {
    const items = colabItems({ enabled: true, ...urls });
    expect(items.map((i) => i.kind)).toEqual(['link', 'link']);
    expect(items[0].href).toBe(urls.colabUrl);
    expect(items[0].rel).toBe('noopener');
    expect(items[1].href).toBe(urls.ipynbUrl);
  });
  it('disabled: text and the note, no link', () => {
    const items = colabItems({ enabled: false, ...urls });
    expect(items.some((i) => i.kind === 'link' || i.href)).toBe(false);
    expect(items.map((i) => i.key)).toEqual(['levels.colab.run', 'levels.colab.ipynb', 'levels.colab.soon']);
  });
  it('enabled with the real constants: href === COLAB_URL and rel includes noopener', () => {
    const [main, sub] = colabItems({ enabled: true, colabUrl: COLAB_URL, ipynbUrl: IPYNB_URL });
    expect(main.href).toBe(COLAB_URL);
    expect(main.rel).toContain('noopener');
    expect(sub.href).toBe(IPYNB_URL);
  });
});
