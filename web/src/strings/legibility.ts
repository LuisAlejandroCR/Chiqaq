// strings/legibility.ts: ES/EN strings owned by the legibility role of the UI/UX redesign; i18n.ts merges them after the core dictionary.
// A key that already exists in i18n.ts is overridden here (the later spread wins), so the core file is never edited by a role.
// These are shortened versions (figures and placeholders unchanged) so each chapter fits the 60-word budget with "More explanation" off.

export const EN = {
  'readout.idle': 'Touch a cord to read its value.',
  'cover.levelsMore': 'Levels',
  'c.o1': 'Negative control too permissive: {s1}, {s2}; limit {lim}.',
  'c.o2': 'Amendment 3 C holdout: low power.',
  'c.o3': 'Digitize {n} absent collections.',
  'c.o4': 'Sensitivity not shown: p ≈ 0.30.',
} as const;

export const ES: Record<keyof typeof EN, string> = {
  'readout.idle': 'Toca una cuerda para ver su valor.',
  'cover.levelsMore': 'Niveles',
  'c.o1': 'Control negativo permisivo: {s1}, {s2}; tope {lim}.',
  'c.o2': 'Holdout Enmienda 3 C: potencia baja.',
  'c.o3': 'Digitalizar {n} colecciones ausentes.',
  'c.o4': 'Sensibilidad no demostrada: p ≈ 0,30.',
};
