// onboardingLogic.ts: DOM-free helpers of the onboarding cards (word count, step index), kept apart so tests can import them.

/** Most words a card may show at once, counting its buttons and counter (criterion U1). */
export const CARD_WORD_LIMIT = 50;

export function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

/** Index after a step, kept inside [0, n - 1]. */
export function stepIndex(i: number, dir: 1 | -1, n: number): number {
  return Math.min(Math.max(i + dir, 0), Math.max(n - 1, 0));
}
