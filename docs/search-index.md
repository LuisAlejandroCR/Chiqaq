<!--
  search-index.md: how web/public/data/search-index.json is built and verified (commands, entry kinds, sources).
  Distinct from docs/specs/acceptance.md (acceptance of the whole delivery) and docs/deploy.md (hosting only).
-->
# Search index

`web/public/data/search-index.json` is the only file the in-browser search reads. It is derived from the published
views (`web/public/data/*.json`) and from `pipeline/sources/external.json`; it needs no raw dataset. The format is
`contracts/search_index.schema.json`.

## Commands

```sh
python -m pipeline.search_index [--date YYYY-MM-DD]   # rebuild the index (figures are copied from the views)
python -m pipeline.verify_search --offline            # every figure equals its view; local links exist; RESULT: PASS|FAIL
python -m pipeline.verify_search                      # same, plus every external URL answers HTTP 2xx/3xx
```

`npm run build` runs the offline check first (`prebuild` in `web/package.json`; it needs Python 3 on the build
machine, uses the standard library only, and falls back from `python` to `python3`). The online check depends on
third-party hosts, so it is a pre-submission check, not a build step.

## Entry kinds

| `type` | What | Origin of the figures |
|---|---|---|
| `khipu` | One khipu (QU, optional KH): status, `p`, `p_bh`, reason per segmentation, `contrast` list | `QU*.S1/S2.json`, or `corpus.json` `lowest_p` |
| `finding` | Corpus result per segmentation: baskets, reasons, `p_global`, survivors | `corpus.json` |
| `source` | External source cited: name, URL, license, consulted date | `pipeline/sources/external.json` |

Every entry has `fuente` (text `{en, es}`), `url` and `consultado`. `contrast` items are `null` (p against the null), `erratum`
(link to `PREREGISTRO.md#errata`) or `external` (a source; `relation` is `origin` or `differs`). Texts are in
English and Spanish; figures use the decimal point in both. The control's `null` items state that the BH-adjusted p does not apply (outside the BH family) instead of showing it.

## External sources

Only metadata is stored (name, title, URL, license, consulted date). A source enters `sources` only when its license
is declared and reusable; the rest stay in `excluded` with the reason. Updating `external.json` and re-running the
online check is a manual step.
