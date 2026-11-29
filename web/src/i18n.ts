// i18n.ts: ES/EN dictionary for the whole page, initial language from navigator.language, remembered choice, html lang sync.
// Identifiers (QU1001, KH0519, S1/S2, p_bh, BH, PREREGISTRO.md) are never translated; the ES text is neutral Peruvian Spanish.

import * as s_onboarding from './strings/onboarding';
import * as s_khipu from './strings/khipu';
import * as s_spine from './strings/spine';
import * as s_compare from './strings/compare';
import * as s_method from './strings/method';
import * as s_khipu3d from './strings/khipu3d';
import * as s_legibility from './strings/legibility';
import * as s_levels from './strings/levels';
import * as s_story from './strings/story';
import * as s_story2 from './strings/story2';
import * as s_story3 from './strings/story3';
import * as s_story4 from './strings/story4';
import * as s_story5 from './strings/story5';

export type Lang = 'es' | 'en';
export const LANGS: readonly Lang[] = ['es', 'en'];
export const STORAGE_KEY = 'chiqaq-lang';

const EN_CORE = {
  // ---- static page ----
  'meta.description': 'Chiqaq: does the Huánuco 1549 signature appear in the khipu corpus more often than chance allows?',
  'skip': 'Skip to content',
  'footer': 'A match is a compatible structure, not a translation.',
  'loading': 'Loading corpus…',
  'boot.error': 'The explorer could not be built: {reason}.',
  'boot.unknown': 'unknown error',
  // ---- header ----
  'lang.label': 'Language',
  'lang.es': 'Español',
  'lang.en': 'English',
  'chapters.aria': 'Chapters',
  'chapters.stop': 'Chapter {i}: {title}',
  'ch0.title': 'A record that hangs',
  'ch1.title': 'The signature',
  'ch2.title': 'Sealed before looking',
  'ch3.title': 'The corpus',
  'ch4.title': 'Chance',
  'ch5.title': 'The five',
  'eyebrow': 'Chapter {n}',
  'hsearch.placeholder': 'Search QU/KH…',
  'hsearch.aria': 'Search a QU or KH code',
  'hsearch.find': 'Find',
  'hsearch.model': '{label}: the public model, shown at the top.',
  'hsearch.shown': '{label}: {status}.{ph}',
  'hsearch.phView': ' PLACEHOLDER view.',
  'hsearch.notShown': '{label} is evaluable but is not among the khipus shown in this page.',
  'status.compatible': 'compatible',
  'status.not_compatible': 'not compatible',
  'status.not_evaluable': 'not evaluable',
  'seg.cordOrder': 'Cord order',
  'mode.real': 'Real',
  'mode.shuffled': 'Shuffled',
  'theme.toLight.aria': 'Switch to light theme',
  'theme.toDark.aria': 'Switch to dark theme',
  // ---- khipu canvas and cords ----
  'canvas.aria': '{label}. {n} cords. Use the left and right arrow keys to move along the primary cord, Enter to pluck.',
  'viewer.hint': 'Hover, tap, or use the arrow keys on a cord: its value appears in the strip below the khipu.',
  'readout.idle': 'Hover, tap or focus a cord to read its value here.',
  'readout.aria': 'Selected cord',
  'cord.text': 'cord {order} · {color} · {value} · group {group}',
  'cord.noColor': 'no color',
  'cord.empty': 'empty',
  'cord.noGroup': 'none',
  // ---- chapter 0 ----
  'hero.title': 'A record that hangs',
  'hero.hint':
    'Brush the cords, drag one, or hover for its value. Knots are tied in the Locke decimal system: singles for tens and hundreds, a long knot for units 2 to 9, a figure-eight for 1.',
  'hero.noView': 'No khipu view could be loaded from data/ or fixtures/.',
  'hero.label': '{id}, the public Huánuco model',
  'topsearch.label': 'Search khipus and findings',
  'topsearch.placeholder': 'QU1001, Huánuco, control, not evaluable…',
  'cover.aria': 'What Chiqaq is',
  'cover.id': 'Chiqaq tests a rule for finding the Huánuco pattern in {n} khipus, and shows with controls why it is not enough.',
  'cover.idNoN': 'Chiqaq tests a rule for finding the Huánuco pattern in the khipu corpus, and shows with controls why it is not enough.',
  'cover.levels': 'Challenge levels',
  'cover.main': 'Main',
  'cover.l3': 'Level III · Validation',
  'cover.l3.sub': 'Controls and the BH correction: this is where the rule is shown not to be enough.',
  'cover.l1': 'Level I · Visual finder',
  'cover.l1.sub': 'Base: a real khipu that can be touched and shuffled.',
  'cover.l2': 'Level II · Ranking',
  'cover.l2.sub': 'Shown with its limits (none survives BH)',
  'cover.answerH': 'The short answer',
  'cover.answer': 'With this rule, as preregistered, there is no evidence of the signature in the corpus; the controls show the rule is too permissive to separate signal from chance.',
  'cover.asks': 'Questions',
  'cover.ask.khipu': 'What is a khipu?',
  'cover.ask.tested': 'What was tested?',
  'cover.ask.result': 'What came out?',
  'why.label': 'Why does it matter?',
  'why.0': 'All the analysis starts here: before looking for a pattern, one has to know how a khipu stores a number.',
  'why.1': 'Without an exact definition of the signature there is nothing to look for; the two blocks and their sums are what each khipu is compared with.',
  'why.2': 'Fixing the rule before looking prevents tuning it to the result; that is why every later change is dated and visible.',
  'why.3': 'The corpus is read in full: nothing is hidden and what cannot be read says why, so the result does not depend on what was left out.',
  'why.4': 'Chance also produces resemblances; only by comparing with the shuffles can one tell how much of a resemblance is luck.',
  'why.5': 'With hundreds of tests, some come out well by luck; the correction and the controls say whether the rule separates signal from chance.',
  'gloss.eyebrow': 'Glossary',
  'gloss.title': 'Glossary',
  'gloss.lede': 'The {n} technical terms of this page, each with a short definition and links to go deeper.',
  'gloss.deeper': 'Go deeper',
  'gloss.link': 'Glossary',
  // ---- chapter 1 ----
  'sig.title': 'The signature',
  'sig.noModel': 'The QU1001 model view is not loaded, so the signature cannot be drawn.',
  'sig.stageAria': 'Signature stage',
  'sig.stage1': '1 · Spatial (S1)',
  'sig.stage2': '2 · Color runs (S2)',
  'sig.stage3': '3 · Blocks',
  'sig.replay': 'Replay',
  'sig.label': '{id} signature',
  'sig.group': 'Group {n}',
  'sig.lede':
    'Before searching anything, the model has to be read. Spatial groups come from the empty space between cords; color runs come from the alternating color of the cords in the middle of the record. Their sums are the numbers the search looks for.',
  'sig.panelAria': 'State and local blocks',
  'sig.stateBlock': 'State block · cords 1–6 and 25',
  'sig.localBlock': 'Local block · cords 7–21 and 26',
  'sig.twoBlocks': 'Two blocks',
  'sig.diff': 'Difference {d} · {pct} % of the larger block.',
  'sig.resid': ' Residual cords 22–24: {r}.',
  'na': 'n/a',
  // ---- chapter 2 ----
  'prereg.title': 'Sealed before looking',
  'prereg.lede': 'The rule was written down before any khipu of the corpus was read. The card below points at the exact commit.',
  'prereg.commit': 'commit',
  'prereg.time': 'time',
  'prereg.rule': 'rule',
  'prereg.unavailable': 'unavailable in this build',
  'prereg.fixed': 'fixed before the corpus run',
  'prereg.amendNone': 'Amended on PLACEHOLDER after the negative control failed — see PREREGISTRO.md, Amendments.',
  'prereg.amendDone': 'Amended on {date} (commit {hash}) after the negative control failed — see PREREGISTRO.md, Amendments.',
  'prereg.amendPending': 'Amended after the negative control failed: amendment pending merge (commit {hash}, {date}).',
  // ---- chapter 3 ----
  'corpus.title': 'The corpus',
  'corpus.lede': 'Every khipu is read, and none is hidden. Each lands in one of three baskets, and the ones that cannot be read say why.',
  'corpus.loadedViews': '  {n} loaded views, not the corpus',
  'corpus.compatible': 'Compatible',
  'corpus.not_compatible': 'Not compatible',
  'corpus.not_evaluable': 'Not evaluable',
  'corpus.unknown': 'unknown',
  'corpus.recordsRead': '{n} records read, one thread each. ',
  'corpus.same': 'S1 and S2 give the same counts.',
  'corpus.differs': 'S1 differs: {a} · {b} · {c}.',
  'corpus.threadTitle': '{id}: {status}',
  'reason.color_missing': 'a cord has no recorded color, so the color runs cannot be read',
  'reason.no_level1_cords': 'no first-level cords were recorded',
  'reason.null_value_in_block': 'a cord inside a block has no value',
  'reason.null_value_in_candidate_stretch': 'a cord inside the candidate stretch has no value',
  'reason.none': 'no reason was recorded',
  'reason.other': 'the data does not allow a reading',
  // ---- chapter 4 ----
  'chance.title': 'Chance',
  'chance.noNull': 'No view with a permutation null is loaded.',
  'chance.pControl': 'p {p} · control, outside BH',
  'chance.pBh': 'p {p} · BH {bh}',
  'chance.heading': '{id}{kh} · cords in a shuffled order',
  'chance.chanceHead': 'CHANCE · {n} shuffles',
  'chance.signalHead': 'SIGNAL · p = {p}',
  'chance.chartPh': 'Null histogram of {n} shuffles as stacks of beads; the real value is marked in red. p is a placeholder.',
  'chance.chart': 'Null histogram of {n} shuffles as stacks of beads; the real value is {obs}, {ptext}.',
  'chance.shuffledLabel': '{id}, shuffled',
  'chance.axis': 'statistic of a shuffle',
  'chance.beadOne': 'one bead = one shuffle',
  'chance.beadMany': 'one bead = up to {n} shuffles',
  'chance.realPh': 'real · PLACEHOLDER',
  'chance.real': 'real {obs}',
  'chance.pPh': 'p = PLACEHOLDER',
  'chance.phNote': 'PLACEHOLDER · not pipeline output',
  'chance.replay': 'Replay',
  'chance.rngNote': 'Illustration: the order of the draws in this replay comes from a seeded random generator in the page, applied to the real histogram bins. It is not the order in which the pipeline produced the shuffles.',
  'chance.skip': 'Skip to result',
  'chance.lede':
    'Shuffle the cords inside a khipu and the structure breaks. Do it many times and the pile of grey-blue beads shows what chance alone produces. The red knot is where the real khipu falls.',
  'chance.noteControl': '{id} is the control, not a candidate: no khipu of the corpus passed the gate',
  'chance.noteSeg': '{seg} shown',
  'chance.noteOther': '{seg}: real {obs}, p {p}',
  'chance.noteRun': '{n} shuffles in the pipeline run',
  'chance.counter': 'shuffles {k} / {total}',
  // ---- chapter 5 ----
  'five.title': 'The five',
  'five.whyPh': 'PLACEHOLDER',
  'five.whyRanked': 'ranked #{rank}, below the top five',
  'five.whyRule': '{status} with the rule',
  'five.comp.sum': 'sum',
  'five.comp.structure': 'structure',
  'five.comp.color': 'color',
  'five.comp.round': 'round',
  'five.ledeEmpty':
    'The rule keeps a khipu only when it passes the gate and survives the multiple-comparison correction. None did, so nothing is ranked and the five places stay empty. The control and the lowest p of the corpus are shown below for reference, labeled for what they are.',
  'five.ledeRanked':
    'Concrete khipus an archaeologist can go and look at: the five best-ranked candidates, and the sixth, a little apart. Pick one to read its groups, its sums and the parts of its score.',
  'five.phSlots': '  {n} of 5 slots are fed by loaded views; the rest wait for the pipeline ranking',
  'five.rowAria': 'Ranked candidates',
  'five.whyNot': 'Why not top 5: {why}',
  'five.cardEmptyAria': '{rank}: not yet filled by the ranking (placeholder)',
  'five.cardAria': '{rank}: {id}{ph}',
  'five.cardPh': ' (placeholder)',
  'five.control': ' · CONTROL, reference only · {seg}',
  'five.miniAria': '{id}: {n} cords, {g} {seg} groups',
  'five.evaluation': 'Evaluation',
  'five.missNotComputed': '{label} not computed',
  'five.missOne': '{n} cord without a value',
  'five.missMany': '{n} cords without a value',
  'five.missing': 'What is missing: {list}',
  'five.nothingFlagged': 'nothing flagged',
  'five.pbhControl': 'p_bh: not applicable (control, outside the BH family)',
  'five.noNull': 'No permutation null has been run for this khipu.',
  'five.noneLoaded': 'No ranked candidate is loaded yet.',
  // ---- chapter 5, empty ranking ----
  'verdict.passGate': 'evaluable khipus pass the gate',
  'verdict.of': '{a} of {b}',
  'verdict.survive': 'survive BH correction (q {q})',
  'verdict.note': '{ev} evaluable of {records} records · {shuffles} shuffles each · S1 and S2 {agree}.',
  'verdict.agree': 'agree',
  'verdict.differ': 'differ',
  'verdict.slotsAria': 'Five candidate places, all empty',
  'verdict.slotCap': '#{i} · empty',
  'verdict.refsHead': 'For reference, not candidates',
  'verdict.control': 'Control · {id}{kh}',
  'verdict.controlLine': '{s1} in S1, {s2} in S2{strong}',
  'verdict.strong': ', strong',
  'verdict.realP': 'real {obs} · p {p}',
  'verdict.outside': 'Outside the BH family. Open it below.',
  'verdict.controlAria': 'Control {id}, reference only. Open it in the reading panel.',
  'verdict.lowest': 'Lowest p · {id}{kh}',
  'verdict.lowestLine': '{status} · {seg}',
  'verdict.lowestStat': 'real {obs} · p {p} · p_bh {pbh}',
  'verdict.notFinding': 'Not a finding: p_bh is {pbh} and the khipu does not pass the gate.',
  // ---- empty states ----
  'state.close': 'Close',
  'state.notEvaluableTitle': '{id} is not evaluable',
  'state.notEvaluableHead': 'NOT EVALUABLE',
  'state.reason': 'Reason: ',
  // ---- search section ----
  'search.title': 'Search the khipus',
  'search.lede':
    'Ask about a khipu or a finding of Chiqaq. Each answer shows what the analysis says and, beside it, the evidence that qualifies it.',
  'search.label': 'Search khipus and findings',
  'search.placeholder': 'QU1001, not evaluable, Huánuco, pendant cord…',
  'search.button': 'Search',
  'search.examples': 'Examples',
  'search.ex1': 'QU1001',
  'search.ex2': 'not evaluable',
  'search.ex3': 'Huánuco',
  'search.loading': 'Loading the index…',
  'search.unavailable': 'The search index could not be loaded. The rest of the page works without it.',
  'search.intro': 'Type a question to search the index.',
  'search.outOfScope': 'Out of scope. Only khipus and Chiqaq findings can be searched here.',
  'search.noResults': 'No results for “{q}”.',
  'search.count.one': '1 result',
  'search.count.many': '{n} results',
  'search.countShown': '{shown} of {n} results shown',
  'search.more': 'Show more',
  'search.analysis': 'What the analysis says',
  'search.contrast': 'Contrast',
  'search.status': 'Status',
  'search.seg': 'Segmentation',
  'search.p': 'p against the null',
  'search.pbh': 'p after BH correction',
  'search.pbhControl': 'not applicable (control, outside the BH family)',
  'search.notFinding': 'Not a finding: it does not pass the gate or does not survive the BH correction.',
  'search.pNone': 'not computed',
  'search.reason': 'Reason',
  'search.collection': 'Collection',
  'search.provenance': 'Provenance',
  'search.noContrast': 'No contrasting evidence is recorded.',
  'search.accessed': 'accessed {date}',
  'search.license': 'license: {license}',
  'search.kind.null': 'Against the null',
  'search.kind.erratum': 'Erratum',
  'search.kind.external': 'External source',
  'search.rel.origin': 'origin of the data',
  'search.rel.differs': 'differs from the analysis',
  'search.control': 'Public control: a reference, not a candidate.',
  'search.records': 'Records read',
  'search.reasons': 'Why records are not evaluable',
  'search.pGlobal': 'Global p',
  'search.survivors': 'Survive the BH correction',
  'search.dataFrom': 'Data from',
  // ---- challenge 1: complete the khipu ----
  'reto.kicker': 'Challenge 1',
  'reto.step': 'Step {i} of {n}',
  'reto.title': 'The khipu and its numbers',
  'reto.place': 'Huánuco · model QU1001',
  'guide.label': 'Challenge guide',
  'guide.intro': 'Today we read a khipu like archaeologists: first what is documented, then the model.',
  'guide.q': 'What is lost more easily from a khipu: a knot or a color?',
  'guide.ask': 'Ask for a hint ({i}/{n})',
  'guide.none': 'No hints left ({i}/{n})',
  'guide.h1': 'In the data, a cord with no recorded color has a null color, and a cord with no knots has a null value: empty is not zero (PREREGISTRO.md, section 1).',
  'guide.h2': 'The rule needs both: colors to read the alternation and values for the sums. If either is missing, the record is not evaluable, and its reason is shown.',
  'guide.h3': 'In the corpus ({seg}), {c} records cannot be evaluated because a color is missing and {v} because a value is missing, out of {n} read. They are lost almost equally.',
  'railguide.hello': 'Welcome to the challenge!',
  'railguide.s0': 'First, how a khipu holds numbers; then, completing one with the real figures of the model.',
  'railguide.s1': 'This is QU1001 complete: its cords, its groups and the signature that is searched for in the other khipus.',
  'railguide.s2': 'Here it is solved: the rule was sealed before looking, applied to the whole corpus and compared with chance.',
  'railguide.s3': 'With this rule, as preregistered, there is no evidence of the signature in the corpus; the controls show the rule is too permissive to separate signal from chance.',
  'railguide.s4': 'Now any khipu of the corpus can be searched by its QU or KH code.',
  'journey.aria': 'Journey through the page',
  'journey.current': 'current step',
  'journey.learn': 'Learn',
  'journey.learn.sub': 'What a khipu is and how it is read',
  'journey.explore': 'Explore',
  'journey.explore.sub': 'Chapters 0–1 · the model and its signature',
  'journey.solve': 'Solve',
  'journey.solve.sub': 'Chapters 2–4 · the sealed rule, the corpus, chance',
  'journey.share': 'Share',
  'journey.share.sub': 'Chapter 5 · the result as it came out',
  'journey.next': 'Go further',
  'journey.next.sub': 'Search any khipu of the corpus',
  'tabs.aria': 'About the khipu',
  'tab.history': 'History',
  'tab.read': 'How is it read?',
  'tab.sources': 'Sources',
  'hist.title': 'An archive made of fibre',
  'hist.p1': 'A khipu (or quipu) is an Andean record of knotted cords: pendant cords hang from a primary cord, and the position and type of each knot encode numbers.',
  'hist.more': 'Learn more about khipus',
  'hist.model': 'The public model QU1001 (Huánuco), a modern reconstruction that reordered cords, splits them into two blocks: {l} (state) and {r} (local). The model hypothesis expected {l} for both; the cords add to {r}, and the rule is evaluated on the real sums (PREREGISTRO.md, section 2).',
  'hist.timeline': 'Timeline',
  'hist.source': 'Source',
  'read.title': 'How the knots are read',
  'read.p1': 'Inka khipus follow a decimal system: each level of a cord is a power of ten. Thousands sit near the primary cord, then hundreds and tens; units are at the bottom.',
  'read.single': 'Single knot: one per unit of its level. At the hundreds level each one is 100; at the tens level, 10.',
  'read.long': 'Long knot: units 2 to 9; the number of turns is the digit.',
  'read.eight': 'Figure-eight knot: a unit of 1.',
  'read.empty': 'A cord with no knots has no value. Empty is not zero.',
  'read.example': 'Cord {n} of QU1001 holds {v}: {h} single knots at the hundreds level and {t} at the tens level.',
  'read.blocks': 'Two blocks: the state block is cords 1–6 and 25, the local block is cords 7–21 and 26. Cords 22–24 are residual and stay outside both sums.',
  'read.lv.th': 'thousands',
  'read.lv.h': 'hundreds',
  'read.lv.t': 'tens',
  'read.lv.u': 'units',
  'read.svg': 'Drawing of cord {n}: {h} knots at the hundreds level and {t} at the tens level, {v} in all.',
  'read.more': 'the knot signs',
  'read.moreIn': 'To go deeper, the Khipu Field Guide: ',
  'src.lede': 'Every historical date on this page cites its source: its record (DOI or Library of Congress catalog) was checked, and its wording was compared with the abstract or the full text; with one exception: the 1967 edition of the 1549 inspection has no DOI (its data come from the bibliography of Ordóñez, 2019). A date that could not be checked is left out. The model figures come from PREREGISTRO.md (section 2) and README.md (Limits).',
  'puzzle.title': 'Complete the khipu',
  'puzzle.about': 'About this challenge',
  'puzzle.aboutText': 'The cords and values are those of QU1001. Cords 22–24 are residual and are left out. The challenge teaches how to read; it is not part of the analysis.',
  'puzzle.goal': 'Move the marked cord and tie the missing knots to get {l} on the left and {r} on the right.',
  'puzzle.canvas': 'Challenge khipu: left block and right block',
  'puzzle.left': 'Left total',
  'puzzle.right': 'Right total',
  'puzzle.target': 'goal {v}',
  'puzzle.hint': 'Remember: at the hundreds level each single knot is 100; at the tens level, 10.',
  'puzzle.controls': 'Cords of the challenge',
  'puzzle.cord': 'Cord {n}',
  'puzzle.on': 'in the {side} block',
  'puzzle.sideL': 'left',
  'puzzle.sideR': 'right',
  'puzzle.moveTo': 'Move cord {n} to the {side} block',
  'puzzle.moveShort': 'Move to the {side} block',
  'puzzle.dragHint': 'With a mouse or a finger, it can also be dragged across the dashed line.',
  'puzzle.fixed': 'Cord {n} is already in its block; the marked cord is the one that moves.',
  'puzzle.moved': 'Cord {n} moved to the {side} block.',
  'puzzle.knots': 'Knots of cord {n}: {v}',
  'puzzle.untied': 'no knots',
  'puzzle.h': 'Hundreds',
  'puzzle.t': 'Tens',
  'puzzle.add': 'Add a {place} knot to cord {n}',
  'puzzle.remove': 'Remove a {place} knot from cord {n}',
  'puzzle.placeH': 'hundreds',
  'puzzle.placeT': 'tens',
  'puzzle.verify': 'Verify',
  'puzzle.reset': 'Start again',
  'puzzle.resetDone': 'The challenge starts again.',
  'puzzle.totals': 'Left {l}, right {r}.',
  'puzzle.vUntied': '{n} cord(s) still without knots: tie them before verifying.',
  'puzzle.vOff': 'Not yet: the left is {dl} away from its goal and the right is {dr} away from its goal.',
  'puzzle.vReal': 'Correct: {l} and {r}, with the cords laid out as in the model. The rule asks for more than this (alternating colors, round values), and even so it turned out too permissive.',
  'puzzle.vOther': 'The totals match, but this is not the layout of the model: other arrangements give the same sums. That is why the rule also looks at colors and groups.',
  'puzzle.missing': 'The QU1001 view is not loaded, so the challenge cannot be built.',
} as const;

/** Core dictionary plus the per-role modules of strings/ (a module key overrides a core key). */
const EN = { ...EN_CORE, ...s_onboarding.EN, ...s_khipu.EN, ...s_spine.EN, ...s_compare.EN, ...s_method.EN, ...s_khipu3d.EN, ...s_legibility.EN, ...s_levels.EN, ...s_story.EN, ...s_story2.EN, ...s_story3.EN, ...s_story4.EN, ...s_story5.EN };

export type Key = keyof typeof EN;

const ES_CORE: Record<keyof typeof EN_CORE, string> = {
  'meta.description': 'Chiqaq: ¿la firma de Huánuco 1549 aparece en el corpus de khipus más veces de lo que permite el azar?',
  'skip': 'Saltar al contenido',
  'footer': 'Una coincidencia es una estructura compatible, no una traducción.',
  'loading': 'Cargando el corpus…',
  'boot.error': 'No se pudo construir el explorador: {reason}.',
  'boot.unknown': 'error desconocido',
  'lang.label': 'Idioma',
  'lang.es': 'Español',
  'lang.en': 'English',
  'chapters.aria': 'Capítulos',
  'chapters.stop': 'Capítulo {i}: {title}',
  'ch0.title': 'Un registro que cuelga',
  'ch1.title': 'La firma',
  'ch2.title': 'Sellado antes de mirar',
  'ch3.title': 'El corpus',
  'ch4.title': 'El azar',
  'ch5.title': 'Los cinco',
  'eyebrow': 'Capítulo {n}',
  'hsearch.placeholder': 'Buscar QU/KH…',
  'hsearch.aria': 'Buscar un código QU o KH',
  'hsearch.find': 'Buscar',
  'hsearch.model': '{label}: el modelo público, mostrado arriba.',
  'hsearch.shown': '{label}: {status}.{ph}',
  'hsearch.phView': ' Vista PLACEHOLDER.',
  'hsearch.notShown': '{label} es evaluable, pero no está entre los khipus que se muestran en esta página.',
  'status.compatible': 'compatible',
  'status.not_compatible': 'no compatible',
  'status.not_evaluable': 'no evaluable',
  'seg.cordOrder': 'Orden de las cuerdas',
  'mode.real': 'Real',
  'mode.shuffled': 'Mezclado',
  'theme.toLight.aria': 'Cambiar al tema claro',
  'theme.toDark.aria': 'Cambiar al tema oscuro',
  'canvas.aria': '{label}. {n} cuerdas. Con las flechas izquierda y derecha se recorre la cuerda principal; con Enter se hace vibrar una cuerda.',
  'viewer.hint': 'Pasa el cursor, toca o usa las flechas sobre una cuerda: su valor aparece en la franja bajo el khipu.',
  'readout.idle': 'Al pasar el cursor, tocar o enfocar una cuerda, su valor aparece aquí.',
  'readout.aria': 'Cuerda seleccionada',
  'cord.text': 'cuerda {order} · {color} · {value} · grupo {group}',
  'cord.noColor': 'sin color',
  'cord.empty': 'vacía',
  'cord.noGroup': 'ninguno',
  'hero.title': 'Un registro que cuelga',
  'hero.hint':
    'Se pueden rozar las cuerdas, arrastrar una o pasar el cursor para ver su valor. Los nudos siguen el sistema decimal de Locke: nudos simples para decenas y centenas, un nudo largo para las unidades de 2 a 9 y un nudo en ocho para el 1.',
  'hero.noView': 'No se pudo cargar ninguna vista de khipu desde data/ ni desde fixtures/.',
  'hero.label': '{id}, el modelo público de Huánuco',
  'topsearch.label': 'Buscar khipus y hallazgos',
  'topsearch.placeholder': 'QU1001, Huánuco, control, no evaluables…',
  'cover.aria': 'Qué es Chiqaq',
  'cover.id': 'Chiqaq pone a prueba una regla para encontrar el patrón de Huánuco en {n} khipus, y muestra con controles por qué no basta.',
  'cover.idNoN': 'Chiqaq pone a prueba una regla para encontrar el patrón de Huánuco en el corpus de khipus, y muestra con controles por qué no basta.',
  'cover.levels': 'Niveles del reto',
  'cover.main': 'Principal',
  'cover.l3': 'Nivel III · Validación',
  'cover.l3.sub': 'Controles y corrección BH: aquí se ve por qué la regla no basta.',
  'cover.l1': 'Nivel I · Buscador visual',
  'cover.l1.sub': 'Base: un khipu real que se puede tocar y mezclar.',
  'cover.l2': 'Nivel II · Ranking',
  'cover.l2.sub': 'Mostrado con sus límites (ninguno sobrevive a BH)',
  'cover.answerH': 'La respuesta corta',
  'cover.answer': 'Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus; los controles muestran que la regla es demasiado permisiva para separar señal de azar.',
  'cover.asks': 'Preguntas',
  'cover.ask.khipu': '¿Qué es un khipu?',
  'cover.ask.tested': '¿Qué se probó?',
  'cover.ask.result': '¿Qué salió?',
  'why.label': '¿Por qué importa?',
  'why.0': 'Todo el análisis parte de aquí: antes de buscar un patrón hay que saber cómo un khipu guarda un número.',
  'why.1': 'Sin una definición exacta de la firma no hay nada que buscar; los dos bloques y sus sumas son lo que se compara con cada khipu.',
  'why.2': 'Fijar la regla antes de mirar impide ajustarla a lo que salga; por eso cada cambio posterior queda fechado y a la vista.',
  'why.3': 'El corpus se lee entero: nada se oculta y lo que no se puede leer dice por qué, así que el resultado no depende de lo que se omitió.',
  'why.4': 'El azar también produce parecidos; solo comparando con las mezclas se sabe cuánto de un parecido es suerte.',
  'why.5': 'Con cientos de pruebas, alguna sale bien por suerte; la corrección y los controles dicen si la regla separa señal de azar.',
  'gloss.eyebrow': 'Glosario',
  'gloss.title': 'Glosario',
  'gloss.lede': 'Los {n} términos técnicos de esta página, cada uno con su definición corta y enlaces para profundizar.',
  'gloss.deeper': 'Profundizar',
  'gloss.link': 'Glosario',
  'sig.title': 'La firma',
  'sig.noModel': 'La vista del modelo QU1001 no está cargada, así que no se puede dibujar la firma.',
  'sig.stageAria': 'Etapa de la firma',
  'sig.stage1': '1 · Espacial (S1)',
  'sig.stage2': '2 · Tramos de color (S2)',
  'sig.stage3': '3 · Bloques',
  'sig.replay': 'Repetir',
  'sig.label': 'Firma de {id}',
  'sig.group': 'Grupo {n}',
  'sig.lede':
    'Antes de buscar nada, hay que leer el modelo. Los grupos espaciales salen del espacio vacío entre cuerdas; los tramos de color, de la alternancia de colores de las cuerdas del centro del registro. Sus sumas son los números que se buscan en el corpus.',
  'sig.panelAria': 'Bloques estatal y local',
  'sig.stateBlock': 'Bloque estatal · cuerdas 1–6 y 25',
  'sig.localBlock': 'Bloque local · cuerdas 7–21 y 26',
  'sig.twoBlocks': 'Dos bloques',
  'sig.diff': 'Diferencia {d} · {pct} % del bloque mayor.',
  'sig.resid': ' Cuerdas residuales 22–24: {r}.',
  'na': 'n/d',
  'prereg.title': 'Sellado antes de mirar',
  'prereg.lede': 'La regla se escribió antes de leer cualquier khipu del corpus. La ficha de abajo apunta al commit exacto.',
  'prereg.commit': 'commit',
  'prereg.time': 'hora',
  'prereg.rule': 'regla',
  'prereg.unavailable': 'no disponible en esta compilación',
  'prereg.fixed': 'fijada antes de correr el corpus',
  'prereg.amendNone': 'Enmendado en PLACEHOLDER tras fallar el control negativo — véase PREREGISTRO.md, sección Amendments.',
  'prereg.amendDone': 'Enmendado el {date} (commit {hash}) tras fallar el control negativo — véase PREREGISTRO.md, sección Amendments.',
  'prereg.amendPending': 'Enmendado tras fallar el control negativo: enmienda pendiente de fusión (commit {hash}, {date}).',
  'corpus.title': 'El corpus',
  'corpus.lede': 'Se lee cada khipu y ninguno se oculta. Cada uno cae en una de tres canastas, y los que no se pueden leer explican por qué.',
  'corpus.loadedViews': '  {n} vistas cargadas, no el corpus',
  'corpus.compatible': 'Compatibles',
  'corpus.not_compatible': 'No compatibles',
  'corpus.not_evaluable': 'No evaluables',
  'corpus.unknown': 'desconocido',
  'corpus.recordsRead': '{n} registros leídos, un hilo por cada uno. ',
  'corpus.same': 'S1 y S2 dan los mismos conteos.',
  'corpus.differs': 'S1 difiere: {a} · {b} · {c}.',
  'corpus.threadTitle': '{id}: {status}',
  'reason.color_missing': 'una cuerda no tiene color registrado, así que no se pueden leer los tramos de color',
  'reason.no_level1_cords': 'no se registraron cuerdas de primer nivel',
  'reason.null_value_in_block': 'una cuerda dentro de un bloque no tiene valor',
  'reason.null_value_in_candidate_stretch': 'una cuerda dentro del tramo candidato no tiene valor',
  'reason.none': 'no se registró ningún motivo',
  'reason.other': 'los datos no permiten una lectura',
  'chance.title': 'El azar',
  'chance.noNull': 'No hay cargada ninguna vista con un nulo de permutaciones.',
  'chance.pControl': 'p {p} · control, fuera de BH',
  'chance.pBh': 'p {p} · BH {bh}',
  'chance.heading': '{id}{kh} · cuerdas en orden mezclado',
  'chance.chanceHead': 'AZAR · {n} mezclas',
  'chance.signalHead': 'SEÑAL · p = {p}',
  'chance.chartPh': 'Histograma del nulo de {n} mezclas como pilas de cuentas; el valor real se marca en rojo. p es un marcador de posición.',
  'chance.chart': 'Histograma del nulo de {n} mezclas como pilas de cuentas; el valor real es {obs}, {ptext}.',
  'chance.shuffledLabel': '{id}, mezclado',
  'chance.axis': 'estadístico de una mezcla',
  'chance.beadOne': 'una cuenta = una mezcla',
  'chance.beadMany': 'una cuenta = hasta {n} mezclas',
  'chance.realPh': 'real · PLACEHOLDER',
  'chance.real': 'real {obs}',
  'chance.pPh': 'p = PLACEHOLDER',
  'chance.phNote': 'PLACEHOLDER · no es salida del análisis',
  'chance.replay': 'Repetir',
  'chance.rngNote': 'Ilustración: el orden de los sorteos de esta repetición lo genera la página con un generador aleatorio con semilla, aplicado a las barras reales del histograma. No es el orden en que el análisis produjo los barajados.',
  'chance.skip': 'Ir al resultado',
  'chance.lede':
    'Si se mezclan las cuerdas de un khipu, la estructura se rompe. Repitiéndolo muchas veces, la pila de cuentas gris azuladas muestra lo que produce el azar por sí solo. El nudo rojo marca dónde cae el khipu real.',
  'chance.noteControl': '{id} es el control, no un candidato: ningún khipu del corpus pasó el filtro',
  'chance.noteSeg': 'se muestra {seg}',
  'chance.noteOther': '{seg}: real {obs}, p {p}',
  'chance.noteRun': '{n} mezclas en la corrida del análisis',
  'chance.counter': 'mezclas {k} / {total}',
  'five.title': 'Los cinco',
  'five.whyPh': 'PLACEHOLDER',
  'five.whyRanked': 'en el puesto n.º {rank}, fuera de los cinco primeros',
  'five.whyRule': '{status} según la regla',
  'five.comp.sum': 'suma',
  'five.comp.structure': 'estructura',
  'five.comp.color': 'color',
  'five.comp.round': 'redondeo',
  'five.ledeEmpty':
    'La regla solo conserva un khipu si pasa el filtro y sobrevive a la corrección por comparaciones múltiples. Ninguno lo logró, así que no hay ranking y los cinco lugares quedan vacíos. Abajo se muestran, como referencia y con su etiqueta, el control y el p más bajo del corpus.',
  'five.ledeRanked':
    'Khipus concretos que un arqueólogo puede ir a ver: los cinco candidatos mejor clasificados y un sexto, un poco aparte. Al elegir uno se leen sus grupos, sus sumas y las partes de su puntaje.',
  'five.phSlots': '  {n} de 5 lugares se llenan con vistas cargadas; el resto espera el ranking del análisis',
  'five.rowAria': 'Candidatos clasificados',
  'five.whyNot': 'Por qué no está entre los 5 primeros: {why}',
  'five.cardEmptyAria': '{rank}: aún sin llenar por el ranking (marcador de posición)',
  'five.cardAria': '{rank}: {id}{ph}',
  'five.cardPh': ' (marcador de posición)',
  'five.control': ' · CONTROL, solo referencia · {seg}',
  'five.miniAria': '{id}: {n} cuerdas, {g} grupos {seg}',
  'five.evaluation': 'Evaluación',
  'five.missNotComputed': '{label} sin calcular',
  'five.missOne': '{n} cuerda sin valor',
  'five.missMany': '{n} cuerdas sin valor',
  'five.missing': 'Lo que falta: {list}',
  'five.nothingFlagged': 'nada marcado',
  'five.pbhControl': 'p_bh: no aplica (control, fuera de la familia BH)',
  'five.noNull': 'No se corrió ningún nulo de permutaciones para este khipu.',
  'five.noneLoaded': 'Todavía no hay ningún candidato clasificado cargado.',
  'verdict.passGate': 'khipus evaluables pasan el filtro',
  'verdict.of': '{a} de {b}',
  'verdict.survive': 'sobreviven a la corrección BH (q {q})',
  'verdict.note': '{ev} evaluables de {records} registros · {shuffles} mezclas cada uno · S1 y S2 {agree}.',
  'verdict.agree': 'coinciden',
  'verdict.differ': 'difieren',
  'verdict.slotsAria': 'Cinco lugares de candidatos, todos vacíos',
  'verdict.slotCap': 'n.º {i} · vacío',
  'verdict.refsHead': 'Solo como referencia, no son candidatos',
  'verdict.control': 'Control · {id}{kh}',
  'verdict.controlLine': '{s1} en S1, {s2} en S2{strong}',
  'verdict.strong': ', fuerte',
  'verdict.realP': 'real {obs} · p {p}',
  'verdict.outside': 'Fuera de la familia BH. Se abre abajo.',
  'verdict.controlAria': 'Control {id}, solo referencia. Abrirlo en el panel de lectura.',
  'verdict.lowest': 'p más bajo · {id}{kh}',
  'verdict.lowestLine': '{status} · {seg}',
  'verdict.lowestStat': 'real {obs} · p {p} · p_bh {pbh}',
  'verdict.notFinding': 'No es un hallazgo: p_bh vale {pbh} y el khipu no pasa el filtro.',
  'state.close': 'Cerrar',
  'state.notEvaluableTitle': '{id} no es evaluable',
  'state.notEvaluableHead': 'NO EVALUABLE',
  'state.reason': 'Motivo: ',
  'search.title': 'Buscar khipus',
  'search.lede':
    'Se puede preguntar por un khipu o por un hallazgo de Chiqaq. Cada respuesta muestra lo que dice el análisis y, al lado, la evidencia que lo matiza.',
  'search.label': 'Buscar khipus y hallazgos',
  'search.placeholder': 'QU1001, no evaluable, Huánuco, cuerda colgante…',
  'search.button': 'Buscar',
  'search.examples': 'Ejemplos',
  'search.ex1': 'QU1001',
  'search.ex2': 'no evaluable',
  'search.ex3': 'Huánuco',
  'search.loading': 'Cargando el índice…',
  'search.unavailable': 'No se pudo cargar el índice de búsqueda. El resto de la página funciona sin él.',
  'search.intro': 'Escribir una pregunta para buscar en el índice.',
  'search.outOfScope': 'Fuera de alcance. Aquí solo se puede buscar sobre khipus y hallazgos de Chiqaq.',
  'search.noResults': 'Sin resultados para «{q}».',
  'search.count.one': '1 resultado',
  'search.count.many': '{n} resultados',
  'search.countShown': '{shown} de {n} resultados mostrados',
  'search.more': 'Mostrar más',
  'search.analysis': 'Lo que dice el análisis',
  'search.contrast': 'Contraste',
  'search.status': 'Estado',
  'search.seg': 'Segmentación',
  'search.p': 'p frente al nulo',
  'search.pbh': 'p tras la corrección BH',
  'search.pbhControl': 'no aplica (control, fuera de la familia BH)',
  'search.notFinding': 'No es un hallazgo: no pasa el filtro o no sobrevive a la corrección BH.',
  'search.pNone': 'sin calcular',
  'search.reason': 'Motivo',
  'search.collection': 'Colección',
  'search.provenance': 'Procedencia',
  'search.noContrast': 'No hay evidencia de contraste registrada.',
  'search.accessed': 'consultado el {date}',
  'search.license': 'licencia: {license}',
  'search.kind.null': 'Frente al nulo',
  'search.kind.erratum': 'Fe de erratas',
  'search.kind.external': 'Fuente externa',
  'search.rel.origin': 'origen de los datos',
  'search.rel.differs': 'difiere del análisis',
  'search.control': 'Control público: una referencia, no un candidato.',
  'search.records': 'Registros leídos',
  'search.reasons': 'Por qué los registros no son evaluables',
  'search.pGlobal': 'p global',
  'search.survivors': 'Sobreviven a la corrección BH',
  'search.dataFrom': 'Datos de',
  // ---- reto 1: completa el khipu ----
  'reto.kicker': 'Reto 1',
  'reto.step': 'Paso {i} de {n}',
  'reto.title': 'El khipu y sus cifras',
  'reto.place': 'Huánuco · modelo QU1001',
  'guide.label': 'Guía del reto',
  'guide.intro': 'Hoy leeremos un khipu como arqueólogos: primero lo documentado, luego el modelo.',
  'guide.q': '¿Qué crees que se pierde más fácil de un khipu: un nudo o un color?',
  'guide.ask': 'Pídele una pista ({i}/{n})',
  'guide.none': 'No quedan pistas ({i}/{n})',
  'guide.h1': 'En los datos, una cuerda sin color registrado tiene color nulo, y una sin nudos, valor nulo: vacío no es cero (PREREGISTRO.md, sección 1).',
  'guide.h2': 'La regla necesita los dos: los colores para leer la alternancia y los valores para las sumas. Si falta uno, el registro queda no evaluable, con su motivo.',
  'guide.h3': 'En el corpus ({seg}), {c} registros no se pueden evaluar por un color faltante y {v} por un valor faltante, de {n} leídos. Se pierden casi por igual.',
  'railguide.hello': '¡Te damos la bienvenida al reto!',
  'railguide.s0': 'Primero, cómo guarda números un khipu; luego, completar uno con las cifras reales del modelo.',
  'railguide.s1': 'Este es QU1001 completo: sus cuerdas, sus grupos y la firma que se busca en los demás khipus.',
  'railguide.s2': 'Aquí se resuelve: la regla se selló antes de mirar, se aplicó a todo el corpus y se comparó con el azar.',
  'railguide.s3': 'Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus; los controles muestran que la regla es demasiado permisiva para separar señal de azar.',
  'railguide.s4': 'Ahora cualquier khipu del corpus se puede buscar por su código QU o KH.',
  'journey.aria': 'Recorrido por la página',
  'journey.current': 'paso actual',
  'journey.learn': 'Aprende',
  'journey.learn.sub': 'Qué es un khipu y cómo se lee',
  'journey.explore': 'Explora',
  'journey.explore.sub': 'Capítulos 0–1 · el modelo y su firma',
  'journey.solve': 'Resuelve',
  'journey.solve.sub': 'Capítulos 2–4 · la regla sellada, el corpus, el azar',
  'journey.share': 'Comparte',
  'journey.share.sub': 'Capítulo 5 · el resultado tal como salió',
  'journey.next': 'Avanza',
  'journey.next.sub': 'Buscar cualquier khipu del corpus',
  'tabs.aria': 'Sobre el khipu',
  'tab.history': 'Historia',
  'tab.read': '¿Cómo se lee?',
  'tab.sources': 'Fuentes',
  'hist.title': 'Un archivo hecho de fibra',
  'hist.p1': 'Un khipu (o quipu) es un registro andino de cuerdas anudadas: de una cuerda principal cuelgan cuerdas colgantes, y la posición y el tipo de cada nudo codifican números.',
  'hist.more': 'Profundizar sobre los khipus',
  'hist.model': 'El modelo público QU1001 (Huánuco), una reconstrucción moderna que reordenó cuerdas, las reparte en dos bloques: {l} (estatal) y {r} (local). La hipótesis del modelo esperaba {l} en ambos; las cuerdas suman {r}, y la regla se evalúa sobre las sumas reales (PREREGISTRO.md, sección 2).',
  'hist.timeline': 'Línea de tiempo',
  'hist.source': 'Fuente',
  'read.title': 'Cómo se leen los nudos',
  'read.p1': 'Los khipus incas siguen un sistema decimal: cada nivel de la cuerda es una potencia de diez. Los miles quedan cerca de la cuerda principal, luego las centenas y las decenas; las unidades, abajo.',
  'read.single': 'Nudo simple: uno por cada unidad de su nivel. En el nivel de las centenas cada uno vale 100; en el de las decenas, 10.',
  'read.long': 'Nudo largo: unidades de 2 a 9; el número de vueltas es el dígito.',
  'read.eight': 'Nudo en ocho: una unidad de 1.',
  'read.empty': 'Una cuerda sin nudos no tiene valor. Vacío no es cero.',
  'read.example': 'La cuerda {n} de QU1001 guarda {v}: {h} nudos simples en el nivel de las centenas y {t} en el de las decenas.',
  'read.blocks': 'Dos bloques: el estatal son las cuerdas 1–6 y 25; el local, las cuerdas 7–21 y 26. Las cuerdas 22–24 son residuales y quedan fuera de ambas sumas.',
  'read.lv.th': 'miles',
  'read.lv.h': 'centenas',
  'read.lv.t': 'decenas',
  'read.lv.u': 'unidades',
  'read.svg': 'Dibujo de la cuerda {n}: {h} nudos en el nivel de las centenas y {t} en el de las decenas, {v} en total.',
  'read.more': 'los signos de los nudos',
  'read.moreIn': 'Para profundizar, el Khipu Field Guide: ',
  'src.lede': 'Cada fecha histórica de esta página cita su fuente: se comprobó su registro (DOI o catálogo de la Biblioteca del Congreso) y se contrastó su redacción con el resumen o el texto completo; con una excepción: la edición de 1967 de la visita de 1549 no tiene DOI (sus datos vienen de la bibliografía de Ordóñez, 2019). Una fecha que no se pudo comprobar no se pone. Las cifras del modelo vienen de PREREGISTRO.md (sección 2) y de README.md (Limits).',
  'puzzle.title': 'Completa el khipu',
  'puzzle.about': 'Sobre este reto',
  'puzzle.aboutText': 'Las cuerdas y los valores son los de QU1001. Las cuerdas 22–24 son residuales y quedan fuera. El reto enseña a leer; no es parte del análisis.',
  'puzzle.goal': 'Se mueve la cuerda marcada y se anudan las que faltan hasta lograr {l} a la izquierda y {r} a la derecha.',
  'puzzle.canvas': 'Khipu del reto: bloque izquierdo y bloque derecho',
  'puzzle.left': 'Total izquierda',
  'puzzle.right': 'Total derecha',
  'puzzle.target': 'meta {v}',
  'puzzle.hint': 'Recordatorio: en el nivel de las centenas cada nudo simple vale 100; en el de las decenas, 10.',
  'puzzle.controls': 'Cuerdas del reto',
  'puzzle.cord': 'Cuerda {n}',
  'puzzle.on': 'en el bloque {side}',
  'puzzle.sideL': 'izquierdo',
  'puzzle.sideR': 'derecho',
  'puzzle.moveTo': 'Mover la cuerda {n} al bloque {side}',
  'puzzle.moveShort': 'Mover al bloque {side}',
  'puzzle.dragHint': 'Con el mouse o el dedo, también se puede arrastrar sobre la línea punteada.',
  'puzzle.fixed': 'La cuerda {n} ya está en su bloque; la que se mueve es la cuerda marcada.',
  'puzzle.moved': 'La cuerda {n} pasó al bloque {side}.',
  'puzzle.knots': 'Nudos de la cuerda {n}: {v}',
  'puzzle.untied': 'sin nudos',
  'puzzle.h': 'Centenas',
  'puzzle.t': 'Decenas',
  'puzzle.add': 'Agregar un nudo de {place} a la cuerda {n}',
  'puzzle.remove': 'Quitar un nudo de {place} a la cuerda {n}',
  'puzzle.placeH': 'centenas',
  'puzzle.placeT': 'decenas',
  'puzzle.verify': 'Verificar',
  'puzzle.reset': 'Empezar de nuevo',
  'puzzle.resetDone': 'El reto empieza de nuevo.',
  'puzzle.totals': 'Izquierda {l}, derecha {r}.',
  'puzzle.vUntied': 'Aún hay {n} cuerda(s) sin nudos: se anudan antes de verificar.',
  'puzzle.vOff': 'Todavía no: a la izquierda le faltan {dl} para su meta y a la derecha, {dr}.',
  'puzzle.vReal': 'Correcto: {l} y {r}, con las cuerdas dispuestas como en el modelo. La regla pide más que esto (colores alternos, valores redondos) y, aun así, resultó demasiado permisiva.',
  'puzzle.vOther': 'Los totales cuadran, pero esta no es la disposición del modelo: otras combinaciones dan las mismas sumas. Por eso la regla mira también colores y grupos.',
  'puzzle.missing': 'La vista de QU1001 no está cargada, así que el reto no se puede armar.',
};

const ES: Record<Key, string> = { ...ES_CORE, ...s_onboarding.ES, ...s_khipu.ES, ...s_spine.ES, ...s_compare.ES, ...s_method.ES, ...s_khipu3d.ES, ...s_legibility.ES, ...s_levels.ES, ...s_story.ES, ...s_story2.ES, ...s_story3.ES, ...s_story4.ES, ...s_story5.ES };

export const DICT: Record<Lang, Record<Key, string>> = { en: EN, es: ES };

/** Minimal shapes so the language logic runs in tests without a DOM. */
export interface NavLike {
  language?: string;
  languages?: readonly string[];
}
export interface StoreLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
export interface DocLike {
  documentElement: { lang: string };
}

const isLang = (x: unknown): x is Lang => x === 'es' || x === 'en';

/** A language tag starting with "es" is Spanish; anything else is English. */
export function langFromTag(tag: string | undefined | null): Lang {
  return /^es(\b|-|_)/i.test((tag ?? '').trim()) ? 'es' : 'en';
}

/** Saved choice first (a manual pick wins), then the browser language. */
export function detectLang(nav?: NavLike, store?: StoreLike | null): Lang {
  try {
    const saved = store?.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {
    /* storage unavailable: fall through to the browser language */
  }
  return langFromTag(nav?.language ?? nav?.languages?.[0]);
}

let current: Lang = 'en';

export const getLang = (): Lang => current;

/** An integer: EN groups with commas (1,740); ES leaves four digits alone and groups longer ones with a no-break space (20 000). */
export function fmtInt(n: number): string {
  if (current !== 'es') return new Intl.NumberFormat('en-US').format(n);
  const digits = String(Math.abs(Math.trunc(n)));
  const grouped = digits.length < 5 ? digits : digits.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return (n < 0 ? '-' : '') + grouped;
}

/** Sets the active language, mirrors it to <html lang> and remembers it; storage failures never break the page. */
export function setLang(l: Lang, doc?: DocLike | null, store?: StoreLike | null, remember = true): void {
  current = l;
  if (doc) doc.documentElement.lang = l;
  if (!remember) return;
  try {
    store?.setItem(STORAGE_KEY, l);
  } catch {
    /* storage unavailable: the choice just is not remembered */
  }
}

/** Browser bootstrap: picks the language, syncs <html lang>, translates the static markup. */
export function initLang(): Lang {
  let store: StoreLike | null = null;
  try {
    store = window.localStorage;
  } catch {
    store = null;
  }
  const l = detectLang(navigator, store);
  setLang(l, document, store, false);
  applyStatic(document);
  return l;
}

/** The user's manual pick: stored, and the page reloads because every text is built once from the dictionary. */
export function chooseLang(l: Lang): void {
  if (l === current) return;
  let store: StoreLike | null = null;
  try {
    store = window.localStorage;
  } catch {
    store = null;
  }
  setLang(l, document, store);
  window.location.reload();
}

/** Decimal mark of the active language: ES writes 0,30; EN writes 0.30. Input is a number already written with a dot. */
export const dec = (s: string): string => (current === 'es' ? s.replace('.', ',') : s);
/** A statistic as the pipeline reports it: four decimals. */
export const fmt4 = (n: number): string => dec(n.toFixed(4));
/** A value with a fixed number of decimals, in the decimal mark of the active language. */
export const fixed = (n: number, d: number): string => dec(n.toFixed(d));
/** A p-value: four significant digits below 0.01 (0.002997), four decimals otherwise (0.3047), 1.0 stays 1.0. */
export const fmtP = (p: number): string => dec(p >= 1 ? p.toFixed(1) : p < 0.01 ? p.toPrecision(4) : p.toFixed(4));

export function t(key: Key, params?: Record<string, string | number>): string {
  const raw = DICT[current][key] ?? EN[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

/** Translates the markup that exists before any script runs (skip link, footer, meta description). */
export function applyStatic(doc: Document): void {
  doc.querySelectorAll<HTMLElement>('[data-i18n]').forEach((n) => {
    n.textContent = t(n.dataset.i18n as Key);
  });
  const meta = doc.querySelector('meta[name="description"]');
  meta?.setAttribute('content', t('meta.description'));
}

// Runs at import time in a browser so that every module that reads t() at load already sees the right language;
// in a test runner without a DOM nothing happens and the tests drive detectLang/setLang themselves.
if (typeof window !== 'undefined' && typeof document !== 'undefined') initLang();
