<!-- README.md: portada bilingüe de Chiqaq (español primero, inglés después): pregunta, nivel, resultado,
     límites, cómo correrlo, uso de IA, referencias y equipo. No contiene la regla (PREREGISTRO.md),
     el diseño (DESIGN.md), los criterios de aceptación (docs/specs/) ni el despliegue (docs/deploy.md). -->

<p align="center">
  <a href="https://chiqaq.pages.dev"><img src="docs/media/chiqaq-khipu.gif" alt="The positive control QU1001, the Huánuco model khipu, drawn by Chiqaq with its 26 cords swaying gently" width="720"></a>
</p>
<p align="center"><sub>Control positivo <code>QU1001</code> (modelo de Huánuco), dibujado por Chiqaq · Positive control <code>QU1001</code> (Huánuco model), drawn by Chiqaq.<br>
Forma basada en / Shape based on <a href="https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f">“Quipu” de / by Daganibulo</a> (Sketchfab), <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>.<br>
Cambios: cuerdas, colores y nudos regenerados con datos de Chiqaq · Changes: cords, colors and knots regenerated from Chiqaq data.</sub></p>

<h1 align="center">Chiqaq</h1>

<p align="center">
  <b><i>Chiqaq</i> (quechua, «verdadero») · (Quechua, "true")</b><br>
  ¿Está la firma de Huánuco de 1549 en los khipus, o es azar? Una regla preregistrada, probada en 605 registros.<br>
  Is the Huánuco 1549 signature in the khipus, or is it chance? A preregistered rule, tested on 605 records.
</p>

<p align="center">
  <a href="https://chiqaq.pages.dev"><img src="https://img.shields.io/badge/web-chiqaq.pages.dev-5b3a8c?logo=cloudflarepages&logoColor=white" alt="Web: chiqaq.pages.dev"></a>
  <a href="https://colab.research.google.com/github/LuisAlejandroCR/Chiqaq/blob/main/notebooks/validacion.ipynb"><img src="https://colab.research.google.com/assets/colab-badge.svg" alt="Open In Colab"></a>
  <a href="https://hackatonquipu.com"><img src="https://img.shields.io/badge/Global%20Quipu%20Hackathon-2026-8a5a2b" alt="Global Quipu Hackathon 2026"></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 7.0">
  <img src="https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white" alt="Vite 8.4">
  <img src="https://img.shields.io/badge/tests-325%20pytest%20%C2%B7%20293%20web-2ea44f" alt="Tests: 325 pytest, 293 web">
</p>
<p align="center">
  <img src="https://img.shields.io/badge/corpus-OKR%20v2.1.0%20%C2%B7%20605%20records-6b4e2e" alt="Corpus: OKR v2.1.0, 605 records">
  <img src="https://img.shields.io/badge/result-0%2F605%20compatible-555555" alt="Result: 0 of 605 compatible">
  <a href="PREREGISTRO.md"><img src="https://img.shields.io/badge/preregistered-4%20amendments%20%C2%B7%201%20erratum-7a4a9c" alt="Preregistered: 4 amendments, 1 erratum"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0f766e" alt="License: MIT"></a>
</p>

<p align="center"><b><a href="#español">Español</a> · <a href="#english">English</a></b></p>

---

## Español

**Pregunta.** ¿Los khipus arqueológicos del corpus oficial muestran la estructura del registro de
Huánuco de 1549 (dos bloques, seis categorías locales, valores en unidades de 40), y eso es más que
azar? Fuente del modelo: el modelo de Huánuco del evento, codificado en el control público `QU1001`
y descrito en [PREREGISTRO.md](PREREGISTRO.md), sección 2.

**Nivel declarado.** Principal: nivel III (validación, controles e incertidumbre). Base: nivel I (un
buscador visual sobre un khipu real). El nivel II (ranking) se muestra con sus límites: ningún
registro sobrevive a la corrección BH. Fuente: las preguntas guía de las bases,
<https://hackatonquipu.com/bases>.

Aquí, una coincidencia significa una **estructura compatible**. No es una traducción ni afirma que el
khipu registre lo mismo que el modelo de Huánuco ([PREREGISTRO.md](PREREGISTRO.md), "What a match is").

### Resultado

| Cantidad | Valor |
|---|---|
| Registros evaluados (corpus Medium) | 605 |
| Compatibles | **0** (con las dos segmentaciones, S1 y S2) |
| No compatibles | 455 |
| No evaluables | 150 (68 sin color, 38 con valor nulo en el tramo candidato, 26 con valor nulo en un bloque, 18 sin cuerdas de nivel 1) |
| Sobreviven a Benjamini-Hochberg (q = 0,05) | 0 |
| Prueba global, `p_global` | 1,0 |
| p más bajo por registro | 0,003 (`QU0504`, `KH0519`, S2); p ajustado por BH = 1,0 |
| Control positivo `QU1001` | compatible bajo S1 y S2; frente a sus propias permutaciones, p ≈ 0,3 |
| Control negativo (límite preregistrado: 1 %) | **falló**: S1 6,1 % (61/1000); S2 10,2 % (102/1000) |

La fuente de cada cifra está en la versión en inglés, en [Result](#result).

**Lectura.** Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus; los
controles muestran que la regla es demasiado permisiva para separar señal de azar. El resultado 0/605
es descriptivo y no una prueba calibrada (PREREGISTRO.md, Enmienda 1 y Fe de erratas 1). El texto
original del preregistro no se edita: los cambios son enmiendas con fecha. Los p por registro tampoco
marcarían el control positivo (p ≈ 0,3), y la promoción a primario de la Enmienda 1 se decidió después
de conocer el resultado de la compuerta.

### Límites

- El modelo es una reconstrucción moderna que reordenó cuerdas, y `QU1001` es el único control
  positivo: la sensibilidad no está demostrada de forma independiente.
- La asimetría se mantiene como está registrada: el modelo espera 2000 y 2000, y las cuerdas suman
  2000 y 1880.
- Los colores están invertidos entre las fuentes; la regla solo lee la alternancia.
- La tolerancia al ruido es una propuesta del equipo, no una regla de los organizadores.
- 0/605 no prueba ausencia: 150 registros no son evaluables.
- Existen otras transcripciones coloniales de lecturas de khipus (Pärssinen y Kiviharju 2004, 2010;
  estudiadas como corpus por Medrano 2021) que podrían servir de controles documentales; aquí no se
  usa ninguna.

### Explorar y reproducir

- **Web:** <https://chiqaq.pages.dev> (estática, en Cloudflare Pages).
- **Validación en Colab:** el notebook [`notebooks/validacion.ipynb`](notebooks/validacion.ipynb)
  vuelve a calcular las cifras de validación en Colab, sin instalar nada en local.
- **En local:** Python 3.12 y Node 22; los comandos están en [How to run](#how-to-run).

### Uso de IA

En este proyecto se usaron asistentes de IA. **Gemini** generó el primer borrador de la interfaz web,
que después se rehízo y se integró con **Claude Code**. Claude Code se usó también para investigar,
para borradores de diseño y de documentos, y para el código: el pipeline de análisis y sus pruebas
(`pipeline/`, `tests/`), la web (`web/`) y el borrador del firmware (`firmware/`). El equipo revisa
cada módulo y puede explicarlo y cambiarlo en vivo. La regla preregistrada (`PREREGISTRO.md`) es del
equipo y se escribió antes de evaluar el corpus.

Referencias: [References](#references) · Licencia: [MIT](LICENSE)

---

## English

**Question.** Do archaeological khipus in the official corpus show the structure of the Huánuco 1549
record (two blocks, six local categories, values in units of 40), and is that more than chance?
Source of the model: the event's Huánuco model, as encoded in the public control `QU1001` and
described in [PREREGISTRO.md](PREREGISTRO.md) section 2.

**Declared level.** Main: level III (validation, controls and uncertainty). Base: level I (a visual
search on a real khipu). Level II (ranking) is shown with its limits: no record survives the BH
correction. Source: the guiding questions in the event rules, <https://hackatonquipu.com/bases>.

A match here means a **compatible structure**. It is not a translation and does not claim that the
khipu records what the Huánuco model records ([PREREGISTRO.md](PREREGISTRO.md), "What a match is").

### Status

| Part | State | Where |
|---|---|---|
| Visual and motion design | done, first version | [DESIGN.md](DESIGN.md) |
| Preregistration, written before the corpus was scored, with dated amendments and an erratum | committed | [PREREGISTRO.md](PREREGISTRO.md) |
| Data contract and fixtures | done | `contracts/`, `python contracts/validate.py` |
| Acceptance specs | done | `docs/specs/` |
| Analysis pipeline: download, load, rule, null, export | done, 325 tests pass | `pipeline/`, `tests/` |
| Sensitivity analysis and bounds (Amendments 2 and 3) | done, exploratory | `pipeline/sensitivity.py` (Amendment 2; outputs not committed), `docs/amendment-3/` |
| Amendment 4: exploratory variant R7 (a cord without knots reads 0) | done, exploratory | `pipeline/exploratory/r7.py`, `docs/amendment-4/` |
| Validation notebook | runs in Colab | [`notebooks/validacion.ipynb`](notebooks/validacion.ipynb) |
| Web explorer, real run connected, ranking shown empty | deployed at <https://chiqaq.pages.dev>, 293 web tests | `web/` |
| ESP32-S3 "light khipu" | draft in the repo | `firmware/`, `hardware/` |

### Result

The result is reported as obtained, not interpreted beyond what the controls allow. Every figure
below comes from the JSON files in `web/public/data/`, from `docs/amendment-3/`, or from
[PREREGISTRO.md](PREREGISTRO.md). `corpus.json` is condensed from the `summary.json` written by
`python -m pipeline run` (corpus pinned to `open-quipu/quipus@3b88bc3`).

| Quantity | Value | Source |
|---|---|---|
| Records scored (Medium corpus) | 605 | `corpus.json`, `records` |
| Compatible | **0** (under both segmentations, S1 and S2) | `corpus.json`, `segmentations` |
| Not compatible | 455 | same |
| Not evaluable | 150 (68 color missing, 38 null value in the candidate stretch, 26 null value in a block, 18 no level-1 cords) | same |
| Records that survive Benjamini-Hochberg correction (q = 0.05) | 0 | `corpus.json`, `segmentations.*.survivors_bh` |
| Global test, `p_global` | 1.0 (trivially 1 when the observed count is 0) | `corpus.json`, `segmentations.*.p_global`; definition in PREREGISTRO.md section 6 |
| Lowest per-record p | 0.003 (`QU0504`, `KH0519`, S2), BH-adjusted p = 1.0 | `corpus.json`, `lowest_p` |
| Positive control `QU1001` | compatible and strong under S1 and S2, as required | `corpus.json`, `control`; PREREGISTRO.md section 7 |
| `QU1001` against its own permutations | p ≈ 0.3 (S1 0.305, S2 0.326) | `web/public/data/QU1001.S1.json`, `QU1001.S2.json`; PREREGISTRO.md Amendment 3, part C item 10 |
| Negative control (limit preregistered: at most 1 %) | **failed**: S1 6.1 % (61/1,000, 95 % interval 4.7-7.8 %); S2 10.2 % (102/1,000, 8.4-12.2 %) under the null of section 6, and 10.8 % (108/1,000) with the procedure of Amendment 1 | PREREGISTRO.md, Erratum 1 |
| Upper bound on the pass rate given 0/605 (one-sided 95 %) | 0.317 % (Jeffreys), 0.494 % (Clopper-Pearson); exploratory | PREREGISTRO.md, Amendment 3 part A; `docs/amendment-3/cotas_y_curva_k_out.json` |

**Reading.** With this rule, as preregistered, there is no evidence of the signature in the corpus;
the controls show the rule is too permissive to separate signal from chance. The binary gate
accepts a share of shuffled copies of the positive control that is far above the 1 % limit, so 0/605
is descriptive and is not a calibrated test (PREREGISTRO.md, Amendment 1 and Erratum 1). The promoted per-record
p-values would not flag the positive control either (`QU1001` p ≈ 0.3 against its own
permutations), so the null result has no demonstrated sensitivity. Because of
this, the preregistered per-record p-values, BH correction and global test (section 6) were promoted
to primary in Amendment 1; that choice was made after the gate result was known and is declared as
such there. The original text of the preregistration is not edited; changes are dated amendments.

### Corpus usage

- **Source.** The Medium database of the Open Khipu Repository export, `open-quipu/quipus` at commit
  `3b88bc3ed15bf18b404a89337156ab82695c0031`, with each file checked against its published SHA-256
  (`pipeline/__init__.py`, `pipeline/download.py`). Repository of the OKR project:
  <https://github.com/khipulab/open-khipu-repository>.
- **Unit.** One record per `(quipu_id, record_index)`; only level-1 cords, in recorded order.
  A missing value is null, never zero (PREREGISTRO.md section 1).
- **Filter.** None by sampling: all 605 records are scored. A record that cannot be read is
  `not_evaluable` with a stated reason, and is shown as such (PREREGISTRO.md section 8).
- **Selection audit.** Against the OKR list of 702 KH numbers the corpus is over-represented in
  Berlin (25.6 % against 21.9 %) and under-represented in Inkawasi (4.9 % against 7.4 %)
  (PREREGISTRO.md, Amendment 3 part B; `docs/amendment-3/auditoria_seleccion_out.json`).
- **Not redistributed.** The corpus is not stored in this repo; `data/`, `*.sqlite`, `*.csv` and
  `*.zip` are git-ignored (`.gitignore`), and `scripts/check_public.sh` fails if any is tracked.
  The event rules forbid redistributing the dataset outside the event (<https://hackatonquipu.com/bases>, intellectual property and data).

### Limits

- **The model is a modern reconstruction** that reordered cords. `QU1001` is the only positive
  control, so sensitivity is not independently demonstrated (PREREGISTRO.md section 7 and
  Amendment 3 part C item 10). Other colonial transcriptions of khipu readings exist (Pärssinen and
  Kiviharju 2004, 2010; studied as a corpus by Medrano 2021) and could supply further documentary
  controls; none is used here.
- **Asymmetry kept as recorded.** The model hypothesis expects 2,000 and 2,000; the cords add to
  2,000 and 1,880 (second local block 580, not 700). The rule is evaluated on the real sums
  (PREREGISTRO.md, Open issues 5).
- **Colors are inverted between sources.** In the model slides cords 7-10 are white and 11-12
  brown; the dataset has the opposite. The rule reads only the alternation, so the outcome does not
  depend on it (PREREGISTRO.md, Open issues 1).
- **Spacing between groups is reported, not gated**, because the spacings of the model are
  illustrative (PREREGISTRO.md, Open issues 9).
- **The noise tolerance is a team proposal**, not the organizers' rule (PREREGISTRO.md section 5,
  Open issues 4).
- **0/605 does not prove absence.** 150 records are not evaluable; 555 of the 605 cannot pass the
  round-values gate in any order (PREREGISTRO.md, Amendment 1 "What 0/605 does not imply" and
  Amendment 3 part E).
- **Low power for a holdout.** If the signature is present in 5 % of khipus or fewer, a holdout
  without passes does not exclude it (PREREGISTRO.md, Amendment 3 part C item 9).

### Deployment

The web explorer is static and is deployed on **Cloudflare Pages** at <https://chiqaq.pages.dev>; steps in
[docs/deploy.md](docs/deploy.md). Security headers, including a strict Content-Security-Policy,
are served from `web/public/_headers`.

### How to run

Requires Python 3.12 and, for the web explorer, Node 22 ([docs/deploy.md](docs/deploy.md)).

```sh
pip install -r requirements.txt
python contracts/validate.py          # every valid fixture accepted, every invalid one rejected; ends with RESULT: PASS
pip install -r requirements-dev.txt
python -m pytest -q                   # 325 tests at the time of writing
python -m pipeline run                # downloads the corpus into data/ (hash-checked) and rewrites web/public/data/
sh scripts/check_public.sh            # fails if the tree or the commit log is unsafe to publish
cd web && npm ci && npm run build     # type-check and build the explorer into web/dist
```

`notebooks/validacion.ipynb` is the Level III validation notebook (original order against shuffled cords, same pipeline code, data downloaded and hash-checked, not included); it runs locally after `pip install -r requirements-dev.txt` and in Colab. `python scripts/check_notebook.py` executes it in a temporary venv and compares its figures with `corpus.json` (about 10-12 minutes on a laptop; longer on Colab).

`python -m pipeline sensitivity` runs the Amendment 2 sensitivity analysis. The scripts and outputs
of Amendment 3 are in `docs/amendment-3/`.

### AI use

This project uses AI assistants. **Gemini** produced the first draft of the web interface, which was
then reworked and integrated with **Claude Code**. Claude Code was also used for research, design and
document drafts, and code: the analysis pipeline and its tests (`pipeline/`, `tests/`), the web
explorer (`web/`) and the firmware draft (`firmware/`). The team reviews each module and can explain
and change it live. The preregistered rule (`PREREGISTRO.md`) is the team's, written before the
corpus was scored.

## References

- OKR Team (2025). *The Open Khipu Repository*, v2.1.0. Zenodo. <https://doi.org/10.5281/zenodo.18025748>.
  Origin of the cord records.
- Open Quipu. *Open Quipu research databases*, built from OKR 2.1.0. MIT. <https://github.com/open-quipu/quipus>,
  commit `3b88bc3ed15bf18b404a89337156ab82695c0031`. The two files the pipeline downloads.
- Ascher, M. and Ascher, R. (1978). *Code of the Quipu Databook*. University of Michigan Press.
  Source of the Ascher colour codes (`okr_ascher_color_dc.csv`).
- Locke, L. L. (1912). The Ancient Quipu, a Peruvian Knot Record. *American Anthropologist* 14(2): 325-332.
  <https://doi.org/10.1525/aa.1912.14.2.02a00070>. Decimal reading of knots used by the explorer.
- Benjamini, Y. and Hochberg, Y. (1995). Controlling the False Discovery Rate: A Practical and Powerful
  Approach to Multiple Testing. *Journal of the Royal Statistical Society: Series B* 57(1): 289-300.
  <https://doi.org/10.1111/j.2517-6161.1995.tb02031.x>. Multiple-testing correction.
- Method references for the amendments, deviations and sensitivity analysis are listed in
  `PREREGISTRO.md` (section "Amendments", paragraph "References").

Sources of the Huánuco model and of the historical context shown in the web explorer:

- Rojas, A. (2026, November 28). *Modelo Huánuco* [Video]. YouTube. <https://youtu.be/lzOsmjBCZ-4>.
  Oral source of the model; at 01:27 it names Pärssinen's published version of the 1549 text as the one used.
- Mori, J. and Malpartida, H. (1967 [1549]). La visitación de los pueblos de los indios chupachos. In J. V. Murra
  (ed.), *Visita de la provincia de León de Huánuco en 1562* (pp. 289-310). Universidad Nacional Hermilio Valdizán.
  The 1549 inspection behind the model; no DOI, data taken from Ordóñez (2019).
- Pärssinen, M. and Kiviharju, J. (2004). *Textos andinos: Corpus de textos khipu incaicos y coloniales*, Tomo I.
  Acta Ibero-americana Fennica, Series Hispano-americana 6. Instituto Iberoamericano de Finlandia; Universidad
  Complutense de Madrid. ISBN 952-5481-02-6.
  <https://researchportal.helsinki.fi/en/publications/textos-andinos-corpus-de-textos-khipu-icaicos-y-coloniales-tomo-i/>.
  The talk (Rojas 2026, 01:27) names Pärssinen's published version of the 1549 text as the one the model uses;
  document number and pages not yet checked in the volume.
- Pärssinen, M. and Kiviharju, J. (2010). *Textos andinos*, Tomo II. Same publishers. ISBN 978-952-5481-13-6.
  Document 36 (Canta, 1549), pp. 293-300: a parallel case, not the source of the model.
- Medrano, M. (2021). Khipu Transcription Typologies: A Corpus-Based Study of the *Textos Andinos*. *Ethnohistory*
  68(2): 311-341. <https://doi.org/10.1215/00141801-8801912>.
- Ordóñez, C. J. (2019). Mit'a para el inca: conexiones entre la construcción del palacio de Huánuco Pampa y la
  contribución de los grupos étnicos locales. *Estudios Atacameños* 62: 5-41.
  <https://doi.org/10.22199/issn.0718-1043-2019-0001>.
- Julien, C. J. (1988). How Inca Decimal Administration Worked. *Ethnohistory* 35(3): 257-279.
  <https://doi.org/10.2307/481802>.
- Urton, G. (2014). From Middle Horizon cord-keeping to the rise of Inka khipus in the central Andes. *Antiquity*
  88(339): 205-221. <https://doi.org/10.1017/S0003598X00050316>.
- Urton, G. and Brezine, C. J. (2005). Khipu Accounting in Ancient Peru. *Science* 309(5737): 1065-1067.
  <https://doi.org/10.1126/science.1113426>.
- Brokaw, G. (2013). La recepción del quipu en el siglo XVI. In M. Curatola and J. C. de la Puente Luna (eds.),
  *El quipu colonial: estudios y materiales* (pp. 119-144). PUCP. <https://doi.org/10.18800/9786124146275.004>.
- Ascher, M. and Ascher, R. (1981). *Code of the Quipu: A Study in Media, Mathematics, and Culture*. University of
  Michigan Press. LCCN 80025409, <https://lccn.loc.gov/80025409>.
- Hackatón Quipu 2026. Event rules and the Huánuco model challenge. <https://hackatonquipu.com/bases>.
- Pärssinen, M. (2003). IX. Organización decimal: la teoría y la práctica. In *Tawantinsuyu: el estado inca y su
  organización política* (pp. 325-353). Institut français d'études andines. <https://doi.org/10.4000/books.ifea.861>.
  Decimal hierarchy of 10 to 10,000 households, cited in the web glossary.
- Medrano, M. (2021). *Quipus: Mil años de historia anudada en los Andes y su futuro digital*. Editorial Planeta Perú.
  ISBN 9786123196714. Khipu history and its digital future, cited in the web bibliography through the review below.
- Matienzo León, E. M. (2024). Review of Medrano, *Quipus. Mil años de historia anudada en los Andes y su futuro
  digital*. *Histórica* 48(1): 287-291. <https://doi.org/10.18800/historica.202401.010>.

Machine-readable citation: [`CITATION.cff`](CITATION.cff). Summary for agents: [`llms.txt`](https://chiqaq.pages.dev/llms.txt).

## Team · Equipo

<table>
  <tr>
    <td align="center" width="200"><a href="https://github.com/LuisAlejandroCR"><img src="https://github.com/LuisAlejandroCR.png?size=120" width="80" alt="LuisAlejandroCR"><br><b>Luis Cardenas</b></a><br><sub>@LuisAlejandroCR</sub></td>
    <td>Análisis y regla preregistrada, pipeline, web, notebook y firmware.<br><i>Analysis and preregistered rule, pipeline, web explorer, notebook and firmware.</i></td>
  </tr>
  <tr>
    <td align="center" width="200"><a href="https://github.com/vale34villa1"><img src="https://github.com/vale34villa1.png?size=120" width="80" alt="vale34villa1"><br><b>Valeria Villacorta</b></a><br><sub>@vale34villa1</sub></td>
    <td>Pitch, presentación, pruebas de la web y revisión general.<br><i>Pitch, slide deck, web testing and overall review.</i></td>
  </tr>
</table>

## License

[MIT](LICENSE)
