// strings/legibility.ts: ES/EN strings owned by the legibility role of the UI/UX redesign; i18n.ts merges them after the core dictionary.
// A key that already exists in i18n.ts is overridden here (the later spread wins), so the core file is never edited by a role.
// These are shortened versions (figures and placeholders unchanged) so each chapter fits the 60-word budget with "More explanation" off.

export const EN = {
  'readout.idle': 'Touch a cord to read its value.',
  'cover.levelsMore': 'Levels',
} as const;

export const ES: Record<keyof typeof EN, string> = {
  'readout.idle': 'Toca una cuerda para ver su valor.',
  'cover.levelsMore': 'Niveles',
};
