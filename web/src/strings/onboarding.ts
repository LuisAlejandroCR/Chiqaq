// strings/onboarding.ts: ES/EN strings owned by the onboarding role of the UI/UX redesign; i18n.ts merges them after the core dictionary.
// A key that already exists in i18n.ts is overridden here (the later spread wins), so the core file is never edited by a role.

export const EN = {
  // card stepper
  'onboard.count': '{i} of {n}',
  'onboard.next': 'Next',
  'onboard.prev': 'Previous',
  'onboard.cards': 'Cards, one at a time',
  'onboard.src': 'Source',
  'onboard.skip': 'I know khipus → go to the data',
  'onboard.cite': 'Source: responses from the event organization, 28-Nov-2026',
  // History cards (the text of the first card is hist.p1)
  'hist.c.model':
    'The public model QU1001 (Huánuco), a modern reconstruction that reordered cords, splits them into two blocks: {l} (state) and {r} (local). The hypothesis expected {l} for both; the cords add to {r}.',
  'hist.timeline': 'Timeline and sources',
  'hist.corpus': 'Corpus of transcriptions of Inka and colonial khipus.',
  // How is it read? (the others are read.* of the core dictionary)
  'read.emptyNote': 'Note on empty cords',
  'read.left': 'Reading always goes from the left.',
  'read.group': 'The group rules over color.',
  'read.order': 'The order determines the function.',
  'read.stepsIntro': 'Construction steps of a khipu:',
  'read.steps': 'material selection, spinning, dyeing, twisting, cord, ordering, color, knot and mark.',
  // the journey says where each step leads
  'journey.learn.sub': 'Here: what a khipu is and how it is read',
  'journey.explore.sub': 'Leads to chapters 0–1: the model and its signature',
  'journey.solve.sub': 'Leads to chapters 2–4: the sealed rule, the corpus, chance',
  'journey.share.sub': 'Leads to chapter 5: the result as it came out',
  'journey.next.sub': 'Leads to the search: any khipu of the corpus',
  // header switch
  'extra.toggle': 'More explanation',
  // cover
  'cover.levelsMore': 'The three challenge levels',
} as const;

export const ES: Record<keyof typeof EN, string> = {
  'onboard.count': '{i} de {n}',
  'onboard.next': 'Siguiente',
  'onboard.prev': 'Anterior',
  'onboard.cards': 'Tarjetas, una por vez',
  'onboard.src': 'Fuente',
  'onboard.skip': 'Ya conozco los khipus → ir a los datos',
  'onboard.cite': 'Fuente: respuestas de la organización del evento, 28-nov-2026',
  'hist.c.model':
    'El modelo público QU1001 (Huánuco), una reconstrucción moderna que reordenó cuerdas, las reparte en dos bloques: {l} (estatal) y {r} (local). La hipótesis esperaba {l} en ambos; las cuerdas suman {r}.',
  'hist.timeline': 'Línea de tiempo y fuentes',
  'hist.corpus': 'Corpus de transcripciones de khipus incaicos y coloniales.',
  'read.emptyNote': 'Nota sobre las cuerdas vacías',
  'read.left': 'La lectura va siempre desde la izquierda.',
  'read.group': 'El grupo manda sobre el color.',
  'read.order': 'El orden determina la función.',
  'read.stepsIntro': 'Pasos constructivos de un khipu:',
  'read.steps': 'selección de material, hilado, teñido, torcido, cordón, ordenamiento, color, nudo y marca.',
  'journey.learn.sub': 'Aquí: qué es un khipu y cómo se lee',
  'journey.explore.sub': 'Lleva a los capítulos 0–1: el modelo y su firma',
  'journey.solve.sub': 'Lleva a los capítulos 2–4: la regla sellada, el corpus, el azar',
  'journey.share.sub': 'Lleva al capítulo 5: el resultado tal como salió',
  'journey.next.sub': 'Lleva al buscador: cualquier khipu del corpus',
  'extra.toggle': 'Más explicación',
  'cover.levelsMore': 'Los tres niveles del reto',
};
