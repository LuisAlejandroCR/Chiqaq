<!-- PREREGISTRO.md: la regla de compatibilidad con la firma de Huánuco 1549, el nulo y los controles,
     escritos antes de correr nada sobre el corpus. Contiene definiciones y umbrales, nunca resultados.
     Se distingue de DESIGN.md (el diseño visual y el contrato de datos, §7) y de
     contracts/khipu_view.schema.json (la forma del JSON que sale de aplicar esta regla). -->

# Chiqaq: preregistration

**Committed at (America/Lima, UTC-5): 2026-11-27 23:26.** The commit timestamp in `git log` is the
authority; this line only repeats it.

**State of knowledge when this was written.** The event corpus has not been downloaded, opened or
inspected. The only data used is the public model of the Huánuco 1549 record (khipu `QU1001`, 26
level-1 cords, plus the published model diagram). Every threshold below is fixed before any corpus
record has been scored. Any later change goes in an **Amendments** section at the bottom,
dated, with the reason. Text above it is never edited.

**Question.** Does the structure of the Huánuco 1549 record appear in the official corpus more often
than chance allows?

**What a match is.** A *compatible structure*. It is not a translation and does not claim that the
khipu records the same thing as the Huánuco model.

Status of each decision below: **FIXED** (taken from the model or from a published answer) or
**PROPOSED** (set by the team where the organizers gave no answer; see section 10).

---

## 1. Unit of analysis

- One **record** is one `(quipu_id, record_index)` pair of the Medium corpus (one KH record). Records
  of the same QU are never concatenated.
- Only **level-1 cords** (`okr_level = 1`), sorted by `recorded_order`, ties broken by `cord_id`.
  Subsidiary cords are outside the corpus (the model's 3.1 and 4.1 have no counterpart).
- A cord is a unit: its color and its value move together.
- **Value rule.** `value` is `total_value` when `value_status = available`; otherwise it is **null**.
  Null is never 0, never imputed, never dropped silently. A cord with no knots has a null value.
- **Color rule.** `color` is `color_pattern` as recorded (`YB:W` is one pattern, never split or
  sorted). A cord with `color_status != complete` has a null color.

## 2. The signature (FIXED unless marked)

Taken from the public model: 26 level-1 cords; state total 2,000 and local total 1,880 (the model
hypothesis expects 2,000 for both); six local categories; values that are multiples of 40 (1 % of
4,000) or simple multiples of each other.

The six local categories of the model, cords 7 to 21:

| # | Category | Cords | Sum |
|---|---|---|---|
| 1 | Extractors | 7-10 | 360 |
| 2 | Weavers and dyers | 11-12 | 440 |
| 3 | Herders | 13 | 240 |
| 4 | Producers | 14-17 | 180 |
| 5 | Hunters | 18 | 40 |
| 6 | Craftsmen | 19-21 | 120 |

Residual cords outside the sums in the model: 22-24 (68, 40, 40; the model text calls them "other
local"). A record is **compatible** when all four conditions G1 to G4 hold under a segmentation (section 3).

- **G1 Six alternating groups.** The record has six consecutive **S2 groups** (the *stretch*) whose
  recoded colors alternate between exactly two codes: A B A B A B. The stretch is the source of the
  six categories. Only the alternation is required, never a specific color (section 9).
- **G2 Round values.** At least **70 %** of the values inside the stretch are multiples of 40.
  *(FIXED; the control passes under both readings of the salt value: 12 of 15 with
  40, 11 of 15 with 60. See Open issues 3.)*
- **G3 Two blocks.** After removing a **residual** set of segments (section 5), the remaining
  segments split into two non-empty blocks whose sums differ by at most **10 %** of the larger one,
  with the entire stretch inside one block. *(PROPOSED; the control is at 6 %: 2,000 against 1,880.)*
- **G4 Complete.** Every value and color the gate reads is non-null (section 8). Otherwise the record
  is `not_evaluable`, not `not_compatible`.

The segments in G3 are the groups of the segmentation in use. The block search is a free choice
(any split of the remaining segments); it is a degree of freedom and the null absorbs it, because the
same search runs on every permuted record.

## 3. Two segmentations, evaluated separately

| | Segmentation | How a group is formed | Columns |
|---|---|---|---|
| **S1** | Spatial | Consecutive cords sharing `okr_group_id`; the cut is the recorded empty space | `okr_group_id`, `group_spacing_cm` |
| **S2** | Chromatic | Maximal run of consecutive cords with identical `color_pattern`; a color change opens a new group | `color_pattern`, recoded per record as A, B, C |

- **S2 is the one that defines the stretch (G1).** S1 does not define a stretch: it supplies its own
  segments for G3 and the agreement check below.
- The gate runs twice: `compatible_S2` uses S2 segments in G3, `compatible_S1` uses S1 segments in
  G3. Both use the same S2 stretch for G1 and G2. A record with null `okr_group_id` has no S1 result
  (`not_evaluable` for S1, see section 8).
- **Agreement (the strongest evidence, FIXED by the answer on groups).** A record is **strong** when
  `compatible_S1`, `compatible_S2`, and every S1 cut strictly inside the stretch is also an S2 cut
  (spatial gaps fall on color changes).
- For the control, S1 comes from the model's seven groups (1-2, 3-6, 7-12, 13-21, 22-24, 25, 26),
  because the public model has no recorded `okr_group_id`. Its spacings are illustrative, so spacing
  distances (`group_spacing_cm`) are **reported but never gated**.
- The report states, per segmentation, how many records are `compatible`, `not_compatible` and
  `not_evaluable`, and how many are strong. The null is applied to each segmentation separately.

## 4. Proportions (score components, not gate)

Taken from the model and used only to rank candidates, never to include or exclude one:

- **2:1 pairs.** Number of pairs of cords in the same S2 group whose values are in ratio exactly 2:1
  (model: 120:60, twice).
- **10:1 pairs.** Number of value pairs in the stretch in ratio exactly 10:1 (model: 400:40).
- **Units of 40.** Fraction of stretch values that are multiples of 40 (model: 12 of 15 = 0.80).

## 5. Tolerance to noise (PROPOSED, the organizers did not answer)

The model author separates the clean structure (cords 1-21, 25, 26) from residuals (3.1, 4.1,
22-24). The rule follows that split and cap it so nothing is fitted by hand:

- **Residual set.** Up to **2 segments** whose total is at most **10 %** of the record total, chosen
  jointly with the block split to minimize the block difference. None may overlap the stretch.
  The control uses 148 of 4,028 (3.7 %).
- **Inside the stretch: zero tolerance.** The stretch is exactly six consecutive S2 groups; no extra
  or missing group is allowed. The 70 % rule in G2 is the only slack on values.
- **Missing data is not noise.** It makes the record not evaluable (section 8); it is never filled.
- The tolerance is fixed once, here. It is not tuned per candidate or after seeing results.

## 6. The null

For every **record**, 1,000 permutations of its cords **within the record** (whole cords: color and
value together, group boundaries and spacings fixed at their positions), seed `1549`, one
independent stream per record and per replicate. The same code, the same gate and the same score run
on each permutation. S2 groups are recomputed after the shuffle.

- **Score.** `score` has four components, each in [0,1] or null, equal weights, no hidden weights:
  `sum` = 1 minus the smallest relative block difference found by G3; `structure` = Jaccard overlap
  of the S1 and S2 cut sets over the stretch (null when S1 is unavailable); `color` = the longest
  alternating run of S2 groups, capped at 6, divided by 6; `round` = the fraction of multiples of 40
  in the stretch. The statistic `observed` is the mean of the non-null components.
- **Record p-value.** `p = (1 + #{permuted statistic >= observed}) / (n + 1)`, with `n = 1000`.
- **Multiple comparisons.** Benjamini-Hochberg across all **evaluable** records, one family per
  segmentation, `q = 0.05`. The BH-adjusted value is `p_bh`.
- **Global test.** In each of 1,000 replicates every record of the corpus is permuted at once and the
  number of compatible records is counted. `p_global = (1 + #{replicates with count >= observed count}) / 1001`.
  This answers "how many would come out by chance".
- **Harder null (secondary).** Values are shuffled among cords while the color sequence and the group
  boundaries stay fixed, so the color alternation is held and only the values carry the test. A finding is
  called **strong** only if it survives both nulls.
- If nothing survives BH correction, **that is the result** and it is reported as such.

## 7. Controls

- **Positive, `QU1001`.** The model itself must be `compatible` under S1 and S2 and strong. If it is
  not, the rule is wrong and the analysis stops and is simplified before looking at the corpus, using the cut-offs of
  the work plan (rule not recovering the control by Saturday 12:00 means the signature is reduced to
  two blocks and their sum). Limits of this control: the model is a modern reconstruction that
  **reordered cords** and its group spacings are illustrative, so it does not validate the spacing
  feature, only the order, color and value features.
- **Negative, synthetic.** 1,000 random permutations of the cords of `QU1001` must come out
  `compatible` in at most **1 %** of cases under each segmentation. If more, the gate is too
  permissive and is tightened before touching the corpus.
- **Negative, empirical.** The permuted corpus of section 6 is the empirical negative control: its
  compatible count is the chance baseline.

## 8. When a record is "not evaluable"

Decided in this order. The contract field `reason` carries the code.

1. G1 is decided on colors first. If any cord has a null color that could change the S2 groups,
   S2 is `not_evaluable` (`color_missing`).
2. If G1 fails on the colors, the record is `not_compatible` even if values are missing elsewhere.
3. If G1 passes and any value in the stretch or in a non-residual segment is null, the record is
   `not_evaluable` (`null_value_in_candidate_stretch` or `null_value_in_block`).
4. For S1, any cord with a null `okr_group_id` makes S1 `not_evaluable` (`no_group_ids`).
5. A record with no level-1 cords is `not_evaluable` (`no_level1_cords`).

Fewer than six cords is `not_compatible` (it cannot hold the stretch), not `not_evaluable`. Not
evaluable records are shown with their reason; they are never counted as compatible, never as
incompatible, and never removed.

## 9. Colors

Color is read as a **pattern**: after recoding per record (A, B, C), only the alternation matters,
never the specific color. This is the author's own advice (color as pattern, not meaning), and it
makes the rule independent of the white/brown inversion between the model's slides and the
dataset (Open issues).

## 10. Proposed and fixed thresholds

| Decision | Proposed value | Why it matters |
|---|---|---|
| Residual cap | 2 segments, at most 10 % of the record total | Noise tolerance, section 5 |
| Block difference | at most 10 % of the larger block | Control is at 6 % |
| Round values | at least 70 % multiples of 40 in the stretch (**fixed**) | Control is at 80 % (73 % if salt = 60): see Open issues |
| Null | 1,000 permutations, seed 1549, BH q = 0.05 | Reproducibility |
| Negative control | at most 1 % compatible after permuting `QU1001` | Permissiveness check |

## Open issues

1. **Colors inverted between the slides and the dataset.** In the model slides cords 7-10 are white
   and 11-12 brown; in the dataset and the public QU1001 it is the other way around. The rule reads
   only the alternation (section 9), so the outcome does not depend on which is right. The fixtures
   follow the dataset. Not answered by the organizers.
2. **Tambo carriers 80 or 40.** The slide table says 80; the diagram and the dataset use 40 (cords
   23-24). They sit in the residual group 22-24, so G3 is unaffected at the 10 % cap (148 or 188 of
   about 4,070).
3. **Round values on the edge.** The control has exactly 12 of 15 values that are multiples of 40.
   The 1549 text gives salt as "60, sometimes 40 and 50" and the model chose 40; with 60 the control
   would drop to 11 of 15 (73 %). **Resolved before looking at the corpus:** the threshold is 70 %, so
   the control passes under both readings. A looser gate admits more candidates; the null runs the
   same gate on every permutation, so the p-values stay honest.
4. **Tolerance to noise: unanswered.** Section 5 is a team proposal, not the organizers' rule.
5. **Expected 700, real 580.** The model hypothesis expects a second local block of 700; the cords
   add to 580 (240 + 180 + 40 + 120). G3 is evaluated on the **real** sums (1,880 against 2,000).
6. **The block split is a free search.** State cords 1-6 and 25 and local cords 7-21 and 26 are not
   contiguous, so G3 searches any split of the segments. This flexibility is why the null reruns
   the same search on every permutation. A stricter rule may be preregistered as an amendment, but
   not after results.
7. **One record, one status in the contract.** DESIGN.md section 7 has a single `status`, but the
   gate has two segmentations. The seam adds an optional `segmentation` field (`S1` or `S2`, absent
   means `S2`); a view is produced once per segmentation. Needs the DESIGN.md contract updated.
8. **Multi-color cords.** The contract allows `rgb` to be one triple or one triple per color
   component (`W:KB`), to draw them as alternating segments. The RGB values in the QU1001 fixture are
   approximate stand-ins (white from the design system) until the pipeline reads them from the
   official color table.
9. **Spacing is not gated.** The model's group spacings are illustrative, and the author named the
   distance between groups as fundamental. It is reported, not gated, until a real example exists.

## Amendments

**Amendment 1: reading of the preregistered result and promotion of the secondary analysis. Dated 2026-11-28 00:35 (America/Lima, UTC-5).**

**State of knowledge when this was written.** The preregistered pipeline has been run on the full
corpus. Its result and the result of the negative control of section 7 are known. No analysis of
Amendment 2 has been run. The commit timestamp in `git log` is the authority; this line only
repeats it.

**Results of the preregistered approach, reported as obtained.**

- Corpus: 605 records, 0 compatible, 455 `not_compatible`, 150 `not_evaluable`, under S1 and under
  S2 (identical counts). Strong findings: 0.
- Positive control `QU1001`: `compatible` and strong under S1 and S2, as section 7 requires.
- **Negative control of section 7: FAILED.** Of 1,000 permutations of the cords of `QU1001`
  (seed 1549), 10.7 % (S1) and 10.8 % (S2) came out `compatible`, against the preregistered
  limit of at most 1 %. Section 7 asked for the gate to be tightened before touching the corpus.
  That order could not be followed: the control was evaluated in the same run as the corpus, so the
  corpus had already been scored when the failure became known.

**Cause of the failure.** `QU1001` has almost only two colors, so about 13 % of random orders contain
the pattern A B A B A B and pass G1. G2 reads the multiset of values in the stretch, which a
permutation of cords does not change, so it passes whenever G1 does. G3 searches any split of the
segments (Open issues 6) and almost always finds two blocks within 10 %. Permuting cords therefore
does not destroy what G2 and G3 measure, so shuffling cords is not a valid null for those two gates
(a negative control must be irrelevant to the mechanism under test; Lipsitch et al. 2010). In
addition, conditioned on the color composition of the record, the gate is not specific: about one
in nine reorderings of the positive control passes.

**Deviation table** (format of Willroth & Atherton 2024, doi:10.1177/25152459231213802).

| Field | Entry |
|---|---|
| Type | Change to the criteria for passing a check (negative control, section 7) and change of which analysis is primary |
| Reason | The preregistered negative control is not specific for G2 and G3, so the binary gate G1-G4 cannot distinguish the structure of `QU1001` from its own random reorderings |
| Timing | After results of the preregistered approach were known |
| Original wording | "1,000 random permutations of the cords of `QU1001` must come out `compatible` in at most **1 %** of cases under each segmentation. If more, the gate is too permissive and is tightened before touching the corpus." (section 7) |
| Description | (a) The preregistered result is kept as is: 0/605 and the failed control, with the figures above. (b) The binary gate G1-G4 is declared non-specific; its counts are reported as descriptive and are not evidence for or against a match. (c) The primary evidence becomes the continuous score, the per-record p-value, Benjamini-Hochberg correction, the global test and the harder null, all of section 6, which were preregistered as secondary. They are labeled "preregistered secondary analysis promoted to primary (Amendment 1)". No threshold, statistic or null of section 6 is changed. |
| Reader impact | 0/605 must not be read as a calibrated test: the gate that produced it accepts about one in nine reorderings of the positive control. The headline claim rests on analyses whose definitions were fixed before the corpus was opened, but whose promotion to primary was decided after the gate result was known, so the choice of primary analysis is data-dependent. The preregistered counts remain in the report for comparison |

**Consequence for the null of section 6.** Under N0 (shuffle of cords within the record), the
`round` component of the score is invariant to the permutation and `sum` almost is, so the
per-record p-values under N0 rest mainly on `color` and `structure`. This is why Amendment 2 also
reports N2 and N3. No definition of section 6 is changed.

**Rejected alternative (A): tightening G3 to contiguous blocks.** Not adopted, for three reasons.
First, it breaks the positive control: in `QU1001` the state cords (1-6 and 25) and the local cords
(7-21 and 26) are interleaved, so a contiguous-block G3 rejects the model itself (Open issues 6
records the non-contiguity). Second, it cannot change the 0/605 result, since the gate only becomes
stricter; it would repair the control at no cost to the headline and add no evidence. Third, it is
a post hoc choice among many possible tightenings (block shape, tolerance, residual rule), each a
researcher degree of freedom of the kind that preregistration exists to remove (Steegen et al.
2016). It is kept only as row R1 of the table of specifications of Amendment 2, reported and not
chosen.

**What 0/605 does not imply.** It does not prove that the structure is absent from the corpus: 150
records are `not_evaluable` and their status is unknown, and an absence of matches under one rule is
not an absence of structure (the tolerance of section 5 was a proposal, not the organizers' rule).
It also does not show that the gate would find a true match: sensitivity rests on a single positive
control, a modern reconstruction whose cords were reordered, so there is no independent example of
a record that must pass. Amendment 2 measures how fast the control stops passing when it is
degraded, which bounds sensitivity but does not replace a second positive control.

**Amendment 2: post hoc sensitivity analysis, frozen before execution. Dated 2026-11-28 00:35 (America/Lima, UTC-5).**

**Status.** Written and committed before any of the analyses below has been run. It is a
sensitivity analysis: it describes how the preregistered rule behaves under alternative nulls and
alternative specifications. It never replaces the primary analysis of Amendment 1 and does not
change the preregistered result. The design follows the use of a family of null models with an
empirical false positive rate (Gotelli 2000), the reporting of all reasonable specifications
(Steegen et al. 2016; Simonsohn et al. 2020), nulls built from the hypothesis under test (Winkler
et al. 2014) and the declaration of the question each sensitivity analysis answers (ICH E9(R1)).
Deviation guidance: Lakens 2024, doi:10.1525/collabra.117094.

| Field | Entry |
|---|---|
| Type | Addition of an analysis (sensitivity) |
| Reason | The single preregistered null (section 6) and the single negative control (section 7) do not show which gate is non-specific, or how sensitive the gate is |
| Timing | After results of the preregistered approach were known; before any result of this amendment |
| Original wording | None: these analyses do not exist in section 6 or 7 |
| Description | The family of nulls, the table of specifications and the sensitivity curve below |
| Reader impact | Adds tables; changes no preregistered number |

**Common settings.** 1,000 replicates per null, seed 1549, one independent stream per record, per
null and per replicate; S1 and S2 reported separately; every rate carries a 95 % Clopper-Pearson
interval. `QU1001` and the corpus are analyzed with the same code as the preregistered run.

**A. Family of nulls.** Each null states what it keeps and what it breaks.

| Null | Operation | Keeps | Breaks |
|---|---|---|---|
| N0 | Shuffle of whole cords within the record (the null of section 6) | Multiset of colors and of values; group boundaries and spacings | Order of colors and values along the record |
| N1 | N0 stratified by color composition: records are grouped by number of distinct colors and by color balance (share of the most frequent color); N0 within each stratum, rate reported per stratum | As N0, plus the color composition class | Order, within a class |
| N2 | The harder null of section 6: values shuffled among cords; colors and group boundaries fixed | Color sequence, so G1 passes as often as in the original; boundaries | Which value sits in which cord and group |
| N3 | Between records: the values of the record are replaced by those of another evaluable record of the corpus with the same number of level-1 cords (the nearest number if none), colors and boundaries fixed | Colors; boundaries; a real value distribution of the corpus | The link between the record's colors and its values |

For each null, the empirical false positive rate is reported, with 95 % interval, for the
**complete gate** and for each gate **conditioned on the previous ones**: G1; G2 given G1; G3 given
G1 and G2. This shows which gate carries the false positives. Each rate is reported for `QU1001` and
for the corpus (mean over evaluable records, and its distribution).

**B. Score threshold calibrated from the null.** For `QU1001`, the 99th percentile of the score
distribution under N0 and under N2 (target false positive rate of 1 %) is reported next to the
observed score of `QU1001`. The calibrated threshold is a reading aid; it does not replace the
p-values of section 6.

**C. Table of specifications.** One change per row relative to R0. All rows are reported; none is
chosen. The relaxed rows (R4-R6) are the ones that can produce positives.

| Row | Change relative to R0 | Direction |
|---|---|---|
| R0 | Preregistered rule | Reference |
| R1 | G3 with contiguous blocks | Stricter |
| R2 | G2 at least 80 % multiples of 40 | Stricter |
| R3 | G3 difference at most 5 % | Stricter |
| R4 | G1 with 5 alternating groups instead of 6 | Relaxed |
| R5 | G2 at least 60 % multiples of 40 | Relaxed |
| R6 | G3 difference at most 15 % | Relaxed |

For each row and for S1 and S2: the number of compatible records in the corpus; whether `QU1001` is
`compatible`; the false positive rate under N0 and under N2, each with its 95 % interval.

**D. Sensitivity curve.** `QU1001` is degraded progressively in two ways, 200 replicates per level,
with the same seed rule. (i) k random swaps of two cords, k = 0..13 (13 disjoint swaps can move all
26 cords). (ii) Noise on values: each value is multiplied by a random factor in 1 +/- e for e in
{0, 2.5, 5, 10, 20, 40} %, without rounding. For each level, the fraction of replicates that remain
`compatible` and the mean score are reported, with 95 % intervals. The curve shows how much disorder
and noise the gate tolerates, so that 0/605 can be read against it.

**E. Rules.** No row, null, statistic, level or replicate count is added or removed after any result
of this amendment is seen. Any change is an Amendment 3, dated, with its own deviation table. The
results of this amendment are reported in full, whatever they are, next to the primary analysis of
Amendment 1 and never in its place.

**References.** Willroth & Atherton 2024, doi:10.1177/25152459231213802. Lakens 2024,
doi:10.1525/collabra.117094. Steegen et al. 2016, Perspectives on Psychological Science (multiverse
analysis). Simonsohn et al. 2020, doi:10.1038/s41562-020-0912-z (specification curve). Winkler et
al. 2014, NeuroImage (permutation inference). Gotelli 2000, Ecology (null model analysis). Lipsitch
et al. 2010, Epidemiology (negative controls). ICH E9(R1) (estimands and sensitivity analysis).

**Amendment 3: bounds on 0/605, selection audit, and a holdout registered before its data. Dated 2026-11-28 07:38 (America/Lima, UTC-5).**

**Status.** Written after the results of section 7, Amendment 1, Amendment 2 and Erratum 1 were known. It changes no gate: G1, G2, G3 and G4 (section 2), the segmentations (section 3), the null (section 6) and `pipeline/rule.py` (sha256 `b1888e960f5cf2a273e012eaef7d15d5b4e8cdd2b233b1ee5802081c906895a6`, analysis branch at `c19e17a`) stay as they are. Parts A, B, D and E are exploratory or design tools and are not evidence about the signature. Part C is the only confirmatory analysis this project can still run. The commit timestamp in `git log` is the authority for the date of this amendment.

**A. Descriptive bounds (exploratory, under exchangeability).** With 0 compatible records out of 605, the one-sided 95 % upper bound on the pass rate is 0.317 % (Jeffreys), 0.494 % (Clopper-Pearson) and 0.496 % (rule of three). If the khipus without public data are exchangeable with the corpus, the beta-binomial predictive gives an expected 0.64 passes among 781 (95 % quantile 3) and 0.91 among ~1,100 (95 % quantile 4) with a Jeffreys prior, and 1.29 and 1.81 with a uniform prior. These bounds describe 0/605; they say nothing about khipus that differ from the corpus. 0/605 is reported as exploratory, next to the negative control rates of Erratum 1 (6.1 % S1, 10.2 % S2). If the 605 records were as compatible as a shuffled `QU1001`, 37 to 62 passes would be expected, and 0 were observed. This is a descriptive contrast, not a test calibrated at 1 %.

**B. Selection audit.** Against the OKR list of 702 KH numbers (OKR commit `4039ca51`), the corpus differs little by country (total variation distance 0.055) and more by collection (0.121). Berlin is over-represented (25.6 % of the corpus against 21.9 % of the OKR), Inkawasi is under-represented (4.9 % against 7.4 %), and 20 OKR collections have no record in the corpus. The comparison with the census of at least 1,386 khipus by collection needs the census appendix, which is not public. The odds ratio k of passing among non-digitized khipus relative to the corpus cannot be estimated. The 95 % bound is therefore reported as a curve over k = 0.5 to 20. The bound reaches 1 % at k ≈ 3.2 (Jeffreys) and 6.1 % at k ≈ 20.

**C. Preregistered holdout (confirmatory).**

1. *Tiers.* Each tier is tested separately and tiers are never pooled.
   - Tier 1: KH numbers issued by the OKR after the date of this amendment (number above KH0702 or issue date later than this commit), i.e. data created after registration.
   - Tier 2: the ~164 khipus held in non-public databases, if released, analyzed only if first accessed after this commit.
   - Tier 3: the 105 public KH numbers outside the 605 corpus records, frozen as a sorted list with sha256 `39c6bb4acbbbc93d3d4368a268f921593a1c2d016e63a1ae1ae21418cae121bf`. Before this amendment only their metadata were read (collection, country, region), no cord was read and the rule was not run. Eleven KH outside `khipu.db` are already in the corpus and are excluded.
2. *Pipeline.* The rule, segmentations and evaluability criteria of sections 2, 3 and 8 apply unchanged.
3. *Hypotheses.* H0: the per-record probability of a counted pass is p0 = 6.1 % (the S1 negative control rate, Erratum 1), on the S1 verdict. H1: p > p0. Test: exact one-sided binomial, α = 0.05.
4. *Sensitivity analyses.* Always reported, never decisive: p0 = 0.494 % on S1, and p0 = 10.2 % on S2.
5. *N and threshold.* N is the number of `evaluable` records of the tier. The tier is significant when K ≥ k(N), where k(N) is the smallest k with P(K ≥ k | N, p0) ≤ 0.05, read from the frozen table `umbral_k_por_N_eval` (N = 1 to 300). Examples: N = 54, k ≥ 7; N = 79, k ≥ 10; N = 123, k ≥ 13.
6. *Counted pass.* A record counts in K only if it is `compatible` and also beats its own permutations: the section 6 null, B = 999, seed 1549 with one stream per record, p = (b+1)/(B+1) ≤ 0.05.
7. *One look per tier.* Tier 3 is opened once, after the sensitivity estimate with planted synthetic positives (negative-control plan, step 3) has been committed, whatever its value. Tier 2 is opened once, when released. Tier 1 is analyzed once, at the first of N ≥ 50 evaluable records or 2028-11-28.
8. *Blinding.* For tiers 1 and 2, whoever records colors and knots does not know G1-G4.
9. *Declared low power.* Under p0 = 6.1 % with sensitivity s = 1, power is 0.35 for tier 3 and 0.58 for tier 2 if the signature is present in π = 5 % of khipus, and 0.80 and 0.95 if π = 10 %. With s = 0.5 it is 0.12 and 0.22 at π = 5 %. **If π ≤ 5 %, power is low and a holdout without passes does not exclude the signature.**
10. *Sensitivity not demonstrated.* The only positive control, `QU1001`, scores p ≈ 0.30 against its own permutations, so it would not count as a pass under item 6. The power figures hold only for the s they assume.

**D. Digitization priority (design).** Strata are collections. The preregistered criterion is the expected information gain per new khipu under Beta(0.5, n_h + 10.5), where n_h is the number of corpus records of the collection. A collection absent from the corpus gives 0.048 bits per khipu, about 55 times a khipu of the global stratum (0.00087 bits). Selection is Poisson sampling with π_hi = min(1, B · EIG_h / Σ_j N_j · EIG_j). The probabilities and the seed are committed before drawing, and the analysis weights by 1/π_hi. Before G1 is screened from photos, it is validated on 100 OKR records with photos (40 passing and 60 failing G1, seed 1549, list sha256 `4c3feeffc6a99adfd39e2477b58e1725e1db9cb924edd57bd0ea5fa9fd73aca8`). The reader is blind to the recorded colors. The screen is used only if its sensitivity is at least 0.8, and it never replaces recording knots, because G2 cannot be read from photos.

**E. Prior predictive (design tool, not evidence).** Simulated passes among non-digitized khipus are conditioned on composition, not on order. In the corpus, 555 of 605 records cannot pass G2 in any order, and none has at least 70 % multiples of 40, as `QU1001` does. Under H0 conditioned on that composition, 0.03 passes are expected among 781 (0.56 if the odds of a `QU1001`-like composition are 20 times higher). Under the flat H0 of 6.1 % that part C adopts, 36 are expected. Part C keeps the flat H0 because the composition of non-digitized khipus is unknown.

**Rules.** No tier, threshold, H0, α, seed or list is changed after any datum of a tier is seen. Every tier is reported, including those with no passes. A change to this amendment is a new dated amendment and makes the affected tier exploratory.

**Scripts.** `docs/amendment-3/` holds `auditoria_seleccion.py`, `cotas_y_curva_k.py`, `holdout_potencia.py`, `predictiva_previa.py` and `prioridad_digitalizacion.py`, each with its `*_out.json` and `*_stdout.txt`. The frozen lists of part C and the table `umbral_k_por_N_eval` are in `auditoria_seleccion_out.json` and `holdout_potencia_out.json`.

**Amendment 4: the organizers' answer "no knots = 0", recorded against section 1, with a frozen exploratory variant. Dated 2026-11-28 19:36 (America/Lima, UTC-5).**

**State of knowledge when this was written.** The results of the preregistered approach, of
Amendments 1 to 3 and of Erratum 1 are known. The answers of the event organizers, 2026-11-28, are
known. The literal reading of "no knots = 0" was measured on the corpus (counts below). The
exploratory variant R7 was specified and committed (`docs/amendment-4/R7_spec.md`, commit `e379d04`,
sha256 `4d1ef8fd603dbbf8fbbedb9d4b02c6cceff138c449a6c21327262f439640eda1`) before any code that runs
it existed; R7 had not been run when this amendment was written. The commit timestamp in `git log` is
the authority for the date.

**A. The answers and the preregistration.** Source: answers of the event organizers, 2026-11-28,
given in Spanish in the event channel; the original wording is quoted. "Matches", "differs" or "not
addressed" compares each answer with the text above this amendment, which is not edited.

| Answer (original wording) | Preregistration | Relation |
|---|---|---|
| "Sin nudos = 0" (a cord without knots is 0) | Section 1: "Null is never 0 ... A cord with no knots has a null value" | **Differs.** Recorded in the deviation table below; the primary rule is not changed |
| "Grupos son de cuerdas colgantes. El grupo manda sobre el color." (the group prevails over color) | Section 3: S2 (color) defines the stretch of G1; S1 (spatial groups) supplies segments for G3 and the strong check | **Differs.** Not acted on in this amendment. In `QU1001` the six categories fall inside two S1 groups, so a G1 on S1 groups could not pass the positive control |
| "La unidad de suma es la misma que la de los sumandos. La comparación es por categorías y por macro categorías." | G3 compares two blocks; categories enter G1 only through the color alternation | **Differs in part.** No gate compares categories with each other. Not acted on |
| "El orden mayor es más determinante." (the order of the larger units matters most) | Section 6 permutes whole cords within the record; Amendment 2 adds N1-N3, none of which permutes whole groups | **Differs.** No null that permutes whole groups is added here |
| "Lo que determina la función es el orden." "Los bloques iguales o desiguales no determinan la función." | Amendment 1: G2 reads a multiset and G3 a free split, both invariant to order | **Matches** the diagnosis of Amendment 1. No figure changes |
| "Siempre desde la izquierda. En algunos casos dudosos revisar el anclaje, V como R." | Section 1: level-1 cords sorted by `recorded_order` | **Matches** what is assumed. **Not addressed:** the Medium `cord` table has no recto/verso attachment column, so "V como R" cannot be checked with it |
| "Sí, es 68+80+40 y no hay registro de vírgenes." | Open issues 2: residual cords 22-24 are 68, 40, 40 in the fixture | **Matches.** Under both readings the residual is below the 10 % cap (148 or 188), so `QU1001` still passes G3 |
| "La gran mayoría de quipus se esperan sean de ejecución." "400+400... es típico de un plan inca de la sierra. El dataset sería de quipus de ejecución de la Costa, excepto los de Leymebamba y Arica." | Provenance and plan/execution are not used | **Not addressed** |
| "500=500 es resultado de una división de un quipu de planificación estatal inca." | Cords 25 and 26 enter the G3 blocks; there is no gate on closing values | **Not addressed** |
| "Sin 'cierres', como valores cerrados. Sí, lo más importante es el orden de las cuerdas." (fragments count) | No gate on closing values; at least six cords | **Matches** |
| "El número de cuerdas no determina la función ..." / "La procedencia no determina la función ..." | No cap on cords; provenance not used | **Matches** |
| The ten construction steps (nine are listed) | Not part of the rule | **Not addressed** |
| No answer on scale (values of 1 and 2) or on the Ica and Pachacamac records | G2 fixes multiples of 40 | **Not addressed** (no answer) |

**B. Deviation table** (format of Willroth & Atherton 2024, doi:10.1177/25152459231213802).

| Field | Entry |
|---|---|
| Type | Data rule (section 1, value rule) and addition of an exploratory analysis (R7) |
| Reason | The event organizers answered that a cord without knots is 0, while section 1 reads it as null. Reading it as 0 inside the preregistered G2 makes empty cords count as round values (see C), so the answer cannot be adopted into the primary rule without also changing G2 |
| Timing | After results of the preregistered approach were known, after the literal reading below had been measured on the corpus, and before R7 was run |
| Original wording | "`value` is `total_value` when `value_status = available`; otherwise it is **null**. Null is never 0, never imputed, never dropped silently. A cord with no knots has a null value." (section 1) |
| Description | (a) The primary rule is unchanged: `no_knots` stays null in the preregistered pipeline and in the primary analysis of Amendment 1. (b) The answer is recorded here, with the measured effect of its literal reading. (c) One exploratory variant, R7, is specified and frozen before running in `docs/amendment-4/R7_spec.md`: `no_knots` = 0, G2 computed over non-zero values with at least 3 non-zero values per stretch (otherwise `not_evaluable`, reason `near_empty_stretch`), everything else as in R0. It is run by a separate module and reported in `docs/amendment-4/R7_results.md` |
| Reader impact | No preregistered or primary figure changes. R7 is post hoc and exploratory: the counts of the literal reading were seen before it was specified, and its expected result (0 compatible) was stated before running it. It cannot be read as a confirmatory test |

**C. Why the literal reading gives artifact matches.** With `no_knots` read as 0 and every other gate
unchanged, 56 records leave `not_evaluable` in each segmentation, and 4 records become `compatible`
under S1 and 7 under S2. In all 7 records, between 71 % and 100 % of the values in the stretch are 0;
in one of them every value of the stretch is 0. G2 accepts them because `0 % 40 == 0`, so a cord with
no knots counts as a multiple of 40. Once the zeros are left out of the G2 count, none of the 7 passes
G2. The preregistration did not foresee the case because, with the null reading, an empty cord could
never reach G2. `QU1001` has no cord without knots, so neither its positive control nor its negative
control depends on this answer.

**D. The primary result does not change.** The preregistered result (0 compatible, 455
`not_compatible`, 150 `not_evaluable`, under S1 and S2), the failed negative control of section 7,
the primary analysis of Amendment 1, Amendments 2 and 3 and Erratum 1 stand as written. The literal
reading and R7 are reported next to them and never in their place.

**E. How R7 reuses G3 and the score (added after R7 was run).** For speed, G3 and the score of R7
run as copies (`g3_r7` and `score_record_r7` in `pipeline/exploratory/r7.py`) that never try a
zero-sum segment as residual. Such a residual cannot lower the block difference, and the copies were
tested equal to `rule.g3` and `score.score_record` on the whole corpus and with fuzzing.
`pipeline/rule.py` and `pipeline/score.py` are not edited. The frozen specification (section 3 says
they are reused) is not edited either; this paragraph records how they are reused.

**F. Known limitation of the primary rule (no code change).** In `pipeline/rule.py`, the line
`reach ^= 1 << total` of `_closest_split` treats a non-empty block whose sum is 0 as empty. For
example, `g3([5, 0], {0})` returns `(False, None)` instead of a relative difference of 1. This never
changes a verdict, since a difference of 1 is above the 10 % tolerance, but it can leave the `sum`
component of the score as null where it would be 0. R7 inherits the behavior, and it matters more
there, because reading `no_knots` as 0 creates more zero-sum segments. It is recorded here and not
corrected, since `pipeline/rule.py` is fixed by Amendment 3.

## Errata

**Erratum 1 (2026-11-28): the negative control reported in Amendment 1 was not computed under the null of section 6. Dated 2026-11-28 (America/Lima, UTC-5).**

**What was reported.** Amendment 1 reports that, of 1,000 permutations of the cords of `QU1001`
(seed 1549), 10.7 % (S1) and 10.8 % (S2) came out `compatible`. Those figures are left as written;
this erratum does not edit them.

**How they were computed.** The figures come from a single `random.Random(1549)` stream that
shuffled the list of cord objects 1,000 times (commit `da77b17`, `tests/unit/test_pipeline_rule.py`;
kept on the analysis branch as `legacy_control_rate` in `pipeline/sensitivity.py`). Each cord object
carries its S1 group id, so the group id travelled with its cord.

**Why this differs from section 6.** Section 6 permutes whole cords (color and value together) with
the group boundaries and spacings fixed at their positions, and with one independent stream per
record and per replicate. In the procedure above the S1 boundaries moved with the cords: the seven
S1 groups of `QU1001` were broken into about 21 runs on average (21.4 over the 1,000 shuffles). S1
then saw many small groups, and G3 found two blocks within 10 % far more easily than with the
groups fixed. S2 is not affected, because S2 groups are recomputed from the colors after the
shuffle: on the same 1,000 shuffles, fixing the group ids changes the S2 result of no replicate and
the S1 result of 51 (107 compatible with the ids travelling, 56 with the ids fixed).

**Figures under the null of section 6.** Null N0 of Amendment 2 is the section 6 null
(`permute_cords`: the group id stays at its position; one stream per record and per replicate,
seed 1549). On `QU1001`, 1,000 replicates, complete gate, 95 % Clopper-Pearson intervals:

| Segmentation | Compatible | Rate | 95 % interval |
|---|---|---|---|
| S1 | 61 / 1,000 | 6.1 % | 4.7-7.8 % |
| S2 | 102 / 1,000 | 10.2 % | 8.4-12.2 % |

**What does not change.** The preregistered limit was at most 1 %. The negative control fails under
both methods and under both segmentations, so the conclusion of Amendment 1 (the binary gate
G1-G4 is not specific) and its decision (the preregistered secondary analysis of section 6 is
promoted to primary) stand. No definition, threshold, seed or null of section 6 or of Amendment 2
is changed by this erratum.

**What is corrected in the reading.** The sentence of Amendment 1 that G3 "almost always finds two
blocks within 10 %" was partly driven by the split S1 groups. With the shuffle above, G3 passed in
107 of the 109 replicates that passed G1 and G2 under S1. Under N0, G3 passes in 61 of 104 under S1
(58.7 %, 95 % interval 48.6-68.2 %) and in 102 of 104 under S2 (98.1 %). The explanation holds for
S2; for S1, G3 passes in a little over half of the cases that reach it. Likewise, "about one in
nine reorderings" holds for S2 (about one in ten under N0); under S1 it is about one in sixteen.

**Figure cited from now on.** For S1, 6.1 % (61/1,000, 95 % interval 4.7-7.8 %), under the null of
section 6. For S2, both figures: 10.8 % (108/1,000, procedure of Amendment 1) and 10.2 % (102/1,000,
95 % interval 8.4-12.2 %, null of section 6). For S2 the two methods permute the same thing and
differ only in the random stream.
