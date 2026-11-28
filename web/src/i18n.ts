// i18n.ts: ES/EN dictionary for the whole page, initial language from navigator.language, remembered choice, html lang sync.
// Identifiers (QU1001, KH0519, S1/S2, p_bh, BH, PREREGISTRO.md) are never translated; the ES text is neutral Peruvian Spanish.

export type Lang = 'es' | 'en';
export const LANGS: readonly Lang[] = ['es', 'en'];
export const STORAGE_KEY = 'chiqaq-lang';

const EN = {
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
  'chance.rngNote': 'Illustration: the order of the draws in this replay comes from a seeded random generator in the page, applied to the real bins. It is not the order in which the pipeline produced the shuffles.',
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
} as const;

export type Key = keyof typeof EN;

const ES: Record<Key, string> = {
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
  'chance.phNote': 'PLACEHOLDER · no es salida del pipeline',
  'chance.replay': 'Repetir',
  'chance.rngNote': 'Ilustración: el orden de los sorteos de esta repetición lo genera la página con un generador aleatorio con semilla, aplicado a los bins reales. No es el orden en que el pipeline produjo los barajados.',
  'chance.skip': 'Ir al resultado',
  'chance.lede':
    'Si se mezclan las cuerdas de un khipu, la estructura se rompe. Repitiéndolo muchas veces, la pila de cuentas gris azuladas muestra lo que produce el azar por sí solo. El nudo rojo marca dónde cae el khipu real.',
  'chance.noteControl': '{id} es el control, no un candidato: ningún khipu del corpus pasó el filtro',
  'chance.noteSeg': 'se muestra {seg}',
  'chance.noteOther': '{seg}: real {obs}, p {p}',
  'chance.noteRun': '{n} mezclas en la corrida del pipeline',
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
  'five.phSlots': '  {n} de 5 lugares se llenan con vistas cargadas; el resto espera el ranking del pipeline',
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
};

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
