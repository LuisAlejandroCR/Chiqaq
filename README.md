<!-- README.md: what Chiqaq is, its question, status, results with their sources, limits, how to run what exists,
     and the AI-use declaration. It does not hold the rule (PREREGISTRO.md), the visual design (DESIGN.md),
     the acceptance criteria (docs/specs/) or the hosting steps (docs/deploy.md). -->

# Chiqaq

*Chiqaq* (Quechua, "true"). A project for the Global Quipu Hackathon 2026 (<https://hackatonquipu.com>).

**Question.** Do archaeological khipus in the official corpus show the structure of the Huánuco 1549
record (two blocks, six local categories, values in units of 40), and is that more than chance?
Source of the model: the event's Huánuco model, as encoded in the public control `QU1001` and
described in [PREREGISTRO.md](PREREGISTRO.md) section 2.

**Declared level.** Main: level 1 (which khipus show patterns compatible with the model). Secondary:
level 3 (validation, controls and uncertainty). Source: the guiding questions in the event rules,
<https://hackatonquipu.com/bases>.

A match here means a **compatible structure**. It is not a translation and does not claim that the
khipu records what the Huánuco model records ([PREREGISTRO.md](PREREGISTRO.md), "What a match is").

## Status

| Part | State | Where |
|---|---|---|
| Visual and motion design | done, first version | [DESIGN.md](DESIGN.md) |
| Preregistration, written before the corpus was scored, with dated amendments and an erratum | committed | [PREREGISTRO.md](PREREGISTRO.md) |
| Data contract and fixtures | done | `contracts/`, `python contracts/validate.py` |
| Acceptance specs | done | `docs/specs/` |
| Analysis pipeline: download, load, rule, null, export | done, 246 tests pass | `pipeline/`, `tests/` |
| Sensitivity analysis and bounds (Amendments 2 and 3) | done, exploratory | `pipeline/sensitivity.py` (Amendment 2; outputs not committed), `docs/amendment-3/` |
| Web explorer, real run connected, ranking shown empty | deployed at <https://chiqaq.pages.dev> | `web/` |
| ESP32-S3 "light khipu" | draft in the repo | `firmware/`, `hardware/` |

## Result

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

## Corpus usage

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

## Limits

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

## Deployment

The web explorer is static and is deployed on **Cloudflare Pages** at <https://chiqaq.pages.dev>; steps in
[docs/deploy.md](docs/deploy.md). Security headers, including a strict Content-Security-Policy,
are served from `web/public/_headers`.

## How to run

Requires Python 3.12 and, for the web explorer, Node 22 ([docs/deploy.md](docs/deploy.md)).

```sh
pip install -r requirements.txt
python contracts/validate.py          # every valid fixture accepted, every invalid one rejected; ends with RESULT: PASS
pip install -r requirements-dev.txt
python -m pytest -q                   # 246 tests at the time of writing
python -m pipeline run                # downloads the corpus into data/ (hash-checked) and rewrites web/public/data/
sh scripts/check_public.sh            # fails if the tree or the commit log is unsafe to publish
cd web && npm ci && npm run build     # type-check and build the explorer into web/dist
```

`notebooks/validacion.ipynb` is the Level III validation notebook (original order against shuffled cords, same pipeline code, data downloaded and hash-checked, not included); it runs locally after `pip install -r requirements-dev.txt` and in Colab once the repository is public. `python scripts/check_notebook.py` executes it in a temporary venv and compares its figures with `corpus.json` (about 10-12 minutes on a laptop; longer on Colab).

`python -m pipeline sensitivity` runs the Amendment 2 sensitivity analysis. The scripts and outputs
of Amendment 3 are in `docs/amendment-3/`.

## AI use

This project uses AI assistants (Claude Code) for research, design drafts and code. The team reviews
and can explain and change each module live. Where AI assistance was used, by area: the analysis
pipeline and its tests (`pipeline/`, `tests/`), the web explorer (`web/`), the firmware draft
(`firmware/`), and drafts of the documents in `docs/` and of this README. The preregistered rule
(`PREREGISTRO.md`) is the team's, written before the corpus was scored.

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

Machine-readable citation: [`CITATION.cff`](CITATION.cff). Summary for agents: [`llms.txt`](https://chiqaq.pages.dev/llms.txt).

## License

[MIT](LICENSE)
