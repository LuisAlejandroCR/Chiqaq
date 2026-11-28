// main.ts: boots the explorer: theme, data, header with the progress cord, and the five chapters.
import './style.css';
import { loadViews } from './data';
import { buildHeader, initTheme } from './header';
import { buildHero } from './hero';
import { buildSignature } from './signature';
import { buildPrereg } from './prereg';
import { buildCorpus } from './corpus';
import { buildChance } from './chance';

initTheme();

async function boot(): Promise<void> {
  const views = await loadViews();
  const model = views.find((v) => v.id === 'QU1001') ?? views.find((v) => !v.placeholder) ?? null;
  const get = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
  buildHeader(get('top'), views);
  buildHero(get('ch0'), model);
  buildSignature(get('ch1'), model);
  buildPrereg(get('ch2'));
  buildCorpus(get('ch3'), views);
  buildChance(get('ch4'), views);
}

void boot();
