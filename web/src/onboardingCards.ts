// onboardingCards.ts: one-card-at-a-time stepper used by the History and "How is it read?" tabs (Next / Previous buttons of
// 44 px, an "n of N" counter, a polite live counter). The pure index logic lives in onboardingLogic.ts.
import { t } from './i18n';
import { stepIndex } from './onboardingLogic';
import { el } from './util';

export interface Stepper {
  root: HTMLElement;
  /** Shows card i (0-based) without moving focus. */
  show(i: number): void;
}

/** Builds the stepper over ready-made cards. Native buttons, so Enter and Space work; a button that becomes disabled hands its focus to the other one. */
export function buildStepper(cards: HTMLElement[]): Stepper {
  const root = el('div', 'onboard');
  const stage = el('div', 'onboard-cards');
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-label', t('onboard.cards'));
  cards.forEach((c) => {
    c.classList.add('onboard-card');
    stage.append(c);
  });
  const nav = el('div', 'onboard-nav');
  const prev = el('button', 'btn onboard-btn', t('onboard.prev'));
  const next = el('button', 'btn onboard-btn', t('onboard.next'));
  prev.type = 'button';
  next.type = 'button';
  prev.dataset.onboardPrev = '';
  next.dataset.onboardNext = '';
  const count = el('span', 'onboard-count mono');
  count.dataset.onboardCount = '';
  count.setAttribute('aria-live', 'polite'); // announces "2 of 5"; not on the card stack, so glossary terms can still wrap its text
  nav.append(prev, count, next);
  root.append(stage, nav);
  let at = 0;
  const show = (i: number): void => {
    at = Math.min(Math.max(i, 0), cards.length - 1);
    cards.forEach((c, k) => (c.hidden = k !== at));
    count.textContent = t('onboard.count', { i: at + 1, n: cards.length });
    prev.disabled = at === 0;
    next.disabled = at === cards.length - 1;
  };
  const go = (dir: 1 | -1, self: HTMLButtonElement, other: HTMLButtonElement): void => {
    show(stepIndex(at, dir, cards.length));
    if (self.disabled) other.focus();
  };
  prev.addEventListener('click', () => go(-1, prev, next));
  next.addEventListener('click', () => go(1, next, prev));
  show(0);
  return { root, show };
}
