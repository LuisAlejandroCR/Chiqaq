// timeline.ts: dated milestones of the khipu shown in the History tab. Every reference was checked on 2026-11-28: its
// record (DOI via Crossref and doi.org, or the Library of Congress catalog) and its wording against the abstract or the full
// text. A milestone that could not be checked (the 1549 Huánuco inspection: no record of the Helmer edition) is not listed.
import type { Lang } from './i18n';

export interface Reference {
  cite: string; // authors, year, title, journal or publisher
  href: string; // https://doi.org/... or the publisher's page
}

export interface Milestone {
  year: Record<Lang, string>;
  text: Record<Lang, string>;
  ref: Reference;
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

export const TIMELINE: Milestone[] = [
  {
    year: { es: 'c. 600–1000 d. C.', en: 'c. AD 600–1000' },
    text: {
      es: 'Hay khipus del Horizonte Medio, probablemente wari, anteriores a los incas.',
      en: 'Khipus from the Middle Horizon, probably Wari, predate the Inka.',
    },
    ref: URTON_2014,
  },
  {
    year: { es: 'Siglos XV–XVI', en: '15th–16th centuries' },
    text: {
      es: 'En el Imperio inca, los khipus registraban datos de censo y tributo que pasaban entre niveles administrativos (estudio de 21 khipus de Puruchuco).',
      en: 'In the Inka Empire, khipus recorded census and tribute data passed between administrative levels (a study of 21 khipus from Puruchuco).',
    },
    ref: {
      cite: 'Urton, G., & Brezine, C. J. (2005). Khipu Accounting in Ancient Peru. Science, 309(5737), 1065–1067.',
      href: 'https://doi.org/10.1126/science.1113426',
    },
  },
  {
    year: { es: '1582–1583', en: '1582–1583' },
    text: {
      es: 'Al Tercer Concilio Limense se le atribuye una prohibición de los khipus; no fue universal, y su desuso fue gradual.',
      en: 'A ban on khipus is attributed to the Third Council of Lima; it was not universal, and their decline was gradual.',
    },
    ref: {
      cite: 'Brokaw, G. (2013). La recepción del quipu en el siglo XVI. En El quipu colonial: estudios y materiales (pp. 119–144). Pontificia Universidad Católica del Perú.',
      href: 'https://doi.org/10.18800/9786124146275.004',
    },
  },
  {
    year: { es: '1912', en: '1912' },
    text: {
      es: 'L. Leland Locke describe la lectura decimal de los nudos: un nudo simple vale 1, 10 o 100 según su fila respecto de la cuerda principal.',
      en: 'L. Leland Locke describes the decimal reading of the knots: a single knot is 1, 10 or 100 by its row from the main cord.',
    },
    ref: LOCKE_1912,
  },
  {
    year: { es: '1981', en: '1981' },
    text: {
      es: 'Marcia y Robert Ascher publican Code of the Quipu, un estudio de medios, matemáticas y cultura (University of Michigan Press).',
      en: 'Marcia and Robert Ascher publish Code of the Quipu, a study in media, mathematics and culture (University of Michigan Press).',
    },
    ref: {
      cite: 'Ascher, M., & Ascher, R. (1981). Code of the Quipu: A Study in Media, Mathematics, and Culture. Ann Arbor: University of Michigan Press. Library of Congress, LCCN 80025409.',
      href: 'https://lccn.loc.gov/80025409',
    },
  },
  {
    year: { es: 'Hoy', en: 'Today' },
    text: {
      es: 'El Open Khipu Repository reúne datos abiertos de los khipus de estilo inca que se conservan.',
      en: 'The Open Khipu Repository holds open data on extant Inka-style khipus.',
    },
    ref: {
      cite: 'OKR Team (2025). The Open Khipu Repository (v2.1.0) [Dataset]. Zenodo.',
      href: 'https://doi.org/10.5281/zenodo.18025748',
    },
  },
];
