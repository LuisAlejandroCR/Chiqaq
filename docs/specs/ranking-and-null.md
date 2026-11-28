<!-- ranking-and-null.md: acceptance criteria (Given/When/Then, each with its Check) for the score, the
     ranking, the permutation null and the controls. Written for the pipeline and test work.
     It restates nothing new about the rule: PREREGISTRO.md is the authority and wins on any conflict.
     Distinct from acceptance.md (whole-delivery criteria) and from DESIGN.md section 7 (the contract). -->

# Ranking and null: acceptance criteria

Authority: `PREREGISTRO.md` (cited as "Prereg §n"). Contract: `contracts/khipu_view.schema.json`,
checked by `python contracts/validate.py`. Each criterion has exactly one **Then** and one **Check**.
Test paths under `tests/` are names fixed here so that implementation and tests agree; the files
are created by the pipeline and test work.

Conventions: `QU1001` is the public model used as positive control. "View" is one JSON object of the
contract. `n = 1000`, seed `1549`, `q = 0.05`.

## A. Score (Prereg §6)

### A1. Four visible components, equal weights
- **Given** an evaluable record with a compatible structure under a segmentation.
- **When** the score is computed.
- **Then** `score` has exactly `sum`, `structure`, `color`, `round`, each in [0,1] or null, and `null.observed` equals the mean of the non-null components (no weights).
- **Check:** `python -m pytest tests/ranking/test_score.py::test_four_components_equal_weights -q`

### A2. Component definitions
- **Given** `QU1001` under S2.
- **When** the score is computed.
- **Then** `sum` is at least 0.94 (the known split 2,000 against 1,880 gives 1 - 0.06; the block search can only improve it), `color` is 1.0 (six alternating S2 groups, 6/6) and `round` is 0.80 (12 of 15 values are multiples of 40).
- **Check:** `python -m pytest tests/ranking/test_score.py::test_qu1001_components -q`

### A3. Structure is null without S1
- **Given** a record where any cord has a null `okr_group_id`.
- **When** the S2 view is scored.
- **Then** `structure` is null and `observed` is the mean of the remaining three components (a null component is never read as 0).
- **Check:** `python -m pytest tests/ranking/test_score.py::test_structure_null_without_s1 -q`

### A4. Not evaluable has no score
- **Given** a record that is `not_evaluable` (Prereg §8).
- **When** its view is written.
- **Then** `score`, `null` and `rank` are null and `reason` is a non-empty code from Prereg §8.
- **Check:** `python contracts/validate.py contracts/fixtures/valid/placeholder_not_evaluable.json` (the pipeline output for a not-evaluable record is checked by `python -m pytest tests/ranking/test_not_evaluable.py -q`)

## B. Ranking order (Prereg §4, §6)

### B1. Ranking set
- **Given** the views of one segmentation.
- **When** ranks are assigned.
- **Then** only views with `status = compatible` get an integer `rank` (consecutive from 1, no gaps, no shared ranks); every other view has `rank` null.
- **Check:** `python -m pytest tests/ranking/test_rank.py::test_only_compatible_ranked -q`

### B2. Order and tie-breaks
- **Given** compatible views with equal or different `null.observed`.
- **When** they are ordered.
- **Then** the order is `null.observed` descending, then `null.p_bh` ascending, then the count of exact 2:1 pairs in the same S2 group descending, then the count of exact 10:1 value pairs in the stretch descending (Prereg §4, used only to rank), then `(id, kh)` ascending; the result is the same for any input order.
- **Check:** `python -m pytest tests/ranking/test_rank.py::test_order_and_tiebreaks -q`

### B3. Segmentations are ranked separately
- **Given** a khipu with a view for S1 and a view for S2.
- **When** ranks are assigned.
- **Then** each segmentation has its own ranking and `segmentation` is present on every view the pipeline writes (absent only means S2 for older files).
- **Check:** `python -m pytest tests/ranking/test_rank.py::test_ranked_per_segmentation -q`

### B4. The five and the sixth
- **Given** at least six compatible views in one segmentation.
- **When** the candidate list is written.
- **Then** it contains exactly ranks 1 to 6, rank 6 is flagged as the sixth, and for the sixth the per-component difference against rank 5 (sum, structure, color, round, p_bh) is reported from view fields only.
- **Check:** `python -m pytest tests/ranking/test_candidates.py::test_five_and_sixth_with_gap -q`

### B5. Fewer than six compatible
- **Given** fewer than six compatible views.
- **When** the candidate list is written.
- **Then** it lists only the compatible ones, states the count, and never fills a slot with a not-compatible or not-evaluable view.
- **Check:** `python -m pytest tests/ranking/test_candidates.py::test_fewer_than_six -q`

### B6. No survivors is a result
- **Given** no evaluable record with `p_bh <= 0.05`.
- **When** the run summary is written.
- **Then** the summary states "0 records survive BH", the ranking and views are still produced, and nothing is hidden or relaxed (Prereg §6, last bullet).
- **Check:** `python -m pytest tests/null/test_summary.py::test_zero_survivors_reported -q`

## C. The null (Prereg §6)

### C1. What is shuffled
- **Given** an evaluable record with its cords.
- **When** one permutation is drawn.
- **Then** whole cords move (each color-value pair intact), null values stay null, the S1 group sizes and spacings stay at their positions, and S2 groups are recomputed after the shuffle.
- **Check:** `python -m pytest tests/null/test_permutation.py::test_whole_cords_and_fixed_boundaries -q`

### C2. Size and seed
- **Given** the seed `1549`.
- **When** the null is run for a record.
- **Then** `null.n` is 1000, one independent random stream exists per record and per replicate, two runs give byte-identical views, and changing the order of the input records does not change any record's view.
- **Check:** `python -m pytest tests/null/test_permutation.py::test_seed_1549_reproducible_and_order_independent -q`

### C3. Same gate, same score
- **Given** a permuted record.
- **When** its statistic is computed.
- **Then** the very functions used for the observed record (gate G1 to G4 and score) are called, with no separate code path.
- **Check:** `python -m pytest tests/null/test_permutation.py::test_same_functions_for_observed_and_permuted -q`

### C4. Empirical p
- **Given** `n = 1000` permuted statistics and an observed statistic.
- **When** the record p is computed.
- **Then** `p = (1 + #{permuted >= observed}) / 1001`, so `p` is never 0 and is at least 1/1001.
- **Check:** `python -m pytest tests/null/test_pvalue.py::test_plus_one_formula -q`

### C5. Benjamini-Hochberg
- **Given** the p-values `[0.01, 0.04, 0.03, 0.005]`.
- **When** BH is applied with `q = 0.05`.
- **Then** `p_bh` is `[0.02, 0.04, 0.04, 0.02]` (monotone, each at least its `p`, at most 1), computed over all evaluable records of one segmentation and never over not-evaluable ones.
- **Check:** `python -m pytest tests/null/test_bh.py::test_known_vector_and_family -q`

### C6. Contract fields written by the null
- **Given** an evaluable view after the null.
- **When** it is written.
- **Then** `null.n` is 1000, `null.bins` is a histogram of the 1000 permuted statistics over [0,1] in 20 equal-width bins (last bin closed) whose counts sum to `n`, `null.observed` is the observed statistic, `null.p` and `null.p_bh` are the values of C4 and C5, and the file passes the validator.
- **Check:** `python contracts/validate.py <view.json>` for each written view, plus `python -m pytest tests/null/test_contract_fields.py -q`

### C7. Global test
- **Given** all records of the corpus.
- **When** every record is permuted at once in each of 1000 replicates.
- **Then** the run summary holds `p_global = (1 + #{replicates with compatible count >= observed count}) / 1001` per segmentation (it is a summary field, not a contract field).
- **Check:** `python -m pytest tests/null/test_summary.py::test_p_global_formula -q`

### C8. Harder null and "strong"
- **Given** a record with `p_bh <= 0.05` under the within-record null.
- **When** the harder null runs (values shuffled among cords, color sequence and group boundaries fixed, same seed and size).
- **Then** the run summary labels the record "strong" only if it also has `p_bh <= 0.05` under the harder null, with its own BH family, and the contract `null` block always holds the within-record null.
- **Check:** `python -m pytest tests/null/test_hard_null.py::test_strong_needs_both_nulls -q`

## D. Controls (Prereg §7)

### D1. Positive control
- **Given** `QU1001` with S1 from the model's seven groups (Prereg §3).
- **When** the rule runs.
- **Then** it is `compatible` under S1 and under S2 and strong in the sense of Prereg §3; otherwise the run stops with a non-zero exit and the message "positive control failed".
- **Check:** `python -m pytest tests/controls/test_positive.py -q`

### D2. Synthetic negative control
- **Given** 1000 random permutations of the cords of `QU1001`, seed 1549.
- **When** the rule runs on each.
- **Then** at most 10 of 1000 (1 %) are `compatible`, separately under S1 and under S2.
- **Check:** `python -m pytest tests/controls/test_negative.py -q`

### D3. Empirical negative control
- **Given** the permuted corpus of C7.
- **When** the summary is written.
- **Then** it reports the chance baseline (compatible count per replicate: mean and maximum) next to the observed count.
- **Check:** `python -m pytest tests/controls/test_baseline_reported.py -q`

### D4. Nulls are never zeros
- **Given** a record with a null value outside the stretch.
- **When** it is permuted and scored.
- **Then** no null is replaced by 0 anywhere in permutation, sums or score; a group sum containing a null is null.
- **Check:** `python -m pytest tests/invariant/test_null_never_zero.py -q`

## Points the preregistration leaves open

These are not contradictions. They need a ruling before the first corpus run; none edits `PREREGISTRO.md`.

1. **Statistic of a permutation without a stretch (Prereg §6).** The text runs "the same gate and the same score" on each permutation but does not say what the statistic is when a permuted record has no S2 stretch or becomes not evaluable. Proposed reading: the statistic is the mean of the components that can be computed, and 0 if none can. Criterion C3 only fixes that the same code runs; the value rule needs an amendment dated before the run.
2. **"Score components" in Prereg §4 against §6.** §4 calls the 2:1 and 10:1 counts and the units of 40 "score components"; §6 defines four components in which only `round` (units of 40) appears. Criterion B2 uses the 2:1 and 10:1 counts only as tie-breaks, which satisfies "used only to rank candidates".
3. **Ordering and histogram choices.** The order in B2 and the 20 bins in C6 are not in the preregistration. They are presentation choices that do not change any gate, p or `p_bh`.
4. **Hard null in the contract.** The contract has one `null` block, so the harder null's p-values live in the run summary (C8).
