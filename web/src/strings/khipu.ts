// strings/khipu.ts: ES/EN strings owned by the khipu role of the UI/UX redesign; i18n.ts merges them after the core dictionary.
// A key that already exists in i18n.ts is overridden here (the later spread wins), so the core file is never edited by a role.

export const EN = {
  'khipu.levelsAria': 'Reading level of the khipu',
  'khipu.level1': '1 · One group',
  'khipu.level2': '2 · Two blocks',
  'khipu.level3': '3 · All {n} cords',
  'khipu.note1': 'One group: cords {from} to {to}{sum}.',
  'khipu.note1sum': ', sum {sum}',
  'khipu.note2': 'The two blocks: {state}; {local}. Cords 22–24 are residual, so they stay outside (PREREGISTRO §2 and §5).',
  'khipu.note3': 'All {n} cords of the record.',
  'chance.shuffle': 'Shuffle the cords',
  'chance.shuffleNote': 'The Level III operation: the same record with its cords shuffled; repeated {n} times per record.',
  'chance.canvasAria': '{id}, shuffled order. {n} cords.',
  'chance.canvasAriaRecorded': '{id}, recorded order. {n} cords.',
  'chance.headingRecorded': '{id}{kh} · cords in the recorded order',
} as const;

export const ES: Record<keyof typeof EN, string> = {
  'khipu.levelsAria': 'Nivel de lectura del khipu',
  'khipu.level1': '1 · Un grupo',
  'khipu.level2': '2 · Dos bloques',
  'khipu.level3': '3 · Las {n} cuerdas',
  'khipu.note1': 'Un grupo: cuerdas {from} a {to}{sum}.',
  'khipu.note1sum': ', suman {sum}',
  'khipu.note2': 'Los dos bloques: {state}; {local}. Las cuerdas 22–24 son residuales, por eso quedan fuera (PREREGISTRO §2 y §5).',
  'khipu.note3': 'Las {n} cuerdas del registro.',
  'chance.shuffle': 'Barajar las cuerdas',
  'chance.shuffleNote': 'La operación del Nivel III: la misma ficha con sus cuerdas barajadas; se repite {n} veces por ficha.',
  'chance.canvasAria': '{id}, orden mezclado. {n} cuerdas.',
  'chance.canvasAriaRecorded': '{id}, orden registrado. {n} cuerdas.',
  'chance.headingRecorded': '{id}{kh} · cuerdas en el orden registrado',
};
