// main.ts: boots the explorer: theme, loading cord, data, header (brand, search, theme, flags), scenes 1 to 5 with their rail, the chapters and their entrance choreography.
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
import { buildHero } from './hero';
import { buildSignature } from './signature';
import { buildPrereg } from './prereg';
import { buildCorpus } from './corpus';
import { buildChance } from './chance';
import { buildFive } from './five';
import { initReveal } from './reveal';
import { loadingCord } from './states';
import { anchors } from './anchors';
import { initAtmosphere } from './atmosphere';
import { initSpine } from './spine';
import { wake } from './scroll';
import { t } from './i18n';
import type { Key } from './i18n';
import { buildSearch } from './searchView';
import { buildScene1 } from './story1';
import { buildScene2 } from './story2';
import { buildScene3 } from './story3';
import { buildScene4, loadScene4 } from './story4';
import { buildScene5 } from './story5';
import { buildGlossary, initTerms } from './terms';
import { el } from './util';
import { buildCompare } from './compare';
import { buildMethod } from './method';
import { buildKhipu3d } from './khipu3d';
import { buildDigitize } from './digitize';
import { buildClosing } from './closing';
import { initLevels } from './levels';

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
  buildHeader(get('top'), views);
  buildScene1(get('scene-1'), model, corpus);
  buildScene2(get('scene-2'), model);
  buildScene3(get('scene-3'), corpus, model);
  buildScene4(scene4);
  buildScene5(get('scene-5'), corpus);
  buildHero(get('ch0'), model);
  buildSignature(get('ch1'), model);
  buildPrereg(get('ch2'));
  buildCorpus(get('ch3'), views, corpus);
  buildChance(get('ch4'), views);
  buildFive(get('ch5'), views, corpus);
  buildSearch(get('search'), views);
  buildCompare(get('search'));
  buildMethod(get('method'));
  buildKhipu3d(get('khipu3d'));
  buildDigitize(get('digitize'));
  buildClosing(get('closing'));
  buildGlossary(get('glosario'));
  addWhy();
  initLevels();
  initTerms();
  initReveal();
  anchors.model = model;
  initAtmosphere();
  initSpine();
  wake();
}

/** "Why does it matter?": one or two plain sentences under the title of chapters 0 to 5. */
function addWhy(): void {
  for (let n = 0; n <= 5; n++) {
    const head = document.querySelector(`#ch${n} h${n === 0 ? 1 : 2}`);
    if (!head) continue;
    const p = el('p', 'matters');
    p.dataset.extra = '';
    p.append(el('b', 'matters-label', `${t('why.label')} `), document.createTextNode(t(`why.${n}` as Key)));
    head.after(p);
  }
}

void boot();
