// theme.ts: theme choice (saved or system) and the switch transition: expanding circle (View Transitions), top-down curtain, or instant.
// Pure helpers take their environment as arguments so they are testable without a browser; applyTheme is the only DOM part.
export type Theme = 'light' | 'dark';
export type TransitionMode = 'circle' | 'curtain' | 'instant';
export const THEME_KEY = 'chiqaq-theme';

export interface ThemeStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/** The saved choice wins; with none (or garbage) the system preference decides. */
export function resolveTheme(saved: string | null, prefersDark: boolean): Theme {
  if (saved === 'dark' || saved === 'light') return saved;
  return prefersDark ? 'dark' : 'light';
}

export const otherTheme = (t: Theme): Theme => (t === 'dark' ? 'light' : 'dark');

export function readSavedTheme(store: ThemeStore | null): string | null {
  try {
    return store ? store.getItem(THEME_KEY) : null;
  } catch {
    return null;
  }
}

export function saveTheme(store: ThemeStore | null, t: Theme): void {
  try {
    store?.setItem(THEME_KEY, t);
  } catch {
    /* storage unavailable: the choice just is not remembered */
  }
}

/** Reduced motion always wins; otherwise the circle needs View Transitions and the curtain is the fallback. */
export function transitionMode(env: { reducedMotion: boolean; viewTransitions: boolean }): TransitionMode {
  if (env.reducedMotion) return 'instant';
  return env.viewTransitions ? 'circle' : 'curtain';
}

const PAGE_BG: Record<Theme, string> = { light: '#f4eee3', dark: '#15110e' };
const DURATION = 650;

type VT = { ready: Promise<void>; finished: Promise<void> };
type VTDoc = Document & { startViewTransition?: (cb: () => void) => VT };

/** Switches the page to `next`, animating from `origin` (viewport px). `commit` runs exactly once, when the new theme must be set. */
export function applyTheme(next: Theme, origin: { x: number; y: number }, commit: () => void, reducedMotion: boolean): TransitionMode {
  const doc = document as VTDoc;
  const mode = transitionMode({ reducedMotion, viewTransitions: typeof doc.startViewTransition === 'function' });
  const root = document.documentElement;
  if (mode === 'instant') {
    commit();
    return mode;
  }
  if (mode === 'circle') {
    const { x, y } = origin;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.classList.add('theme-vt');
    const vt = doc.startViewTransition!(commit);
    vt.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: DURATION, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
        );
      })
      .catch(() => undefined);
    vt.finished.finally(() => root.classList.remove('theme-vt')).catch(() => undefined);
    return mode;
  }
  // curtain: a panel in the new theme's color slides down over the page, the theme flips underneath, the panel fades away
  const curtain = document.createElement('div');
  curtain.className = 'theme-curtain';
  curtain.setAttribute('aria-hidden', 'true');
  curtain.style.setProperty('--curtain', PAGE_BG[next]);
  document.body.append(curtain);
  const drop = curtain.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: DURATION * 0.6, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
  let done = false;
  const flip = (): void => {
    if (!done) {
      done = true;
      commit();
    }
  };
  drop.finished
    .then(() => {
      flip();
      return curtain.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION * 0.4, fill: 'forwards' }).finished;
    })
    .catch(flip)
    .finally(() => curtain.remove());
  return mode;
}
