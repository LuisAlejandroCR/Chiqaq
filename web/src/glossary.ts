// glossary.ts: the 27 technical terms of the page with a short ES/EN definition and "go deeper" links; the single source of truth
// for the popovers on the first appearance of each term and for the A-Z list of scene 5. Every external link was checked on
// 2026-11-28 with `curl -sI -L` (HTTP 200; the Pärssinen 2003 DOI of the "locke" term, added on 29-nov, too); internal links ("#scene-N") point to the scene where the term is shown (the old
// "#chN" chapters were retired on 29-nov). Figures come
// from README.md and docs/guion-pitch.md; none is new. Decimals follow the language (ES 0,30; EN 0.30).
import type { Lang } from './i18n';

export interface Term {
  key: string;
  name: Record<Lang, string>;
  es: string;
  en: string;
  /** "go deeper" links: https:// (a source) or #scene-N (the scene of this page where the term is shown) */
  links: string[];
}

const W = 'https://';

export const GLOSSARY: Term[] = [
  {
    key: 'khipu',
    name: { es: 'Khipu', en: 'Khipu' },
    es: 'Khipu (o quipu): registro inca de cuerdas anudadas; la posición y el tipo de nudo codifican números.',
    en: 'Khipu (quipu): an Inca record of knotted cords; knot position and type encode numbers.',
    links: [`${W}es.wikipedia.org/wiki/Quipu`, `${W}en.wikipedia.org/wiki/Quipu`],
  },
  {
    key: 'cordon',
    name: { es: 'Cuerda principal', en: 'Primary cord' },
    es: 'Cuerda principal: la cuerda horizontal de la que cuelgan las demás.',
    en: 'Primary cord: the horizontal cord the others hang from.',
    links: ['#scene-1', `${W}www.khipufieldguide.com/guidebook/Introduction.html`],
  },
  {
    key: 'colgante',
    name: { es: 'Cuerda colgante', en: 'Pendant cord' },
    es: 'Cuerda colgante: cada cuerda que cuelga de la principal; lleva un valor.',
    en: 'Pendant cord: each cord hanging from the primary cord; it carries a value.',
    links: ['#scene-1'],
  },
  {
    key: 'locke',
    name: { es: 'Sistema decimal de Locke', en: "Locke's decimal system" },
    es: 'Sistema decimal de Locke: lectura de los nudos descrita por L. Leland Locke en 1912; cada nivel de la cuerda es una potencia de 10. La administración inca usaba además una jerarquía decimal de 10 a 10 000 unidades domésticas (Pärssinen 2003).',
    en: "Locke's decimal system: the reading of knots described by L. Leland Locke in 1912; each level of the cord is a power of 10. Inca administration also used a decimal hierarchy of 10 to 10,000 households (Pärssinen 2003).",
    links: [`${W}en.wikipedia.org/wiki/Leslie_Leland_Locke`, `${W}en.wikipedia.org/wiki/Quipu`, `${W}doi.org/10.4000/books.ifea.861`],
  },
  {
    key: 'nudo-largo',
    name: { es: 'Nudo largo', en: 'Long knot' },
    es: 'Nudo largo: nudo con varias vueltas que marca las unidades de 2 a 9 (el número de vueltas es el dígito). El 1 se marca con un nudo en ocho.',
    en: 'Long knot: a knot with several turns marking units 2 to 9 (turns = digit). One is a figure-eight knot.',
    links: [`${W}www.khipufieldguide.com/guidebook/KhipuSigns.html`],
  },
  {
    key: 'qu-kh',
    name: { es: 'QU / KH', en: 'QU / KH' },
    es: 'QU / KH: identificadores del corpus del reto (QU) y del Open Khipu Repository (KH) para el mismo khipu.',
    en: 'QU / KH: identifiers of the challenge corpus (QU) and of the Open Khipu Repository (KH) for the same khipu.',
    links: [`${W}github.com/open-quipu/quipus`, `${W}zenodo.org/records/18025748`],
  },
  {
    key: 'okr',
    name: { es: 'Open Khipu Repository', en: 'Open Khipu Repository' },
    es: 'Open Khipu Repository: archivo abierto de datos de khipus, sucesor de la base de Harvard; versión con DOI en Zenodo.',
    en: 'Open Khipu Repository: open archive of khipu data, successor of the Harvard database; versioned with a DOI on Zenodo.',
    links: [`${W}github.com/khipulab/open-khipu-repository`, `${W}zenodo.org/records/18025748`],
  },
  {
    key: 'visita-1549',
    name: { es: 'Visita de 1549', en: '1549 inspection' },
    es: 'Visita de 1549: inspección colonial en Huánuco donde los chupaychus declararon sus servicios al Inca; QU1001 es una reconstrucción de esas cifras.',
    en: '1549 inspection: a colonial inspection in Huánuco where the Chupaychu declared their services to the Inca; QU1001 reconstructs those figures.',
    links: ['#scene-2', `${W}es.wikipedia.org/wiki/Hu%C3%A1nuco_Pampa`],
  },
  {
    key: 'firma',
    name: { es: 'Firma', en: 'Signature' },
    es: 'Firma: el patrón que se busca: dos bloques casi iguales y seis grupos cuyas sumas siguen el modelo de 1549.',
    en: 'Signature: the pattern searched for: two near-equal blocks and six groups whose sums follow the 1549 model.',
    links: ['#scene-2'],
  },
  {
    key: 'bloques',
    name: { es: 'Bloque estatal / local', en: 'State / local block' },
    es: 'Bloque estatal / local: las dos mitades del modelo (servicios al Estado inca y a la comunidad).',
    en: 'State / local block: the two halves of the model (services to the Inca state and to the community).',
    links: ['#scene-2'],
  },
  {
    key: 's1-s2',
    name: { es: 'Segmentación S1 / S2', en: 'Segmentation S1 / S2' },
    es: 'Segmentación S1 / S2: dos formas de partir el khipu en grupos: S1 por los espacios vacíos entre cuerdas, S2 por los tramos de color. Se evalúan por separado.',
    en: 'Segmentation S1 / S2: two ways of splitting a khipu into groups: S1 by empty spaces, S2 by color runs. Each is evaluated separately.',
    links: ['#scene-2'],
  },
  {
    key: 'preregistro',
    name: { es: 'Preregistro', en: 'Preregistration' },
    es: 'Preregistro: escribir y fechar la regla antes de mirar los datos, para no ajustarla a los resultados.',
    en: 'Preregistration: writing and dating the rule before looking at the data, so it cannot be tuned to the results.',
    links: [`${W}www.cos.io/initiatives/prereg`, `${W}en.wikipedia.org/wiki/Preregistration_%28science%29`, '#scene-3'],
  },
  {
    key: 'commit',
    name: { es: 'Commit', en: 'Commit' },
    es: 'Commit: una versión guardada del código con fecha y una huella única (hash); prueba cuándo se escribió algo.',
    en: 'Commit: a saved, dated version of the code with a unique fingerprint (hash); it shows when something was written.',
    links: [`${W}en.wikipedia.org/wiki/Commit_%28version_control%29`, `${W}git-scm.com/book/en/v2/Getting-Started-What-is-Git%3F`],
  },
  {
    key: 'enmienda',
    name: { es: 'Enmienda / fe de erratas', en: 'Amendment / erratum' },
    es: 'Enmienda / fe de erratas: cambio fechado que se añade al preregistro sin borrar el texto original.',
    en: 'Amendment / erratum: a dated change added to the preregistration without erasing the original text.',
    links: ['#scene-3'],
  },
  {
    key: 'compatible',
    name: { es: 'Compatible', en: 'Compatible' },
    es: 'Compatible: el khipu pasa todas las compuertas de la regla. Es estructura compatible, no una traducción.',
    en: 'Compatible: the khipu passes every gate of the rule. It is a compatible structure, not a translation.',
    links: ['#scene-3'],
  },
  {
    key: 'no-evaluable',
    name: { es: 'No evaluable', en: 'Not evaluable' },
    es: 'No evaluable: faltan datos para aplicar la regla (p. ej. una cuerda sin color o sin valor). Vacío no es cero; cada caso dice su motivo.',
    en: 'Not evaluable: data needed by the rule is missing (e.g. a cord without color or value). Empty is not zero; each case states its reason.',
    links: ['#scene-3'],
  },
  {
    key: 'nulo',
    name: { es: 'Nulo (hipótesis nula)', en: 'Null (hypothesis)' },
    es: 'Nulo (hipótesis nula): lo que se esperaría solo por azar. Aquí se construye barajando las cuerdas dentro de cada khipu.',
    en: 'Null (hypothesis): what chance alone would produce. Here it is built by shuffling cords within each khipu.',
    links: [`${W}es.wikipedia.org/wiki/Hip%C3%B3tesis_nula`, `${W}en.wikipedia.org/wiki/Null_hypothesis`],
  },
  {
    key: 'permutacion',
    name: { es: 'Prueba de permutación', en: 'Permutation test' },
    es: 'Prueba de permutación: se baraja muchas veces (aquí 1000) y se cuenta cuántas mezclas quedan igual o más parecidas que el khipu real.',
    en: 'Permutation test: shuffle many times (1,000 here) and count how many shuffles look as good as or better than the real khipu.',
    links: [`${W}en.wikipedia.org/wiki/Permutation_test`, '#scene-4'],
  },
  {
    key: 'p-valor',
    name: { es: 'p-valor', en: 'p-value' },
    es: 'p-valor: proporción de mezclas al azar que igualan o superan al khipu real. Un p de 0,30 significa que el azar lo iguala unas 3 de cada 10 veces.',
    en: 'p-value: share of random shuffles that match or beat the real khipu. A p of 0.30 means chance matches it about 3 times in 10.',
    links: [`${W}es.wikipedia.org/wiki/Valor_p`, `${W}en.wikipedia.org/wiki/P-value`],
  },
  {
    key: 'comparaciones-multiples',
    name: { es: 'Comparaciones múltiples', en: 'Multiple comparisons' },
    es: 'Comparaciones múltiples: al probar cientos de khipus, alguno sale con p bajo por suerte; por eso se corrige.',
    en: 'Multiple comparisons: testing hundreds of khipus, some get a low p by luck; that is why a correction is applied.',
    links: [`${W}en.wikipedia.org/wiki/Multiple_comparisons_problem`],
  },
  {
    key: 'bh',
    name: { es: 'Corrección de Benjamini-Hochberg (BH)', en: 'Benjamini-Hochberg (BH) correction' },
    es: 'Corrección de Benjamini-Hochberg (BH): ajusta los p de muchas pruebas para controlar la proporción de falsos hallazgos (aquí q = 0,05). p_bh es el p ya ajustado.',
    en: 'Benjamini-Hochberg (BH) correction: adjusts the p-values of many tests to control the false discovery rate (here q = 0.05). p_bh is the adjusted p.',
    links: [`${W}es.wikipedia.org/wiki/Tasa_de_descubrimiento_falso`, `${W}en.wikipedia.org/wiki/False_discovery_rate`],
  },
  {
    key: 'p-global',
    name: { es: 'p global', en: 'Global p' },
    es: 'p global: una sola prueba para todo el corpus: ¿hay más compatibles de los que daría el azar? Con 0 compatibles vale 1.',
    en: 'Global p: a single test for the whole corpus: are there more compatible khipus than chance would give? With 0 compatible it is 1.',
    links: ['#scene-4'],
  },
  {
    key: 'control-positivo',
    name: { es: 'Control positivo', en: 'Positive control' },
    es: 'Control positivo: un caso que la regla debe reconocer (QU1001). Lo reconoce, pero su p frente al azar ronda 0,30.',
    en: 'Positive control: a case the rule must recognize (QU1001). It does, but its p against chance is about 0.30.',
    links: [`${W}es.wikipedia.org/wiki/Control_cient%C3%ADfico`, `${W}en.wikipedia.org/wiki/Scientific_control`, '#scene-4'],
  },
  {
    key: 'control-negativo',
    name: { es: 'Control negativo', en: 'Negative control' },
    es: 'Control negativo: copias barajadas de QU1001 que la regla no debería aceptar más del 1 % de las veces. Aceptó 6,1 % (S1) y 10,2 % (S2): la regla es demasiado permisiva.',
    en: 'Negative control: shuffled copies of QU1001 the rule should accept at most 1 % of the time. It accepted 6.1 % (S1) and 10.2 % (S2): the rule is too permissive.',
    links: [`${W}es.wikipedia.org/wiki/Grupo_de_control`, '#scene-4'],
  },
  {
    key: 'intervalo',
    name: { es: 'Intervalo de confianza', en: 'Confidence interval' },
    es: 'Intervalo de confianza: rango de valores compatibles con lo medido (p. ej. 4,7–7,8 % para el 6,1 %).',
    en: 'Confidence interval: range of values compatible with the measurement (e.g. 4.7–7.8 % for 6.1 %).',
    links: [`${W}es.wikipedia.org/wiki/Intervalo_de_confianza`, `${W}en.wikipedia.org/wiki/Confidence_interval`],
  },
  {
    key: 'kfg',
    name: { es: 'Khipu Field Guide', en: 'Khipu Field Guide' },
    es: 'Khipu Field Guide: sitio de referencia con más de 700 khipus, dibujos y análisis; complementario al corpus del reto.',
    en: 'Khipu Field Guide: reference site with over 700 khipus, drawings and analyses; complementary to the challenge corpus.',
    links: [`${W}khipufieldguide.com/`],
  },
  {
    key: 'llms-txt',
    name: { es: 'llms.txt', en: 'llms.txt' },
    es: 'llms.txt: archivo de texto en la raíz del sitio que resume, para asistentes de IA, qué hay y cómo citarlo.',
    en: 'llms.txt: a text file at the site root that summarizes, for AI assistants, what is there and how to cite it.',
    links: [`${W}llmstxt.org/`],
  },
];

/** The links of a term that fit the active language: a Wikipedia page in the other language is left out when one exists. */
export function linksFor(term: Term, lang: Lang): string[] {
  const other = lang === 'es' ? 'en.wikipedia.org' : 'es.wikipedia.org';
  const fit = term.links.filter((h) => !h.includes(other));
  return fit.length ? fit : term.links;
}

export const byKey = (key: string): Term | undefined => GLOSSARY.find((g) => g.key === key);

/** Visible label of a link: the scene of this page, or the host of the source. */
export function linkLabel(href: string, lang: Lang): string {
  if (href.startsWith('#scene-')) return lang === 'es' ? `Escena ${href.slice(7)} de esta página` : `Scene ${href.slice(7)} of this page`;
  const host = new URL(href).hostname.replace(/^www\./, '');
  if (host.endsWith('wikipedia.org')) return 'Wikipedia';
  return host;
}
