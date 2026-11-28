<!-- README.md: what Chiqaq is, its project status and how to run what exists today.
     It does not hold the rule (PREREGISTRO.md), the visual design (DESIGN.md) or the
     acceptance criteria (docs/specs/). -->

# Chiqaq

*Chiqaq* (Quechua, "true"). A project for the Global Quipu Hackathon 2026.

**Question:** do archaeological khipus in the official corpus show the structure of the Huánuco 1549
record (two blocks, six local categories, values in units of 40), and is that more than chance?

## Status

| Part | State |
|---|---|
| Visual and motion design ([DESIGN.md](DESIGN.md)) | ✅ first version |
| `PREREGISTRO.md` (the rule, written before looking at the corpus) | ✅ on branch |
| Data contract and fixtures (`contracts/`) | ✅ on branch |
| Acceptance specs (`docs/specs/`) | ✅ on branch |
| Analysis pipeline (download → rule → ranking → null) | ⏳ |
| Web explorer | ⏳ |
| ESP32-S3 "light khipu" | ⏳ |

## Data

The corpus is **not** stored in this repo. A script will download it from the official event URL and
check its hash. `data/`, `*.sqlite`, `*.csv` and `*.zip` are git-ignored.

## How to run

Only the data contract exists so far. Requires Python 3.

```sh
pip install -r requirements.txt
python contracts/validate.py          # every valid fixture accepted, every invalid one rejected
python contracts/validate.py FILE...  # validate specific view files
```

The expected last line is `RESULT: PASS`. The pipeline and web commands will be added with those parts.

## AI use

This project uses AI assistants (Claude Code) for research, design drafts and code. Every module
will be listed here with what was AI-assisted, and the team can explain and change each one live.

## License

[MIT](LICENSE)
