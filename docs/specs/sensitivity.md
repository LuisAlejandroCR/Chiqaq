<!-- sensitivity.md: acceptance criteria (Given/When/Then, each with its Check) for the sensitivity
     analysis frozen in Amendment 2 of PREREGISTRO.md: nulls N0-N3, specifications R0-R6, calibrated
     threshold and degradation curve. PREREGISTRO.md is the authority and wins on any conflict.
     Distinct from ranking-and-null.md (the primary analysis of section 6) and from acceptance.md. -->

# Sensitivity analysis: acceptance criteria

Authority: `PREREGISTRO.md`, Amendment 2 (cited as "Amend 2"). The analysis is secondary: it never
replaces the primary analysis of Amendment 1 and changes no preregistered number. Each criterion has
exactly one **Then** and one **Check**.

**Status of the Checks.** The command `python -m pipeline sensitivity` and every test under
`tests/sensitivity/` are **future**: they are names fixed here so that implementation and tests agree,
and they do not exist yet. Checks that call `python contracts/validate.py` or the existing
`python -m pipeline run` refer to current commands.

**Conventions.** Output directory `<out>/sensitivity/` (`<out>` is the `--out` of the pipeline).
Seed `1549`; 1,000 replicates per null; one independent stream per record, null, replicate and
segmentation. Rates are proportions in [0,1] with a Clopper-Pearson 95 % interval as `ci_low` and
`ci_high`. Segmentation is `S1` or `S2`. Gate names: `G1`, `G2|G1`, `G3|G1,G2`, `gate` (complete).

## A. Nulls (Amend 2, A)

### A1. Four nulls, each documented
- **Given** the sensitivity run is invoked.
- **When** it finishes.
- **Then** `<out>/sensitivity/nulls.json` has exactly the entries `N0`, `N1`, `N2`, `N3`, each with the text fields `keeps` and `breaks` equal to the table of Amend 2 A.
- **Check:** `python -m pytest tests/sensitivity/test_nulls.py::test_four_nulls_documented -q` (future)

### A2. N0 is the null of the primary analysis
- **Given** a record and its stream for seed `1549`.
- **When** N0 permutes it.
- **Then** the permutation is identical, cord for cord, to the one the primary null of section 6 produces for the same record and replicate.
- **Check:** `python -m pytest tests/sensitivity/test_nulls.py::test_n0_equals_primary_null -q` (future)

### A3. N0 and N1 keep the multisets; N2 keeps colors and boundaries
- **Given** a record permuted by N0, N1 and N2.
- **When** the permuted records are compared with the original.
- **Then** N0 and N1 keep the multiset of colors and of values; N2 keeps the color sequence and the group boundaries and keeps the multiset of values.
- **Check:** `python -m pytest tests/sensitivity/test_nulls.py::test_invariants_n0_n1_n2 -q` (future)

### A4. N1 keeps each record in its color stratum
- **Given** the corpus.
- **When** N1 is applied.
- **Then** every permuted record has the same number of distinct colors and the same color balance as its original, and the output reports one rate per stratum with its record count.
- **Check:** `python -m pytest tests/sensitivity/test_nulls.py::test_n1_strata_preserved -q` (future)

### A5. N3 draws values from a record with the same number of cords
- **Given** a record with `n` level-1 cords and a corpus with evaluable records of `n` cords.
- **When** N3 replaces its values.
- **Then** the values come from a different evaluable record with exactly `n` level-1 cords (the nearest `n` if none exists, and the substitution is reported), colors and boundaries are unchanged, and a record is never its own donor.
- **Check:** `python -m pytest tests/sensitivity/test_nulls.py::test_n3_donor_rules -q` (future)

### A6. Reproducible
- **Given** two runs with seed `1549` and the same input.
- **When** their outputs are compared.
- **Then** every file under `<out>/sensitivity/` is byte-identical between the runs.
- **Check:** `python -m pytest tests/sensitivity/test_reproducible.py::test_two_runs_identical -q` (future)

## B. False positive rates (Amend 2, A)

### B1. Rates for the complete gate and each conditioned gate
- **Given** a completed run.
- **When** `<out>/sensitivity/fpr.json` is read.
- **Then** for every null in N0-N3, subject (`QU1001` and `corpus`) and segmentation there are four rates (`G1`, `G2|G1`, `G3|G1,G2`, `gate`), each with `value`, `ci_low`, `ci_high`, `n_replicates` equal to 1000 and the counts `successes` and `trials`.
- **Check:** `python -m pytest tests/sensitivity/test_fpr.py::test_rates_complete -q` (future)

### B2. Conditioned rates are consistent
- **Given** the counts of one subject, null and segmentation.
- **When** the rates are recomputed from the counts.
- **Then** `value = successes / trials` within 1e-12, `ci_low <= value <= ci_high`, `0 <= ci_low` and `ci_high <= 1`, and the complete-gate count is no greater than the `G3|G1,G2` success count.
- **Check:** `python -m pytest tests/sensitivity/test_fpr.py::test_rates_consistent -q` (future)

### B3. Corpus rows report the mean and the distribution
- **Given** the corpus subject.
- **When** its entry is read.
- **Then** it carries `mean_over_evaluable_records`, the number of evaluable records used, and the distribution (`p05`, `p50`, `p95`, `max`) of per-record rates; `not_evaluable` records are excluded and their count is reported.
- **Check:** `python -m pytest tests/sensitivity/test_fpr.py::test_corpus_distribution -q` (future)

### B4. The reported control is reproduced, and N0 gives the section 6 figures
- **Given** `QU1001`, seed `1549`, 1,000 replicates, R0.
- **When** the complete-gate rate is computed (a) with the procedure of Amendment 1 (`legacy_control_rate`: one `random.Random(1549)` stream shuffling the cord objects, the S1 group id travelling with its cord) and (b) under N0 (the null of section 6: group ids fixed at their positions, one stream per record and per replicate, see A2).
- **Then** (a) equals the reported negative-control rate verbatim, 107/1000 (10.7 %) for S1 and 108/1000 (10.8 %) for S2, as written in Amendment 1; and (b) equals the figures of Erratum 1 of PREREGISTRO.md, 61/1000 (6.1 %) for S1 and 102/1000 (10.2 %) for S2. (a) is a check that the reported number is reproduced, not a property of N0.
- **Check:** `python -m pytest tests/sensitivity/test_fpr.py::test_legacy_control_reproduces_reported_rates tests/sensitivity/test_fpr.py::test_n0_gives_section6_rates -q` (future)

## C. Calibrated threshold (Amend 2, B)

### C1. 99th percentile of the null score
- **Given** the score distribution of `QU1001` under N0 and under N2.
- **When** `<out>/sensitivity/threshold.json` is written.
- **Then** it holds, per null and segmentation, `p99` (the 99th percentile of the null scores, linear interpolation), `observed` (the score of `QU1001`) and `n_replicates` equal to 1000; `observed` equals `null.observed` of the `QU1001` view.
- **Check:** `python -m pytest tests/sensitivity/test_threshold.py::test_p99_and_observed -q` (future)

### C2. The threshold is a reading aid
- **Given** the primary views written by `python -m pipeline run`.
- **When** the sensitivity run finishes.
- **Then** no primary view has changed: `p`, `p_bh`, `rank` and `status` of every view are identical before and after.
- **Check:** `python -m pytest tests/sensitivity/test_isolation.py::test_primary_views_unchanged -q` (future)

## D. Specifications (Amend 2, C)

### D1. Seven rows, one change each
- **Given** the table of specifications.
- **When** `<out>/sensitivity/specs.json` is read.
- **Then** it has exactly the rows `R0` to `R6`; each of `R1` to `R6` differs from `R0` in exactly one parameter, with the values `R1` contiguous blocks, `R2` G2 at least 0.80, `R3` G3 difference at most 0.05, `R4` G1 with 5 alternating groups, `R5` G2 at least 0.60, `R6` G3 difference at most 0.15.
- **Check:** `python -m pytest tests/sensitivity/test_specs.py::test_rows_and_single_change -q` (future)

### D2. R0 is the preregistered rule
- **Given** the corpus and the primary run.
- **When** R0 is evaluated.
- **Then** its counts of `compatible`, `not_compatible` and `not_evaluable` per segmentation equal those of `<out>/summary.json` (0, 455, 150).
- **Check:** `python -m pytest tests/sensitivity/test_specs.py::test_r0_equals_primary -q` (future)

### D3. Every row reports the four required quantities
- **Given** each row and each segmentation.
- **When** its entry is read.
- **Then** it has the corpus counts of the three statuses, `qu1001_compatible` (boolean) and the false positive rate under N0 and under N2, each with `ci_low` and `ci_high`.
- **Check:** `python -m pytest tests/sensitivity/test_specs.py::test_row_fields -q` (future)

### D4. Nothing is chosen
- **Given** the output of the run.
- **When** the files and the report are searched for a selected, best or recommended row.
- **Then** there is no field or sentence marking one row as chosen; the rows appear in the order R0 to R6.
- **Check:** `python -m pytest tests/sensitivity/test_specs.py::test_no_row_selected -q` (future)

### D5. Only a relaxed row can add positives
- **Given** the corpus counts of `compatible` for R1, R2 and R3 (stricter rows).
- **When** they are compared with R0.
- **Then** each is less than or equal to the R0 count.
- **Check:** `python -m pytest tests/sensitivity/test_specs.py::test_stricter_rows_monotone -q` (future)

## E. Sensitivity curve (Amend 2, D)

### E1. Degradation by swaps
- **Given** `QU1001`.
- **When** `<out>/sensitivity/curve_swaps.json` is read.
- **Then** it has one entry per k = 0..13, each with 200 replicates, the fraction that remain `compatible` and the mean score, each with `ci_low` and `ci_high`, per segmentation; k = 0 has fraction 1.0.
- **Check:** `python -m pytest tests/sensitivity/test_curve.py::test_swaps_levels -q` (future)

### E2. Degradation by noise
- **Given** `QU1001`.
- **When** `<out>/sensitivity/curve_noise.json` is read.
- **Then** it has one entry per e in 0, 2.5, 5, 10, 20, 40 percent, each with 200 replicates, the fraction compatible and the mean score with intervals, per segmentation; e = 0 has fraction 1.0.
- **Check:** `python -m pytest tests/sensitivity/test_curve.py::test_noise_levels -q` (future)

### E3. Swaps are exact
- **Given** a replicate at level k.
- **When** it is compared with `QU1001`.
- **Then** it is obtained by k swaps of two distinct cords, so the multiset of colors and of values is unchanged and the number of positions that differ is at most 2k.
- **Check:** `python -m pytest tests/sensitivity/test_curve.py::test_swap_replicate_invariants -q` (future)

## F. Freezing and reporting (Amend 2, E)

### F1. The frozen design is committed before any result
- **Given** the repository history.
- **When** the commit that adds Amendment 2 is compared with the first commit that adds a file under `<out>/sensitivity/` or a sensitivity result to a document.
- **Then** the Amendment 2 commit is an ancestor of that commit.
- **Check:** `git merge-base --is-ancestor $(git log --format=%H -1 -S"Amendment 2: post hoc sensitivity analysis" -- PREREGISTRO.md) HEAD` (current; run on the branch that holds the results)

### F2. No row, null or level is added or removed
- **Given** the run configuration.
- **When** the sets of nulls, rows, k values, e values and replicate counts are read.
- **Then** they equal the sets of Amendment 2 exactly (N0-N3, R0-R6, k = 0..13, six noise levels, 1,000 and 200 replicates).
- **Check:** `python -m pytest tests/sensitivity/test_frozen_design.py::test_design_matches_amendment -q` (future)

### F3. Reported in full, next to the primary analysis
- **Given** the report generated from the run.
- **When** it is read.
- **Then** every row of every table of Amend 2 appears, whatever the value, and each is labeled "sensitivity analysis (Amendment 2)" and placed after the primary analysis of Amendment 1.
- **Check:** `python -m pytest tests/sensitivity/test_report.py::test_all_rows_reported_and_labeled -q` (future)

### F4. Output views stay valid
- **Given** any view file the sensitivity run writes or touches.
- **When** it is validated against the contract.
- **Then** validation reports `RESULT: PASS`.
- **Check:** `python contracts/validate.py` (current)
