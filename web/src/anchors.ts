// anchors.ts: registry of the on-page objects the scroll spine reads (canvases, the seal knot, the thread field, the five cards).
// Builders register what they create; the spine only reads geometry and never changes the content of a chapter.
import type { KhipuCanvas } from './khipuCanvas';
import type { KhipuView } from './types';

export const anchors: {
  model: KhipuView | null;
  heroSection: HTMLElement | null;
  heroStage: HTMLElement | null;
  hero: KhipuCanvas | null;
  ch1: KhipuCanvas | null;
  seal: Element | null;
  sealCard: HTMLElement | null;
  field: Element | null;
  chance: KhipuCanvas | null;
  fiveRow: HTMLElement | null;
  five: HTMLElement[];
} = {
  model: null,
  heroSection: null,
  heroStage: null,
  hero: null,
  ch1: null,
  seal: null,
  sealCard: null,
  field: null,
  chance: null,
  fiveRow: null,
  five: [],
};
