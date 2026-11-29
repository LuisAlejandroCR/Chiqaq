// extra.ts: header switch "More explanation": shows or hides every [data-extra] layer of the page (any role marks its own).
// The state is kept in localStorage['chiqaq-extra'] inside try/catch; with storage blocked the page still loads, switch off.
import { t } from './i18n';

export const EXTRA_KEY = 'chiqaq-extra';

/** Stored value to state: only the explicit "1" turns the layers on, so a first visit (nothing stored) starts off. */
export function parseExtra(v: string | null | undefined): boolean {
  return v === '1';
}

function readStored(): boolean {
  try {
    return parseExtra(window.localStorage.getItem(EXTRA_KEY));
  } catch {
    return false;
  }
}

function writeStored(on: boolean): void {
  try {
    window.localStorage.setItem(EXTRA_KEY, on ? '1' : '0');
  } catch {
    /* storage blocked: the choice lasts until the page is closed */
  }
}

function apply(on: boolean): void {
  document.documentElement.classList.toggle('extra-on', on);
}

// Set when the module loads, before the layers are painted (the CSS hides [data-extra] unless html.extra-on).
if (typeof document !== 'undefined') apply(readStored());

/** Adds the switch to the header: a native button with aria-pressed, 44 px tall, labelled "More explanation". */
export function initExtra(host: HTMLElement | null): void {
  if (!host) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'extra-toggle';
  btn.dataset.extraToggle = '';
  const knob = document.createElement('span');
  knob.className = 'extra-knob';
  knob.setAttribute('aria-hidden', 'true');
  const txt = document.createElement('span');
  txt.textContent = t('extra.toggle');
  btn.append(knob, txt);
  const sync = (): void => btn.setAttribute('aria-pressed', String(document.documentElement.classList.contains('extra-on')));
  sync();
  btn.addEventListener('click', () => {
    const on = !document.documentElement.classList.contains('extra-on');
    apply(on);
    writeStored(on);
    sync();
  });
  const controls = host.querySelector('.controls');
  if (controls) controls.insertBefore(btn, controls.querySelector('.theme-btn'));
  else host.append(btn);
}
