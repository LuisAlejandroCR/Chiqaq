// main.ts: boots the explorer: theme, loading cord, data, header (brand, search, theme, flags) and scenes 1 to 5 with their rail.
// The old page below the scenes (chapters 0-5, search, method, 3D, digitization, closing, glossary, level bands) was retired on
// 29-nov; its digitization table and A-Z glossary now live in scene 5.
import './style.css';
import './v3.css';
import './reto.css';
import './cover.css';
import './compare.css';
import './method.css';
import './khipu3d.css';
import './levels.css';
import './story.css';
import './story2.css';
import './story3.css';
import './story4.css';
import './story5.css';
import { loadCorpus, loadViews } from './data';
import { buildHeader, initTheme } from './header';
import { loadingCord } from './states';
import { anchors } from './anchors';
import { wake } from './scroll';
import { t } from './i18n';
import { buildScene1 } from './story1';
import { buildScene2 } from './story2';
import { buildScene3 } from './story3';
import { buildScene4, loadScene4 } from './story4';
import { buildScene5 } from './story5';
import { initTerms } from './terms';
import { initStoryReveal } from './storyReveal';

initTheme();

async function boot(): Promise<void> {
  const loading = loadingCord();
  try {
    await build();
  } catch (err) {
    const box = document.createElement('p');
    box.className = 'errbox';
    box.setAttribute('role', 'alert');
    box.textContent = t('boot.error', { reason: err instanceof Error ? err.message : t('boot.unknown') });
    document.querySelector('main')?.prepend(box);
  } finally {
    loading.done();
  }
}

async function build(): Promise<void> {
  const [views, corpus, scene4] = await Promise.all([loadViews(), loadCorpus(), loadScene4()]);
  const model = views.find((v) => v.id === 'QU1001') ?? views.find((v) => !v.placeholder) ?? null;
  const get = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
  buildHeader(get('top'));
  buildScene1(get('scene-1'), model, corpus);
  buildScene2(get('scene-2'), model);
  buildScene3(get('scene-3'), corpus, model);
  buildScene4(scene4);
  buildScene5(get('scene-5'), corpus);
  initTerms();
  initStoryReveal();
  anchors.model = model;
  wake();
}

void boot();
