# Chiqaq

*Chiqaq* (Quechua, "true"). A project for the Global Quipu Hackathon 2026.

**Question:** do archaeological khipus in the official corpus show the structure of the Huánuco 1549
record (two blocks, six local categories, values in units of 40), and is that more than chance?

## Status

| Part | State |
|---|---|
| Visual and motion design ([DESIGN.md](DESIGN.md)) | ✅ first version |
| `PREREGISTRO.md` (the rule, written before looking at the corpus) | ✅ committed; a dated amendment is in progress (see below) |
| Data contract and fixtures (`contracts/`, run `python contracts/validate.py`) | ✅ |
| Analysis pipeline: download, load, rule, export | ✅ in review (pull request open) |
| Ranking, null distribution and sensitivity analysis | ⏳ |
| Web explorer | ⏳ first chapters in review |
| ESP32-S3 "light khipu" | ⏳ |

### Result so far (not interpreted)

The preregistered rule, run over the 605 records of the Medium corpus, classifies **0 as compatible**
with the Huánuco signature (455 not compatible, 150 not evaluable). The positive control (QU1001) is
compatible, as required.

The preregistered negative control did **not** pass: 10.7 % (S1) and 10.8 % (S2) of 1,000
permutations of QU1001 are classed as compatible, against a threshold of at most 1 %. The rule is
therefore not specific enough to be read on its own. This is handled with a dated amendment: see
`PREREGISTRO.md`, Amendments. The original text above the amendments is left unedited.

## Deployment

The web explorer is static and is deployed on **Cloudflare Pages**. Security headers, including a
strict Content-Security-Policy, are served from `web/public/_headers`. GitHub Pages is not used.

## Data

The corpus is **not** stored in this repo. A script will download it from the official event URL and
check its hash. `data/`, `*.sqlite`, `*.csv` and `*.zip` are git-ignored.

## How to run

Coming with the first pipeline commit.

## AI use

This project uses AI assistants (Claude Code) for research, design drafts and code. Every module
will be listed here with what was AI-assisted, and the team can explain and change each one live.

## License

[MIT](LICENSE)
