// bibliography.ts: every source the page names, for the folded "Bibliografía" of scene 5 ("How it was computed"). Citations are
// copied, not rewritten: the APA lines of the knowledge base's bibliografia-jurado.md (Citas listas, encargos 2 and 3) and, for the
// sources already on the page, the cite strings of timeline.ts and the README references. Every external link was checked on
// 2026-11-29 with `curl -sI -L`. Works reviewed and left out (see that note) are not listed; nor is the 1583 "destruction" sentence.
import type { Lang } from './i18n';

export type BibGroup = 'model' | 'history' | 'data' | 'method';
export const BIB_GROUPS: BibGroup[] = ['model', 'history', 'data', 'method'];

export interface BibEntry {
  key: string;
  group: BibGroup;
  /** the citation as copied; *x* marks a title in italics */
  cite: string;
  /** the English APA line, when the source note gives one (connectors "In" and "&") */
  citeEn?: string;
  href: string;
  /** what the page takes from it, one short line per language */
  note: Record<Lang, string>;
}

const ORDONEZ = 'https://doi.org/10.22199/issn.0718-1043-2019-0001';

export const BIBLIO: BibEntry[] = [
  // ---- source of the model ----
  {
    key: 'bases-2026',
    group: 'model',
    cite: 'Hackatón Quipu 2026. Bases del reto: modelo de Huánuco en dos bloques. https://hackatonquipu.com/bases',
    href: 'https://hackatonquipu.com/bases',
    note: { es: 'El modelo en dos bloques que prueba la regla.', en: 'The two-block model the rule tests.' },
  },
  {
    key: 'rojas-2026',
    group: 'model',
    cite: 'Rojas, A. (2026, 28 de noviembre). *Modelo Huánuco* [Video]. YouTube. https://youtu.be/lzOsmjBCZ-4',
    citeEn: 'Rojas, A. (2026, November 28). *Modelo Huánuco* [Video]. YouTube. https://youtu.be/lzOsmjBCZ-4',
    href: 'https://youtu.be/lzOsmjBCZ-4',
    note: {
      es: 'Fuente oral del modelo: en el min 01:27 dice que usa la versión publicada por Pärssinen.',
      en: 'Oral source of the model: at min 01:27 it says it uses the version published by Pärssinen.',
    },
  },
  {
    key: 'textos-i',
    group: 'model',
    cite: 'Pärssinen, M. y Kiviharju, J. (2004). Textos andinos: Corpus de textos khipu incaicos y coloniales (Tomo I; Acta Ibero-americana Fennica, Series Hispano-americano [sic en LC] 6). Instituto Iberoamericano de Finlandia; Universidad Complutense de Madrid.',
    citeEn: 'Pärssinen, M., & Kiviharju, J. (2004). Textos andinos: Corpus de textos khipu incaicos y coloniales (Tomo I; Acta Ibero-americana Fennica, Series Hispano-americano [sic en LC] 6). Instituto Iberoamericano de Finlandia; Universidad Complutense de Madrid.',
    href: 'https://researchportal.helsinki.fi/en/publications/textos-andinos-corpus-de-textos-khipu-icaicos-y-coloniales-tomo-i/',
    note: {
      es: 'Edición de la visita de 1549 que usa el modelo (tomo I según el Khipu Field Guide; documento y páginas sin verificar).',
      en: 'Edition of the 1549 inspection the model uses (volume I according to the Khipu Field Guide; document and pages not verified).',
    },
  },
  {
    key: 'mori-malpartida-1967',
    group: 'model',
    cite: 'Mori, J., & Malpartida, H. (1967 [1549]). La visitación de los pueblos de los indios chupachos. En J. V. Murra (ed.), Visita de la provincia de León de Huánuco en 1562 (pp. 289–310). Huánuco: Universidad Nacional Hermilio Valdizán. (Sin DOI; datos tomados de la bibliografía de Ordóñez, 2019.)',
    href: ORDONEZ,
    note: { es: 'La visita de 1549; sin DOI, el enlace es el de Ordóñez (2019).', en: 'The 1549 inspection; no DOI, the link is that of Ordóñez (2019).' },
  },
  {
    key: 'ordonez-2019',
    group: 'model',
    cite: "Ordóñez, C. J. (2019). Mit'a para el inca: conexiones entre la construcción del palacio de Huánuco Pampa y la contribución de los grupos étnicos locales. Estudios Atacameños, 62, 5–41. https://doi.org/10.22199/issn.0718-1043-2019-0001",
    href: ORDONEZ,
    note: { es: 'Las cifras de la visita de 1549 que lee el modelo.', en: 'The figures of the 1549 inspection the model reads.' },
  },
  {
    key: 'textos-ii',
    group: 'model',
    cite: 'Pärssinen, M. y Kiviharju, J. (2010). Textos andinos: Corpus de textos khipu incaicos y coloniales (Tomo II). Instituto Iberoamericano de Finlandia; Universidad Complutense de Madrid.',
    citeEn: 'Pärssinen, M., & Kiviharju, J. (2010). Textos andinos: Corpus de textos khipu incaicos y coloniales (Tomo II). Instituto Iberoamericano de Finlandia; Universidad Complutense de Madrid.',
    href: 'https://researchportal.helsinki.fi/en/publications/textos-andinos-corpus-de-textos-khipu-incaicos-y-coloniales-tomo-/',
    note: {
      es: 'Doc. 36 (Canta, 1549), p. 294: otra visita de 1549, la de Canta, también tomó, al parecer, sus cifras de khipus locales. Caso paralelo; no es fuente del modelo.',
      en: 'Doc. 36 (Canta, 1549), p. 294: another 1549 inspection, at Canta, apparently also drew its figures from local khipus. A parallel case; not a source of the model.',
    },
  },
  // ---- history of the khipu ----
  {
    key: 'urton-2014',
    group: 'history',
    cite: 'Urton, G. (2014). From Middle Horizon cord-keeping to the rise of Inka khipus in the central Andes. Antiquity, 88(339), 205–221. https://doi.org/10.1017/S0003598X00050316',
    href: 'https://doi.org/10.1017/S0003598X00050316',
    note: { es: 'Khipus del Horizonte Medio, probablemente wari.', en: 'Middle Horizon khipus, probably Wari.' },
  },
  {
    key: 'urton-brezine-2005',
    group: 'history',
    cite: 'Urton, G., & Brezine, C. J. (2005). Khipu Accounting in Ancient Peru. Science, 309(5737), 1065–1067.',
    href: 'https://doi.org/10.1126/science.1113426',
    note: { es: 'Contabilidad inca en 21 khipus de Puruchuco.', en: 'Inka accounting in 21 khipus from Puruchuco.' },
  },
  {
    key: 'julien-1988',
    group: 'history',
    cite: 'Julien, C. J. (1988). How Inca Decimal Administration Worked. Ethnohistory, 35(3), 257–279. https://doi.org/10.2307/481802',
    href: 'https://doi.org/10.2307/481802',
    note: { es: 'La administración decimal inca.', en: 'Inca decimal administration.' },
  },
  {
    key: 'parssinen-2003',
    group: 'history',
    cite: "Pärssinen, M. (2003). Organización decimal: La teoría y la práctica. En Tawantinsuyu: El estado inca y su organización política (pp. 325–353). Institut français d'études andines. https://doi.org/10.4000/books.ifea.861",
    citeEn: "Pärssinen, M. (2003). Organización decimal: La teoría y la práctica. In Tawantinsuyu: El estado inca y su organización política (pp. 325–353). Institut français d'études andines. https://doi.org/10.4000/books.ifea.861",
    href: 'https://doi.org/10.4000/books.ifea.861',
    note: {
      es: 'Una jerarquía decimal de 10 a 10 000 unidades domésticas en la administración inca.',
      en: 'A decimal hierarchy of 10 to 10,000 households in Inca administration.',
    },
  },
  {
    key: 'brokaw-2013',
    group: 'history',
    cite: 'Brokaw, G. (2013). La recepción del quipu en el siglo XVI. En M. Curatola y J. C. de la Puente Luna (Eds.), El quipu colonial: Estudios y materiales (pp. 119–144). Pontificia Universidad Católica del Perú. https://doi.org/10.18800/9786124146275.004',
    href: 'https://doi.org/10.18800/9786124146275.004',
    note: {
      es: 'Tras el Tercer Concilio Limense (1583) hay menos referencias a khipus; la prohibición no fue universal.',
      en: 'After the Third Council of Lima (1583) references to khipus become scarcer; the ban was not universal.',
    },
  },
  {
    key: 'locke-1912',
    group: 'history',
    cite: 'Locke, L. L. (1912). The Ancient Quipu, a Peruvian Knot Record. American Anthropologist, 14(2), 325–332.',
    href: 'https://doi.org/10.1525/aa.1912.14.2.02a00070',
    note: { es: 'La lectura decimal de los nudos.', en: 'The decimal reading of the knots.' },
  },
  {
    key: 'ascher-1981',
    group: 'history',
    cite: 'Ascher, M., & Ascher, R. (1981). Code of the Quipu: A Study in Media, Mathematics, and Culture. Ann Arbor: University of Michigan Press. Library of Congress, LCCN 80025409.',
    href: 'https://lccn.loc.gov/80025409',
    note: { es: 'Estudio de medios, matemáticas y cultura.', en: 'A study in media, mathematics and culture.' },
  },
  {
    key: 'medrano-2021a',
    group: 'history',
    cite: 'Medrano, M. (2021a). Khipu transcription typologies: A corpus-based study of the Textos Andinos. Ethnohistory, 68(2), 311–341. https://doi.org/10.1215/00141801-8801912',
    href: 'https://doi.org/10.1215/00141801-8801912',
    note: {
      es: 'Límite: las transcripciones coloniales ya se estudian como corpus; aquí ninguna se usa como control.',
      en: 'A limit: colonial transcriptions are already studied as a corpus; none is used here as a control.',
    },
  },
  {
    key: 'medrano-2021b',
    group: 'history',
    cite: 'Medrano, M. (2021b). Quipus: Mil años de historia anudada en los Andes y su futuro digital. Editorial Planeta Perú.',
    href: 'https://www.planetadelibros.com.pe/libro-quipus/329855',
    note: {
      es: 'Historia del khipu y su futuro digital, según la reseña de Matienzo León (2024).',
      en: 'Khipu history and its digital future, according to the review by Matienzo León (2024).',
    },
  },
  // ---- data and the 3D model ----
  {
    key: 'okr-2025',
    group: 'data',
    cite: 'OKR Team. (2025). The Open Khipu Repository (Versión 2.1.0) [Conjunto de datos]. Zenodo. https://doi.org/10.5281/zenodo.18025748',
    citeEn: 'OKR Team (2025). The Open Khipu Repository (v2.1.0) [Dataset]. Zenodo.',
    href: 'https://doi.org/10.5281/zenodo.18025748',
    note: { es: 'Origen de los registros de cuerdas.', en: 'Origin of the cord records.' },
  },
  {
    key: 'open-quipu',
    group: 'data',
    cite: 'Open Quipu. *Open Quipu research databases*, built from OKR 2.1.0. MIT. https://github.com/open-quipu/quipus, commit 3b88bc3ed15bf18b404a89337156ab82695c0031.',
    href: 'https://github.com/open-quipu/quipus',
    note: { es: 'Los dos archivos que descarga el pipeline.', en: 'The two files the pipeline downloads.' },
  },
  {
    key: 'kfg',
    group: 'data',
    cite: 'Khipu Field Guide. https://khipufieldguide.com/',
    href: 'https://khipufieldguide.com/',
    note: { es: 'Sitio de referencia, complementario al corpus del reto.', en: 'Reference site, complementary to the challenge corpus.' },
  },
  {
    key: 'sketchfab-3d',
    group: 'data',
    cite: 'Daganibulo (Sketchfab), CC BY-NC 4.0. https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f',
    href: 'https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f',
    note: { es: 'Modelo 3D que inspira el khipu de la escena 1.', en: 'The 3D model that inspires the khipu of scene 1.' },
  },
  // ---- method ----
  {
    key: 'bh-1995',
    group: 'method',
    cite: 'Benjamini, Y. and Hochberg, Y. (1995). Controlling the False Discovery Rate: A Practical and Powerful Approach to Multiple Testing. Journal of the Royal Statistical Society: Series B 57(1): 289-300. https://doi.org/10.1111/j.2517-6161.1995.tb02031.x',
    href: 'https://doi.org/10.1111/j.2517-6161.1995.tb02031.x',
    note: { es: 'La corrección por comparaciones múltiples.', en: 'The multiple-testing correction.' },
  },
];

/** The citation in the language: the English APA line when there is one, else the copied line. */
export const citeOf = (b: BibEntry, lang: Lang): string => (lang === 'en' && b.citeEn ? b.citeEn : b.cite);
