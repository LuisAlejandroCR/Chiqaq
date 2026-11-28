// main.ts: boots the explorer: theme, loading cord, data, header with the progress cord, the chapters and their entrance choreography.
import { buildTopSearch } from './topSearch';
import './style.css';
import './v3.css';
import './reto.css';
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
import { buildSearch } from './searchView';
import { buildReto } from './retoView';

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
  const [views, corpus] = await Promise.all([loadViews(), loadCorpus()]);
  const model = views.find((v) => v.id === 'QU1001') ?? views.find((v) => !v.placeholder) ?? null;
  const get = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
  buildHeader(get('top'), views);
  buildTopSearch(get('top-search'));
  buildReto(get('reto'), model, corpus);
  buildHero(get('ch0'), model);
  buildSignature(get('ch1'), model);
  buildPrereg(get('ch2'));
  buildCorpus(get('ch3'), views, corpus);
  buildChance(get('ch4'), views);
  buildFive(get('ch5'), views, corpus);
  buildSearch(get('search'), views);
  initReveal();
  anchors.model = model;
  initAtmosphere();
  initSpine();
  wake();
}

void boot();
