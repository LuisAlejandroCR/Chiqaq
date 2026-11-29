<!-- R7_spec.md: especificación congelada de la variante exploratoria R7 (cuerdas sin nudos = 0, G2 sin
     contar ceros), escrita y con hash antes de que exista código que la ejecute. Se distingue de
     R7_results.md (los conteos de la corrida, escritos después) y de PREREGISTRO.md, Enmienda 4 (la
     desviación fechada que registra la respuesta de la organización y cita esta especificación). -->

# Exploratory variant R7: cords without knots read as 0

**Frozen at (America/Lima, UTC-5): 2026-11-28 19:33.** Written and committed before any code that
runs R7 exists. The SHA-256 of this file is in `R7_spec.sha256`, next to it. The commit timestamp in
`git log` is the authority; this line only repeats it.

**Status: post hoc and exploratory.** R7 is not part of the preregistration and does not replace the
primary analysis (Amendment 1) or the preregistered result. It is written after the event organizers
answered, on 2026-11-28, that a cord without knots is 0, and after the counts of the literal reading
of that answer on the corpus were seen (section 6 below). It is labeled exploratory in every output.

## 1. The question

If cords without knots are read as 0, as the organizers answered, and a 0 is not allowed to count as
a "round value" in G2, does any record of the corpus become `compatible`, and does any survive
Benjamini-Hochberg correction under the null of section 6?

## 2. What changes relative to R0 (the preregistered rule)

R7 makes two coupled changes, both forced by reading `no_knots` as 0. Nothing else changes.

1. **Value reading (section 1 of PREREGISTRO.md).** `value` is `total_value` when
   `value_status = available`, **0** when `value_status = no_knots`, and **null** for every other
   status (`omitted_knots`, `invalid_contribution`, and any other). The color rule is unchanged.
2. **G2 counting.** Inside a candidate stretch, the share of multiples of 40 is computed **only over
   the non-zero values** of the stretch. A stretch must hold **at least 3 non-zero values**; a stretch
   with fewer is *near-empty*. The threshold is unchanged: **at least 70 %** of the non-zero values
   are multiples of 40 (PREREGISTRO.md section 2 and section 10). The rule also applies to a 0 that
   comes from an `available` cord.

The coupling is declared: change 1 alone is the literal reading, whose result is already known and
is an artifact of G2 (section 6). Change 2 exists only to remove that artifact.

## 3. What stays identical

- **G1** (six alternating S2 groups), **G3** (two blocks within 10 %, residual of at most 2 segments
  and 10 % of the total, free split) and **G4** (null values or colors make a record not evaluable).
  In G3 a 0 adds 0 to its segment and block sums; no code change is needed for that.
- The **thresholds**: 70 % (G2), 10 % (G3), residual cap, six groups, at least six cords.
- The segmentations **S1** and **S2**, evaluated separately, and the definition of **strong**.
- The order of the `not_evaluable` decision of section 8, steps 1 to 5, with the R7 values in step 3.
- The **score** of section 6, unchanged in every component. Its `round` component therefore still
  counts a 0 as a multiple of 40; R7 changes the gate, not the score, and this is declared here
  rather than adjusted after the run.
- The **null** of section 6: 1,000 permutations of whole cords within the record, seed 1549, one
  independent stream per record and per replicate (the same stream keys as the primary run); the
  harder null (values shuffled, colors and boundaries fixed); the per-record p-value
  `(1 + #{permuted >= observed}) / 1001`; **Benjamini-Hochberg, q = 0.05**, one family per
  segmentation over the records that are evaluable under R7; the global test.
- The rule code of the primary analysis (`pipeline/rule.py`, sha256
  `b1888e960f5cf2a273e012eaef7d15d5b4e8cdd2b233b1ee5802081c906895a6`), the loader, the nulls and the
  score are reused and not edited. `python -m pipeline run` must give the same output as before.

## 4. The R7 decision for one record and one segmentation

Steps 1 to 5 of section 8 run as in R0, on the R7 values. When G1 passes and no value is null:

1. A G1 window whose stretch has fewer than 3 non-zero values is near-empty: it can never make the
   record compatible.
2. Every other G1 window is tested with the R7 G2 and the unchanged G3, and the window is chosen as
   in R0.
3. The verdict is `compatible` if some window passes. Otherwise it is `not_evaluable` with the new
   reason **`near_empty_stretch`** if at least one G1 window is near-empty (the gate could not read
   that stretch, so section 8 forbids calling the record `not_compatible`). Otherwise it is
   `not_compatible`.
4. For S1, `no_group_ids` (step 4 of section 8) keeps precedence over `near_empty_stretch`.

## 5. What R7 reports

For S1 and S2, from one run on the hash-verified corpus (`medium/quipus.sqlite`, sha256 pinned in
`pipeline/__init__.py`):

- the baskets (`compatible`, `not_compatible`, `not_evaluable`) with the `not_evaluable` reasons;
- every compatible record, if any, with its p and p_bh under the null of section 6;
- how many records survive BH at q = 0.05;
- whether `QU1001` is still `compatible` (S1, S2, strong);
- the negative control of `QU1001` under R7: 1,000 permutations under the null of section 6 (stream
  key of `QU1001`, record index 0, as in Erratum 1), the compatible rate per segmentation with its
  95 % Clopper-Pearson interval.

The command is `python -m pipeline exploratory-r7 --out DIR`, with the output outside the repository.
Its Markdown report is copied unchanged to `docs/amendment-4/R7_results.md`. Results are stated as
counts and are not interpreted beyond what they say.

## 6. What was already known when this was written

- The literal reading (change 1 only, G2 unchanged) was measured on the corpus before this file was
  written: 4 records become `compatible` under S1 and 7 under S2, and 56 records leave
  `not_evaluable` in each segmentation. In all 7 records, between 71 % and 100 % of the stretch
  values are 0, and none passes G2 once the zeros are left out of the count. Those records pass G2
  only because `0 % 40 == 0`.
- The R7 G2 is never easier than the R0 G2 or than the literal reading: removing zeros from both the
  numerator and the denominator can only lower the share of multiples of 40. So the records that R7
  can make compatible are among those already seen, and **the expected result is 0 compatible
  records**. R7 is run to confirm that count, to give the near-empty count and to put the variant
  through the same null and BH family as the primary analysis.
- `QU1001` has no cord without knots and no value 0, and neither has any permutation of it. On the
  control R7 is identical to R0 by construction, so its positive control and its negative control
  are expected to equal the figures of Erratum 1 (6.1 % S1, 10.2 % S2).

## 7. What would support R7 and what would not

- **Supports the reading that zeros matter:** at least one record `compatible` under R7 whose p_bh is
  at most 0.05 in its segmentation. Even then it is an exploratory candidate to inspect, not evidence
  for the signature: the binary gate is not specific (Amendment 1, Erratum 1).
- **Does not support it:** no compatible record, or compatible records none of which survives BH.
  Then the preregistered 0 compatible is not an artifact of reading `no_knots` as null.
- **Invalidates the run:** `QU1001` not compatible under R7, or a negative control on `QU1001` that
  differs from Erratum 1, would mean the implementation differs from this specification.

## 8. Rules

No threshold, reason code, null, seed, replicate count or output of this specification is changed
after the run. A change is a new dated amendment with its own deviation table, and R7 is reported in
full whatever its result, next to the primary analysis and never in its place.
