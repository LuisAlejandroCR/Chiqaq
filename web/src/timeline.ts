// timeline.ts: dated milestones of the khipu shown in the History tab; every milestone carries a reference checked on
// 2026-11-28 against its DOI record (Crossref + doi.org) or the publisher's page. The 1549 edition (Mori and Malpartida, 1967)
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

/** Backs the decimal reading of the knots in the "How is it read?" tab (the abstract names a decimal place-value system). */
export const DECIMAL_REF = URTON_2014;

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
      es: 'L. Leland Locke publica un estudio del quipu peruano en American Anthropologist.',
      en: 'L. Leland Locke publishes a study of the Peruvian quipu in American Anthropologist.',
    },
    refs: [{
        cite: 'Locke, L. L. (1912). The Ancient Quipu, a Peruvian Knot Record. American Anthropologist, 14(2), 325–332.',
        href: 'https://doi.org/10.1525/aa.1912.14.2.02a00070',
      }],
  },
  {
    year: { es: '1981', en: '1981' },
    text: {
      es: 'Marcia y Robert Ascher publican *Code of the Quipu*, un estudio de medios, matemáticas y cultura (*University of Michigan Press*).',
      en: 'Marcia and Robert Ascher publish *Code of the Quipu*, a study in media, mathematics and culture (*University of Michigan Press*).',
    },
    refs: [{
        cite: 'Tropp, H. S. (1998). Review of Mathematics of the Incas: Code of the Quipu (first published by University of Michigan Press, 1981). The Mathematical Gazette, 82(494), 329–330.',
        href: 'https://doi.org/10.2307/3620440',
      }],
  },
  {
    year: { es: 'Hoy', en: 'Today' },
    text: {
      es: 'El Open Khipu Repository publica datos abiertos de khipus de estilo inca para la investigación.',
      en: 'The Open Khipu Repository publishes open data on Inka-style khipus for research.',
    },
    refs: [{
        cite: 'OKR Team (2025). The Open Khipu Repository (v2.1.0) [Dataset]. Zenodo.',
        href: 'https://doi.org/10.5281/zenodo.18025748',
      }],
  },
];
