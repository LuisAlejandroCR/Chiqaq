// timeline.ts: dated milestones of the khipu shown in the History tab; every milestone carries a reference checked on
// 2026-11-28 against its DOI record (Crossref + doi.org) or the Library of Congress catalog. The 1549 edition (Mori and Malpartida, 1967)
// has no DOI: its data are taken from the bibliography of Ordóñez (2019), which has one, and it is cited as such.
import type { Lang } from './i18n';

export interface Reference {
  cite: string; // authors, year, title, journal or publisher
  href?: string; // https://doi.org/... or the publisher's page; absent only for a source that has no DOI or page
}

export interface Milestone {
  year: Record<Lang, string>;
  text: Record<Lang, string>;
  /** second sentence with the model figures: {l} and {r} are filled from the cords of the model */
  model?: Record<Lang, string>;
  refs: Reference[];
}

const URTON_2014: Reference = {
  cite: 'Urton, G. (2014). From Middle Horizon cord-keeping to the rise of Inka khipus in the central Andes. Antiquity, 88(339), 205–221.',
  href: 'https://doi.org/10.1017/S0003598X00050316',
};

const LOCKE_1912: Reference = {
  cite: 'Locke, L. L. (1912). The Ancient Quipu, a Peruvian Knot Record. American Anthropologist, 14(2), 325–332.',
  href: 'https://doi.org/10.1525/aa.1912.14.2.02a00070',
};

/** Backs the decimal reading of the knots in the "How is it read?" tab: Locke 1912 (full text read, JSTOR Early Journal
 *  Content) gives 1, 10 and 100 for a single knot by its row from the main cord and calls the system strictly decimal. */
export const DECIMAL_REF = LOCKE_1912;

/** Corpus of transcriptions of Inka and colonial khipus (catalog record: Open Library OL16221917M, OCLC 58371346). The record does not
 *  say which khipus it includes, so the page describes it only as a corpus of transcriptions. Shown at the end of the timeline and in Sources. */
export const CORPUS_REF: Reference = {
  cite: 'Pärssinen, M., & Kiviharju, J. (2004). Textos andinos, t. 1: Corpus de textos khipu incaicos y coloniales. Madrid: Instituto Iberoamericano de Finlandia y Departamento de Filología, Universidad Complutense (Acta Ibero-americana Fennica, Ser. Hispano-americana 6). OCLC 58371346.',
  href: 'https://openlibrary.org/books/OL16221917M',
};

export const TIMELINE: Milestone[] = [
  {
    year: { es: 'c. 600–1000 d. C.', en: 'c. AD 600–1000' },
    text: {
      es: 'Hay khipus del Horizonte Medio, probablemente wari, anteriores a los incas.',
      en: 'Khipus from the Middle Horizon, probably Wari, predate the Inka.',
    },
    refs: [URTON_2014],
  },
  {
    year: { es: 'Siglos XV–XVI', en: '15th–16th centuries' },
    text: {
      es: 'En el Imperio inca, los khipus registraban datos de censo y tributo que pasaban entre niveles administrativos (estudio de 21 khipus de Puruchuco).',
      en: 'In the Inka Empire, khipus recorded census and tribute data passed between administrative levels (a study of 21 khipus from Puruchuco).',
    },
    refs: [{
        cite: 'Urton, G., & Brezine, C. J. (2005). Khipu Accounting in Ancient Peru. Science, 309(5737), 1065–1067.',
        href: 'https://doi.org/10.1126/science.1113426',
      }],
  },
  {
    year: { es: '1549', en: '1549' },
    text: {
      es: 'En 1549, una visita colonial a los chupaychos de Huánuco registró los servicios que prestaban al Inca.',
      en: 'In 1549 a colonial inspection of the Chupaychu of Huánuco recorded the services they rendered to the Inca.',
    },
    model: {
      es: 'El modelo del reto lee ese registro en dos bloques: {l} y {r}.',
      en: 'The challenge model reads that record as two blocks: {l} and {r}.',
    },
    refs: [
      {
        cite: 'Mori, J., & Malpartida, H. (1967 [1549]). La visitación de los pueblos de los indios chupachos. En J. V. Murra (ed.), Visita de la provincia de León de Huánuco en 1562 (pp. 289–310). Huánuco: Universidad Nacional Hermilio Valdizán. (Sin DOI; datos tomados de la bibliografía de Ordóñez, 2019.)',
      },
      {
        cite: "Ordóñez, C. J. (2019). Mit'a para el inca: conexiones entre la construcción del palacio de Huánuco Pampa y la contribución de los grupos étnicos locales. Estudios Atacameños, 62, 5–41. https://doi.org/10.22199/issn.0718-1043-2019-0001",
        href: 'https://doi.org/10.22199/issn.0718-1043-2019-0001',
      },
      {
        cite: 'Hackatón Quipu 2026. Bases del reto: modelo de Huánuco en dos bloques. https://hackatonquipu.com/bases',
        href: 'https://hackatonquipu.com/bases',
      },
      {
        cite: 'Julien, C. J. (1988). How Inca Decimal Administration Worked. Ethnohistory, 35(3), 257–279. https://doi.org/10.2307/481802',
        href: 'https://doi.org/10.2307/481802',
      },
    ],
  },
  {
    year: { es: '1583', en: '1583' },
    text: {
      es: 'A partir del Tercer Concilio Limense (1583) hay menos referencias a khipus; la prohibición que se le atribuye no fue universal.',
      en: 'After the Third Council of Lima (1583) references to khipus become scarcer; the ban attributed to it was not universal.',
    },
    refs: [{
        cite: 'Brokaw, G. (2013). La recepción del quipu en el siglo XVI. En El quipu colonial: estudios y materiales (pp. 119–144). Lima: PUCP. https://doi.org/10.18800/9786124146275.004',
        href: 'https://doi.org/10.18800/9786124146275.004',
      }],
  },
  {
    year: { es: '1912', en: '1912' },
    text: {
      es: 'L. Leland Locke describe la lectura decimal de los nudos: un nudo simple vale 1, 10 o 100 según su fila respecto de la cuerda principal.',
      en: 'L. Leland Locke describes the decimal reading of the knots: a single knot is 1, 10 or 100 by its row from the main cord.',
    },
    refs: [LOCKE_1912],
  },
  {
    year: { es: '1981', en: '1981' },
    text: {
      es: 'Marcia y Robert Ascher publican *Code of the Quipu*, un estudio de medios, matemáticas y cultura (*University of Michigan Press*).',
      en: 'Marcia and Robert Ascher publish *Code of the Quipu*, a study in media, mathematics and culture (*University of Michigan Press*).',
    },
    refs: [
      {
        cite: 'Ascher, M., & Ascher, R. (1981). Code of the Quipu: A Study in Media, Mathematics, and Culture. Ann Arbor: University of Michigan Press. Library of Congress, LCCN 80025409.',
        href: 'https://lccn.loc.gov/80025409',
      },
    ],
  },
  {
    year: { es: 'Hoy', en: 'Today' },
    text: {
      es: 'El Open Khipu Repository reúne datos abiertos de los khipus de estilo inca que se conservan.',
      en: 'The Open Khipu Repository holds open data on extant Inka-style khipus.',
    },
    refs: [{
        cite: 'OKR Team (2025). The Open Khipu Repository (v2.1.0) [Dataset]. Zenodo.',
        href: 'https://doi.org/10.5281/zenodo.18025748',
      }],
  },
];
