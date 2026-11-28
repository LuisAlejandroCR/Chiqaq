<!--
  pr-history.md: log of the pull requests opened before the repository history was rewritten.
  Distinct from README.md (project overview) and PREREGISTRO.md (the rule): this file only records review history.
-->
# Pull request history

The repository history was rewritten on 2026-11-28 to normalize author emails and drop attribution trailers before
the repository went public. File contents and commit dates are unchanged. The pull requests below were reviewed in
the previous repository; each merged one is still visible in this history as its `Merge pull request #N` commit.

| # | Title | Branch → base | Opened (UTC) | Merged (UTC) | Merge commit |
|---|---|---|---|---|---|
| 1 | chore: public-repo check script and CI | `seguridad/baseline` → `main` | 2026-11-28 04:24 | 2026-11-28 04:44 | `f8acf44` |
| 2 | feat: integrate contract, preregistration, analysis, web and firmware | `producto/seam` → `main` | 2026-11-28 04:26 | 2026-11-28 13:18 | `b76e84d` |
| 3 | test: contract tests (unit, invariant, fuzz) | `qa/contract-tests` → `producto/seam` | 2026-11-28 04:51 | 2026-11-28 07:09 | `4ce1739` |
| 4 | ci: hardened CI workflow and Cloudflare Pages headers | `seguridad/ci-cd` → `main` | 2026-11-28 04:52 | closed | — |
| 5 | docs: acceptance specs and contract notes | `producto/specs` → `producto/seam` | 2026-11-28 04:53 | 2026-11-28 06:12 | `e3214a4` |
| 6 | feat: pipeline de descarga, regla y exportación | `dev/pipeline` → `producto/seam` | 2026-11-28 04:56 | 2026-11-28 07:03 | `fb1698b` |
| 7 | feat(web): explorer with hero, signature and chance chapters | `ui/explorer` → `producto/seam` | 2026-11-28 05:06 | 2026-11-28 07:00 | `b0ea65e` |
| 8 | docs: update status, deployment target and negative-control note | `docs/estado` → `producto/seam` | 2026-11-28 05:35 | 2026-11-28 06:17 | `9b7c0a9` |
| 9 | docs: amendments for the negative control result and frozen sensitivity analysis | `producto/enmienda` → `producto/seam` | 2026-11-28 05:35 | 2026-11-28 06:13 | `95af4d1` |
| 10 | feat(web): ui round 2, entrance choreography, chapter 5, empty states and social assets | `ui/vuelta-2` → `ui/explorer` | 2026-11-28 05:37 | 2026-11-28 07:00 | `5f45981` |
| 11 | feat: firmware del quipu de luz (ESP32-S3 + LovyanGFX) | `dev/firmware` → `producto/seam` | 2026-11-28 05:38 | 2026-11-28 07:08 | `cac1d66` |
| 12 | feat(web): scroll that transforms the khipu (vuelta 3) | `ui/vuelta-3` → `ui/vuelta-2` | 2026-11-28 06:22 | 2026-11-28 06:58 | `e54d67b` |
| 13 | feat: primary analysis (score, null, BH, global test) and Amendment 2 sensitivity | `dev/analisis` → `dev/pipeline` | 2026-11-28 06:25 | 2026-11-28 07:01 | `6ed5355` |
| 14 | docs: erratum 1 on the negative control and spec B4 | `producto/errata` → `producto/seam` | 2026-11-28 06:35 | 2026-11-28 07:04 | `f72acc4` |
| 15 | docs: amendment 3 with bounds, selection audit, holdout and digitization plan | `producto/enmienda-3` → `producto/seam` | 2026-11-28 12:43 | 2026-11-28 12:55 | `4c2374b` |
| 16 | test: drop xfail duplicates already asserted by registered-count tests | `qa/xfail-cleanup` → `producto/seam` | 2026-11-28 12:45 | 2026-11-28 12:55 | `f75f53b` |
| 17 | chore: merge main into producto/seam to resolve gitignore conflict | `seguridad/main-sync` → `producto/seam` | 2026-11-28 12:45 | 2026-11-28 12:54 | `7ebbc4f` |
| 18 | ci: Cloudflare Pages headers, CI and guards on the integration branch | `seguridad/cloudflare-seam` → `producto/seam` | 2026-11-28 12:49 | 2026-11-28 13:08 | `e1a53b5` |
| 19 | feat(web): connect chapters 3-5 to the real run, with an honest empty ranking | `ui/datos-reales` → `seguridad/cloudflare-seam` | 2026-11-28 13:02 | 2026-11-28 13:09 | `c97d5f7` |
| 20 | feat(web): bring real-data chapters 3-5 into the integration branch | `ui/datos-reales` → `producto/seam` | 2026-11-28 13:12 | 2026-11-28 13:17 | `83db82e` |
| 21 | feat: pantalla vertical 240x320 | `dev/firmware-vertical` → `producto/seam` | 2026-11-28 13:26 | open | — |
| 22 | docs: README con citas, resultados y límites | `docs/readme-citations` → `main` | 2026-11-28 13:47 | open | — |
| 23 | feat(search): add search index, schema and deterministic verifier | `dev/search-index` → `main` | 2026-11-28 13:59 | open | — |
