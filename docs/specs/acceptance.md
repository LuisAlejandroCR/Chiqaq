<!-- acceptance.md: acceptance criteria (Given/When/Then, each with its Check) for the whole delivery,
     piece by piece: pipeline, web, device, README. Aligned with the event scoring rubric.
     Distinct from ranking-and-null.md (score, ranking, null and controls in detail) and from
     DESIGN.md (visual design and scope tiers). PREREGISTRO.md wins on any conflict. -->

# Delivery acceptance criteria

Each criterion has one **Then** and one **Check**. Rubric weights: ethnohistorical coherence 25,
working computational solution 25, results and answer to the guiding question 35, validation,
documentation and transparency 15. Criteria of the score, ranking, null and controls are in
`docs/specs/ranking-and-null.md` and are not repeated here.

## 1. Pipeline (rubric: solution 25, results 35)

### P1. One command from the official source
- **Given** a clean clone and the corpus URL declared in the README.
- **When** the documented single command is run.
- **Then** the corpus is downloaded outside the repository, its hash is checked, and the views, candidate list and run summary are written, or the run stops with a one-line message if the hash differs.
- **Check:** `python -m pytest tests/pipeline/test_download_hash.py -q` and the command named in the README "How to run".

### P2. Records are never concatenated
- **Given** a quipu with several KH records.
- **When** the corpus is loaded.
- **Then** each `(quipu_id, record_index)` is its own record, and only level-1 cords are read, sorted by `recorded_order` then `cord_id` (Prereg §1).
- **Check:** `python -m pytest tests/pipeline/test_load.py -q`

### P3. Three baskets with reasons
- **Given** the full corpus.
- **When** the rule runs under S1 and under S2.
- **Then** every record lands in exactly one of `compatible`, `not_compatible`, `not_evaluable`, the counts of the three sum to the number of records, and each not-evaluable record carries a reason code from Prereg §8.
- **Check:** `python -m pytest tests/pipeline/test_baskets.py -q`

### P4. Output obeys the contract
- **Given** the files written by the pipeline.
- **When** each is validated.
- **Then** every file passes and no null value was coerced to 0.
- **Check:** `python contracts/validate.py <each written view>` and `python -m pytest tests/invariant/test_null_never_zero.py -q`

### P5. Positive control gates the run
- **Given** the public model `QU1001`.
- **When** the pipeline starts.
- **Then** the model is compatible under S1 and S2 before any corpus record is reported (criterion D1 of `ranking-and-null.md`).
- **Check:** `python -m pytest tests/controls/test_positive.py -q`

### P6. Result reported as it is
- **Given** any outcome, including zero records surviving BH.
- **When** the summary is written.
- **Then** it states the counts per basket, the survivors per segmentation, `p_global`, and the chance baseline.
- **Check:** `python -m pytest tests/null/test_summary.py -q`

### P7. No data in the repository
- **Given** the working tree after a pipeline run.
- **When** the public-repository check runs.
- **Then** it exits 0: no corpus files, no secrets, no private references.
- **Check:** `sh scripts/check_public.sh`

## 2. Web explorer (rubric: solution 25, results 35, transparency 15)

Tiers follow `DESIGN.md` section 9.

### W1. Must: hero and signature
- **Given** the view of `QU1001`.
- **When** the page loads.
- **Then** 26 pendant cords hang with their recorded colors, a hovered cord shows its value (null shows "unknown", never 0), and the signature chapter shows the six group sums 360, 440, 240, 180, 40, 120 and the blocks 2,000 and 1,880.
- **Check:** `npm --prefix web run build` exits 0, then an automated browser run at 1440 px asserts the 26 cords and the six sums.

### W2. Must: chance chapter with real output
- **Given** a view with a `null` block.
- **When** the chance chapter is shown.
- **Then** the histogram is drawn from `null.bins`, the observed value and `p_bh` are shown, and any view with `placeholder: true` is labeled PLACEHOLDER on screen.
- **Check:** automated browser run: histogram bar count equals `bins.length`; the placeholder label is present for `PLACEHOLDER-*` ids.

### W3. Must: clean and responsive
- **Given** widths 375, 768 and 1440 px.
- **When** the page is loaded and scrolled to the end.
- **Then** there is no horizontal page scroll, no console error, and a 16 px side gutter.
- **Check:** automated browser run at the three widths that fails on any console error or on `scrollWidth > innerWidth`.

### W4. Should: the five, the sixth and the baskets
- **Given** the candidate list and the corpus counts.
- **When** the candidates and corpus chapters are shown.
- **Then** the five are ranked with the score components as visible bars, the sixth is shown apart with what left it out, and not-evaluable records are shown with their reason.
- **Check:** automated browser run: five ranked items, one sixth item, and the not-evaluable count equals the summary's.

### W5. Should: search and reduced motion
- **Given** a search term (a QU or KH code) and the system setting "reduce motion".
- **When** the term is entered and the page is reloaded.
- **Then** the matching khipu opens, and with reduced motion on, cords render still with no physics or shuffle animation.
- **Check:** automated browser run with `prefers-reduced-motion: reduce` emulated.

### W6. Static and pinned
- **Given** the built site.
- **When** its files are inspected.
- **Then** it is static, has no unpinned third-party scripts, and carries a content security policy.
- **Check:** `npm --prefix web run build` plus `sh scripts/check_public.sh`, and a grep of `web/dist/index.html` for external script sources.

## 3. Device (rubric: Should tier in `DESIGN.md`; optional for the pitch)

### D1. Builds from the repository
- **Given** the sources and the build notes in `hardware/`.
- **When** the build command in `hardware/BUILD_LOG.md` is run.
- **Then** it compiles without errors and the pinout in `hardware/PINOUT.md` matches the code.
- **Check:** the compile command recorded in `hardware/BUILD_LOG.md` exits 0.

### D2. Shows real data
- **Given** a view file sent over serial by the bridge.
- **When** the device is in its candidate state.
- **Then** it shows the same ranked candidate, score components and sums as the web for that file.
- **Check:** manual on the device with a recorded clip; the bridge's parse of every view passes `python contracts/validate.py`.

### D3. Nothing sensitive in the firmware
- **Given** the committed firmware.
- **When** the public-repository check runs.
- **Then** it exits 0: no network credentials, no binary images.
- **Check:** `sh scripts/check_public.sh`

## 4. README and transparency (rubric: 15)

### R1. Required content
- **Given** the README.
- **When** it is read from the top.
- **Then** it states the question and the declared level (main and secondary), the Status table, how to reproduce, the corpus usage (which records, how filtered, what came out), the AI-use declaration with where it was used, the limits, and the sentence that a match is a compatible structure and not a translation.
- **Check:** `grep -c -i -E "^## (Status|How to run|Corpus usage|AI use|Limits)" README.md` returns 5.

### R2. Preregistration precedes results
- **Given** the history of `PREREGISTRO.md`.
- **When** its first commit time is compared with the first commit that writes a corpus result.
- **Then** the preregistration commit is earlier and the file has no edit above its Amendments section.
- **Check:** `git log --format=%cI --diff-filter=A -- PREREGISTRO.md` against the first commit touching the pipeline output.

### R3. Every command in the README runs
- **Given** a clean clone.
- **When** each command in "How to run" is executed in order.
- **Then** each exits 0.
- **Check:** run each command from a fresh clone; at present `python contracts/validate.py` ends with `RESULT: PASS`.

### R4. Public and clean
- **Given** the repository on the public host.
- **When** it is opened from a private browser window and checked.
- **Then** it opens without login, has the MIT license, and the public-repository check exits 0.
- **Check:** `sh scripts/check_public.sh` and a manual open of the URL.

## 5. Ethnohistorical coherence (rubric: 25)

### E1. The limits are written
- **Given** the README and the slides' limits section.
- **When** they are read.
- **Then** they state that the model is a modern reconstruction that reordered cords, that spacing is reported and not gated, that the two color readings differ between sources, and that the 2,000 against 1,880 asymmetry is kept as recorded.
- **Check:** `grep -c -i -E "reconstruction|spacing|inverted|1,880" README.md` returns at least 4.
