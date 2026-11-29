// levelsModel.ts: DOM-free data of the levels role (bands, stop levels, the Colab block description), so vitest can run it in node.

export type LevelId = 'III' | 'II' | 'I';

export interface Band {
  level: LevelId;
  id: string;
  before: string; // id of the section the separator is placed in front of
  key: 'l3' | 'l2' | 'l1';
}

/** Order on the page while scrolling down: III (challenge and chapters 0-4), II (chapter 5), I (finder). */
export const BANDS: Band[] = [
  { level: 'III', id: 'nivel-iii', before: 'reto', key: 'l3' },
  { level: 'II', id: 'nivel-ii', before: 'ch5', key: 'l2' },
  { level: 'I', id: 'nivel-i', before: 'search', key: 'l1' },
];

/** Level of each progress stop, by chapter index 0-5: chapters 0-4 belong to level III, chapter 5 to level II. */
export function stopLevel(i: number): LevelId {
  return i >= 5 ? 'II' : 'III';
}

export interface ColabLinks {
  enabled: boolean;
  colabUrl: string;
  ipynbUrl: string;
}

export interface ColabItem {
  kind: 'link' | 'text';
  href?: string;
  rel?: string;
  key: 'levels.colab.run' | 'levels.colab.ipynb' | 'levels.colab.soon';
}

/** Pure description of the block: anchors when the repository is public, plain text plus a note while it is private. */
export function colabItems(c: ColabLinks): ColabItem[] {
  if (c.enabled) {
    return [
      { kind: 'link', href: c.colabUrl, rel: 'noopener', key: 'levels.colab.run' },
      { kind: 'link', href: c.ipynbUrl, rel: 'noopener', key: 'levels.colab.ipynb' },
    ];
  }
  return [
    { kind: 'text', key: 'levels.colab.run' },
    { kind: 'text', key: 'levels.colab.ipynb' },
    { kind: 'text', key: 'levels.colab.soon' },
  ];
}

