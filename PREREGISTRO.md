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

(none)
