<!-- DESIGN.md: the visual and motion system for Chiqaq (web explorer + ESP32-S3 "light khipu").
     An agent reads this before writing any UI or firmware drawing code. It defines the concept,
     the tokens, the motion rules and the screens. It does not define the analysis method
     (that lives in PREREGISTRO.md) and never contains results. -->

# Chiqaq: design system

**Chiqaq** (Quechua, "true") asks one question: *does the Huánuco 1549 signature appear in the
corpus more often than chance would allow?* The design has one job: **make that evidence a thing
you walk along, not a table you read.** Research is not boring; it is a cord you can pull.

## 0. The rules that are not negotiable

1. **Motion carries meaning, never decoration.** Every animation answers "what does this tell me
   about the data?" If the answer is "nothing", it goes. (Cords sway = this is a physical object.
   Cords shuffle = this is chance. A knot tightens = a value is confirmed.)
2. **The data colors belong to the data.** Ascher colors (from `catalogo_colores` RGB) are only used
   to paint cords. UI chrome uses the tokens below, never a cord color.
3. **Empty is not zero.** A cord with no value is drawn **dotted** and never animates a count. A
   not-evaluable khipu is shown, greyed, with its reason. Hiding it costs transparency points.
4. **An animated number always lands on the real value.** Hidden tab, reduced motion or a screenshot
   mid-tween: show the final value. Never show a tween as data.
5. **No invented results on screen.** Before the pipeline runs, the only real khipu we draw is the
   public model QU1001 (Huánuco). Anything else is labeled `PLACEHOLDER`, in the UI itself.
6. **`prefers-reduced-motion` gets a complete, still version**: same information, no physics.
7. Every text pair passes **WCAG AA (≥ 4.5:1)**; ratios were computed (§2), not guessed.
8. Analysis first. Design never blocks the pipeline: screens read a JSON contract (§7) and can be
   built against QU1001 while the corpus runs.

**Dials** (taste-skill): `DESIGN_VARIANCE 7` · `MOTION_INTENSITY 8` · `VISUAL_DENSITY 4`.
**Voice** (impeccable): *bold in motion, restrained in color.* Editorial, like a museum label that
moves.

## 1. The concept: the page is a khipu

The whole experience is built on one metaphor taken from the object itself:

- **The primary cord is the timeline of the research.** It runs across the top of the page. As you
  scroll, you travel along it, and each chapter is a group of pendant cords hanging from it.
- **Each method step is a knot.** Preregister → segment → search → rank → null → read. The progress
  indicator is literally a cord with knots tied as you pass them.
- **Pendant cords are physical.** They are simulated with Verlet integration (points + distance
  constraints), hang with gravity, sway with a faint wind, and react to the cursor or finger
  (brush them and they swing). This is the "cuerditas moviéndose" moment, and it is the first
  thing the jury sees.
- **Knots are real values**, drawn with the Locke decimal system: single knots for tens, hundreds
  and thousands at their place along the cord, a long knot for units 2–9, a figure-eight for 1.
  Hover a cord and the number appears beside the knots; this teaches how to read a khipu in two
  seconds without a paragraph of text.

## 2. Tokens

### Color (UI)

Named after materials of the object: raw cotton, cochineal dye, undyed camelid, river stone.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F4EEE3` raw cotton | `#15110E` night | Page background |
| `--surface` | `#FBF8F2` | `#1F1A16` | Cards, the reading panel |
| `--ink` | `#1F1A16` | `#F1EADF` | Main text |
| `--ink-muted` | `#5E554B` | `#A89C8D` | Secondary text, axis labels |
| `--signal` | `#A3203A` cochineal | `#EE7A8E` | **The real order / the observed value.** Only ever means "what the khipu actually says" |
| `--chance` | `#4F6070` river stone | `#9AAAB9` | **The shuffled order / the null.** Only ever means "what chance produces" |
| `--gold` | `#7F5A0F` | `#D9A94A` | Sums that match the model (2,000 · 360 · 440 …), rank numbers; accent of chapter 1 |
| `--indigo` | `#33449A` indigo dye | `#A9B7F4` | Accent of chapter 2 (the seal). Never a data meaning |
| `--ochre` | `#97470F` ochre earth | `#EBA566` | Accent of chapter 3 (the corpus). Never a data meaning |
| `--chillca` | `#2C6636` chillca green | `#93CD9B` | Accent of chapter 5 (the five). Never a data meaning |
| `--line` | `#D9CFBF` | `#3A322B` | Hairlines, the primary cord when idle (non-text) |

**Accents and washes (vuelta 3).** The base is unchanged (cotton, cochineal, river stone). Three accents come from real Andean dyes (indigo, ochre earth, chillca)
and give each chapter its own atmosphere: a pastel **wash** (`--w1`..`--w5`, one per chapter) that crossfades behind the page as chapters pass, plus
an accent for the eyebrow, the chapter rule, the progress knot and the card borders. Accents are **decoration of place, not data**: red stays "observed",
grey-blue stays "chance", gold stays "sum", and no accent ever colors a cord (rule 2).

| Chapter | Accent | Wash (light / dark) |
|---|---|---|
| 0 Hero | `--signal` | `--bg` (no wash) |
| 1 The signature | `--gold` | `--w1` `#F3EBD3` / `#1F190F` |
| 2 Sealed before looking | `--indigo` | `--w2` `#E7E9F3` / `#171A2B` |
| 3 The corpus | `--ochre` | `--w3` `#F4E4D7` / `#251710` |
| 4 Chance | `--chance` | `--w4` `#E3E9EE` / `#121A21` |
| 5 The five | `--chillca` | `--w5` `#E4EDDF` / `#131D15` |

The **signal vs chance** pair is the core of the story: red is truth, grey-blue is the shuffle. A
viewer should learn that pairing in the first chart and never see it broken.

**Computed contrast (WCAG):**

| Ink | on light `--bg` | on light `--surface` | on dark `--bg` | on dark `--surface` |
|---|---|---|---|---|
| `--ink` | 14.94 | 16.27 | 15.71 | 14.43 |
| `--ink-muted` | 6.32 | 6.89 | 6.98 | 6.41 |
| `--signal` | 6.44 | 7.01 | 6.98 | 6.41 |
| `--chance` | 5.61 | 6.12 | 7.89 | 7.25 |
| `--gold` | 5.39 | 5.88 | 8.69 | 7.99 |

The table above is the base (`--gold` was darkened from `#8A6416` to `#7F5A0F` so it also passes on every wash). Every ink pair on every background,
**computed** (WCAG 2.x relative luminance; lowest value 5.02:1, all ≥ 4.5:1):

Light theme

| Ink | `--bg` | `--surface` | `--w1` | `--w2` | `--w3` | `--w4` | `--w5` |
|---|---|---|---|---|---|---|---|
| `--ink` | 14.94 | 16.27 | 14.48 | 14.25 | 13.90 | 14.09 | 14.35 |
| `--ink-muted` | 6.32 | 6.89 | 6.13 | 6.03 | 5.88 | 5.96 | 6.08 |
| `--signal` | 6.44 | 7.01 | 6.24 | 6.14 | 5.99 | 6.07 | 6.19 |
| `--chance` | 5.61 | 6.12 | 5.44 | 5.35 | 5.22 | 5.30 | 5.40 |
| `--gold` | 5.39 | 5.88 | 5.23 | 5.14 | 5.02 | 5.09 | 5.18 |
| `--indigo` | 7.47 | 8.14 | 7.24 | 7.13 | 6.95 | 7.05 | 7.18 |
| `--ochre` | 5.64 | 6.14 | 5.47 | 5.38 | 5.25 | 5.32 | 5.42 |
| `--chillca` | 5.94 | 6.47 | 5.76 | 5.67 | 5.53 | 5.60 | 5.71 |

Dark theme

| Ink | `--bg` | `--surface` | `--w1` | `--w2` | `--w3` | `--w4` | `--w5` |
|---|---|---|---|---|---|---|---|
| `--ink` | 15.71 | 14.43 | 14.59 | 14.42 | 14.54 | 14.70 | 14.47 |
| `--ink-muted` | 6.98 | 6.41 | 6.48 | 6.40 | 6.46 | 6.53 | 6.43 |
| `--signal` | 6.98 | 6.41 | 6.49 | 6.41 | 6.46 | 6.53 | 6.43 |
| `--chance` | 7.89 | 7.25 | 7.33 | 7.24 | 7.30 | 7.38 | 7.27 |
| `--gold` | 8.69 | 7.99 | 8.08 | 7.98 | 8.05 | 8.13 | 8.01 |
| `--indigo` | 9.63 | 8.84 | 8.94 | 8.83 | 8.91 | 9.01 | 8.87 |
| `--ochre` | 9.04 | 8.30 | 8.39 | 8.29 | 8.36 | 8.45 | 8.32 |
| `--chillca` | 10.23 | 9.40 | 9.51 | 9.39 | 9.47 | 9.58 | 9.43 |

`--gold` and `--ochre` on light stay at ≥ 5:1 on every wash, so they may be used for small captions.

### Color (data)

- Cord colors come from `catalogo_colores` (Ascher code → RGB), recoded per khipu as A, B, C… for
  the comparison, but **painted with the real RGB**.
- Very light cords (W, white) get a 1 px `--line` outline on the light theme so they don't vanish.
- Dark cords (AB, brown, 3.36:1 on the device's black) get a 1 px light outline on the ESP32.
- Multi-color cords (`YB:W`, barber pole) are drawn as alternating segments, never averaged.

### Typography (Google Fonts)

| Role | Family | Notes |
|---|---|---|
| Display / chapter titles | **Fraunces** (variable, opsz + SOFT axes) | Warm, slightly hand-made serif: reads "research" without reading "academic PDF" |
| Body | **Newsreader** or Source Serif 4 | 18 px / 1.6, max 68 ch |
| Numbers, codes, axes | **JetBrains Mono** | `font-variant-numeric: tabular-nums`; every QU/KH code and every sum |

Scale (rem, ratio 1.25): 0.8 · 1 · 1.25 · 1.563 · 1.953 · 2.441 · 3.815 (hero only).

### Warm layer (vuelta 4): Andean purple, rounded cards

Adopted with the "Challenge 1" block (`web/src/reto.css`). Purple is **chrome only** (primary buttons, the selected tab, the
current journey step, the challenge header); it never paints a cord and never means data. Cards and controls are rounded
(`--r-card` 18 px, `--r-ctl` 12 px, pills 999 px); this replaces the 2 px radius below. Still no drop shadows.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--purple` | `#4A2A63` | `#5D3B7D` | Fill of primary buttons, selected tab, challenge header |
| `--on-purple` | `#FFFFFF` | `#FFFFFF` | Text on `--purple` (11.65 light, 8.80 dark) |
| `--purple-ink` | `#4A2A63` | `#CDB2EA` | Purple text and links (light: 10.09 on `--bg`, 9.41 on `--purple-soft`; dark: 9.97 on `--bg`, 8.18 on `--purple-soft`) |
| `--purple-soft` | `#EDE4F1` | `#2A2133` | Callouts, goal box, hint pill (`--ink` 13.94 / 12.89, `--ink-muted` 5.90 / 5.72) |
| `--card` | `#FFFAF2` | `#1F1A16` | Challenge cards (`--gold` 5.99 on light `--card`) |

**One palette for the page.** The chapter washes `--w1`..`--w5` move to cream, gold and lilac tints; the chapter accents
`--indigo` and `--chillca` become the purple ink; the dark theme moves to an aubergine night (`--bg #17121B`, `--surface
#211A26`, `--line #3B3142`). Lowest computed contrast of every ink on every background: light 5.03:1 (`--gold` on `--w1`),
dark 5.72:1 (`--ink-muted` on `--purple-soft`). Chapter kickers use the challenge style (gold serif), buttons and the pressed
Real/Shuffled toggle use the purple. Data colors keep their meaning.

**The guide.** The illustrated guide comes from the project's own challenge mockup, cut out of its background in two layers:
`web/public/guia-base.png` (body) and `web/public/guia-hand.png` (the raised hand). Publishing it was a project decision on
2026-11-28. It is decorative (`alt=""`): her words are in the rail bubble, which names the current step and says one line
about it. Motion: a slow breath and sway, and a short wave of the hand around the wrist each time the step changes; with
`prefers-reduced-motion` she is still.

**Challenge 1 layout.** Three columns at ≥ 1181 px (journey rail 272 px, fixed on the left for the whole page and following the scroll · tabs · challenge panel ≤ 500 px), rail across the
top with two columns below at 821–1180 px, one column at ≤ 820 px. The journey maps the five steps to what exists:
Learn → the challenge, Explore → chapters 0–1, Solve → chapters 2–4, Share → chapter 5, Go further → the corpus search.
The History tab lists only milestones whose reference was checked against a DOI record or a publisher page.

### Space, radius, depth

- Spacing scale (px): 4 · 8 · 12 · 16 · 24 · 32 · 48 · 72 · 120. Chapters breathe at 120.
- Radius: 2 px (cards are labels, not bubbles). Pills: none.
- Depth: **no drop shadows.** Depth comes from the cords themselves (subtle parallax between
  pendant layers). One exception: the reading panel gets a 1 px `--line` border.

### Motion tokens

| Token | Value | Use |
|---|---|---|
| `--t-fast` | 140 ms | Hover, focus, tooltips |
| `--t-base` | 320 ms | Panel open, chart axis changes |
| `--t-slow` | 900 ms | Chapter transitions, sum count-up |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | Things arriving |
| `--ease-io` | `cubic-bezier(.65,0,.35,1)` | Things rearranging (groups opening) |
| Physics | gravity 0.35 px/frame², damping 0.985, 3 constraint passes, wind = low-freq noise ±0.04 | All cords, web and device |

Physics is the only thing allowed to run continuously. It pauses when off-screen
(`IntersectionObserver`) and when the tab is hidden.

## 3. The journey (web), chapter by chapter

One long scroll page, with a fixed "primary cord" progress bar on top. Each chapter has one
sentence, one picture and one interaction. No chapter needs the previous one to make sense (the
jury may jump).

| # | Chapter | What you see | The moving moment | What it proves |
|---|---|---|---|---|
| 0 | **Hero: "A record that hangs"** | QU1001 (Huánuco) full-width: 26 pendant cords with real colors, swaying | Cords drop from the primary cord on load and settle; the cursor brushes them; hover reads a value | This is a real object with real numbers |
| 1 | **The signature** | The same khipu; the model's structure appears on top | Gaps open between S1 groups (spatial); color runs light up as S2 groups; under each group a `--gold` sum counts up: 360 · 440 · 240 · 180 · 40 · 120; state block 2,000 vs local 1,880 | What "looking like Huánuco" means, before we search |
| 2 | **Sealed before looking** | A paper-like card with the commit hash and timestamp of `PREREGISTRO.md`, and one honest line: *Amended on <date> after the negative control failed — see PREREGISTRO.md, Amendments* (`PLACEHOLDER` if the amendment commit is not reachable) | The strands of the khipu converge and the card's knot ties as they arrive; a knot is tied on the progress cord | We decided the rule before looking, and we say when we changed it |
| 3 | **The corpus** | ~600 khipus as a field of thin threads | Threads fall into three baskets: compatible · not compatible · **not evaluable (with reason)**; counts land on real values | We looked at everything and show what we couldn't read |
| 4 | **Chance** (the signature moment) | One candidate's cords | The cords physically **shuffle** inside their khipu; each shuffle drops one grey-blue bead into a histogram below; after ~200 visible shuffles it fast-forwards to 1,000; the real value lands as one red knot on the right tail, with its p-value (BH-corrected) | "This is what chance looks like, and this is where the real khipu falls" |
| 5 | **The five** | Five candidates hanging side by side, ranked, plus the **6th** a little apart | Click one: it slides into the reading panel, groups and sums marked, components of the score as visible bars (sum · structure · color · round values) | Concrete khipus an archaeologist can go and look at, and why #6 didn't make it |
| 6 | **What we don't claim** | Plain text, still cords | Nothing moves. On purpose | A match is a compatible structure, not a translation |
| 7 | **The object** | Video loop of the ESP32 light khipu | — | The same evidence, held in a hand |
| 8 | **Reproduce it** | One command, the repo, the AI declaration | Copy button | Transparency (15 pts) |

**Chapter 5 with an empty ranking.** When the run leaves no compatible khipu, there is nothing to rank and the chapter says so instead of showing
candidates: three real totals (`0 of N` evaluable pass the gate, survivors of BH, `p_global`), five empty places drawn as dotted pendants (no
cards, no `PLACEHOLDER` tiles), and two labeled references that are never candidates: the control (QU1001, drawn from its own view, opens in the
reading panel, outside the BH family) and the lowest-p record of the corpus (data only, "not a finding"). Chapter 3 reads its counts from
`data/corpus.json` and chapter 4 draws the control's real null; when `data/index.json` is absent the page falls back to the labeled fixtures.

### Scroll choreography (vuelta 3): one khipu, six forms

The page is not a stack of sections that fade in; **the khipu travels with the scroll.** A fixed canvas (the *spine*) keeps the 26 cords of QU1001 on screen
between chapters and reshapes them. Every motion is **scroll-linked** (a function of scroll position, so it plays backwards too), not triggered on entry.

| Scroll position | What the cords do | Meaning |
|---|---|---|
| Hero (pinned, ~0.8 screens) | Cords leave their even spacing and gather into the 6 spatial groups, the caption lifts away | "Looking like Huánuco" starts with grouping |
| Entering chapter 1 | Cords lower into the six groups with their gaps; inside the pinned stage, scroll picks the stage: groups → color runs → the two blocks | The signature is read before anything is searched |
| Entering chapter 2 | Cords converge into a braid and the card's knot ties | Sealed: the rule is closed before looking |
| Entering chapter 3 | Each cord multiplies into thin threads that fan out into the thread field, then condense into the real threads of the page | One record becomes a corpus (decorative; the counts are the real ones) |
| Entering chapter 4 | Cords cross over each other (the shuffle) and land in the chance khipu | This is what shuffling does |
| Entering chapter 5 | Cords split into five bundles plus one apart and hang from the cards, which swing in (damped oscillation of the scroll) and settle | Five candidates and a sixth |

Supporting motion: the chapter washes crossfade (opacity only); the **progress cord** fills continuously, ties a knot per chapter with a small overshoot,
sags and swings with scroll speed; a **count** that lands on its real value closes a knot beside it; a **hover or tap on a cord** makes it vibrate and
shows its value; picking a card **flies** its khipu into the reading panel; the score bars grow with the scroll (and stay empty while the view is a
placeholder). Only `transform` and `opacity` change per frame (canvas for cords); the engine runs one `requestAnimationFrame` with a read phase and a write
phase. CSS `animation-timeline: view()` is used for the chapter-title wipe where supported; the JS engine covers every other effect.

### Interaction details

- **Brush** (pointer move) applies a small impulse to the nearest cord points. **Drag** a cord to
  pull it; release and it swings back. On touch, same with a finger.
- **Hover/focus a cord** → tooltip in JetBrains Mono: `cord 13 · AB · 240 · group L3`. Every cord is
  also reachable by keyboard (arrow keys move along the primary cord), with an `aria-label` that says
  the same text. The canvas has a parallel hidden list for screen readers.
- **Search bar** (the "buscador visual"): type a QU or KH code, the page scrolls to chapter 5 and
  draws that khipu with the signature overlay, or says plainly why it is not evaluable.
- **Toggle "real / shuffled"** on any khipu: the cords swap places with `--ease-io`, colors stay
  with their cords. This is the null made tactile.

### Reduced motion

Static drawing of every khipu (cords straight, no sway), groups and sums shown at once, histogram
drawn complete. Nothing is lost except the physics. **No scroll-linked motion at all:** no spine, no washes,
no pinned scenes (the page scrolls as plain content), no swinging cards, bars drawn at their final length; the progress
cord still fills and shows its knots, without sag.

## 4. The device: the light khipu (ESP32-S3)

Hardware: ESP32-S3 DevKitC (8 MB PSRAM), ILI9341 2.8" 320×240 SPI panel driven in ILI9342 mode
(color inversion on, 20 MHz SPI over jumper wires), one button, MAX98357A + speaker. Landscape
320×240. Firmware is **new, written during the event**; pinout and panel constants go in
`hardware/PINOUT.md`.

### Layout (320×240)

```
┌────────────────────────────────────────────┐
│ ① QU0000 · KH0000            rank 1/5    │  20 px header, JetBrains-like bitmap font
│━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━│  primary cord, --line
│ │ │ │ │  │ │ │ │ │ │  │ │ │ │ │ │ │      │
│ │ │ ┊ │  │ │ │ │ │ │  │ │ ┊ │ │ │ │      │  pendant cords: 150 px tall, real RGB,
│ │ │ ┊ │  │ │ │ │ │ │  │ │ ┊ │ │ │ │      │  knots as dots, empty = dotted
│ ▔▔▔▔▔▔▔  ▔▔▔▔▔▔▔▔▔▔▔  ▔▔▔▔▔▔▔▔▔▔▔         │  group underline, --gold
│  360       440           240                │  sums, count up
│ real ■■■■■■■■■■■■■■■■│ p = 0.003            │  40 px footer: mini null histogram
└────────────────────────────────────────────┘
```

Background is near-black `#0E0B09` (cords read best on dark; all inks ≥ 7:1 on it).

### Device states and their motion

| State | Trigger | Motion | Sound |
|---|---|---|---|
| **Boot** | Power on | The primary cord draws left → right, then cords drop one by one and bounce on their constraints | One soft tone when the last cord settles (amp needs time to wake: never rely on the first sound) |
| **Idle** | No input 4 s | Gentle sway from a noise "wind"; every ~8 s one cord is plucked and swings | — |
| **Next candidate** | Short press | A "tug": the whole khipu lifts 6 px and swings; current cords fall off the bottom, the next khipu's cords drop in from the primary cord | Short rising tone |
| **Read** | Settled after a change | Group underlines draw in; sums count up to the real value | — |
| **Chance** | Long press (0.8 s) | Cords swap places in quick shuffles; each shuffle adds a grey-blue column to the footer histogram; the real value is a red tick | Soft ticks per shuffle, one clear tone for the real value |
| **Not evaluable** | Candidate without enough data | Cords drawn grey and dashed, they hang still; the reason in text | One low tone |
| **No link** | No data from the laptop | Primary cord only, slowly pulsing; "waiting for data" | — |

Optional "pluck" sonification: each cord, when plucked, sounds a note of a **pentatonic** scale
mapped to its group. Pre-generated tones, never network TTS.

### Rendering budget (why it can look smooth)

- Physics is cheap: ~30 cords × 12 points × 3 passes ≈ 1,100 constraint solves per frame; trivial for
  the S3's FPU at 240 MHz.
- The bottleneck is SPI: a full 320×240×16-bit frame is 1.23 Mbit → **~61 ms at 20 MHz (~16 fps)**.
  So we never push the full frame:
  - The header and footer are static sprites, redrawn only when they change.
  - Only the **cord region** (320×170 ≈ 43 ms) is a PSRAM sprite pushed with DMA; the next frame is
    computed into a second sprite while the first is transferring (double buffer).
  - Target 22–25 fps in the cord region. If wires allow 40 MHz cleanly, more; **measure it** with a
    serial fps print, do not assume.
- Cords are drawn as 2 px anti-aliased polylines (LovyanGFX `drawWideLine`/`drawLine` on a sprite).

### Data to the device

The laptop sends the already-computed view over serial (JSON, one message per candidate): codes,
cord colors (RGB565), values (or `null`), group cuts, sums, null histogram bins, the real value and
p-value. The device never holds the corpus (license §8). Same contract as the web (§7).

### Filming it (remote video clip)

Phone on a stand, light from the front, screen fills the frame, dark background behind the device.
Clip: boot → idle sway (2 s) → press → next candidate → long press → chance. 8–12 s, no narration
needed. **No flashing while recording.**

## 5. Components (web)

| Component | Spec |
|---|---|
| `KhipuCanvas` | Canvas 2D, devicePixelRatio aware, physics loop, hit-testing per cord, hidden accessible list |
| `SignatureOverlay` | SVG layer over the canvas: group brackets, `--gold` sums, S1/S2 legend |
| `NullHistogram` | SVG; beads `--chance`, real value one `--signal` knot + label; axis in mono |
| `ReadingPanel` | `--surface`, 1 px border; khipu code, the score components as horizontal bars, what's missing |
| `BasketCounter` | Three counts with labels; "not evaluable" lists its top reasons |
| `ProgressCord` | Fixed top bar, a cord with one knot per chapter, tied (filled) when passed |
| `PlaceholderBadge` | Visible tag on any view not yet fed by the pipeline |

Controls ≥ 44 px touch target. Focus ring: 2 px `--signal` offset 2 px.

## 6. Responsive

- **Desktop**: cords hang full width; reading panel to the right of the five.
- **Mobile (≥ 360 px)**: cords keep hanging **down** (gravity is the metaphor). The khipu scrolls
  horizontally inside its own frame, with a snap point per group. The five become a swipeable row.
- 16 px side gutter, no horizontal page scroll.

## 7. The data contract (shared by web and device)

```json
{
  "id": "QU1001", "kh": "KH0000", "status": "compatible | not_compatible | not_evaluable",
  "reason": null,
  "segmentation": "S2",
  "cords": [{ "order": 1, "color": "W", "rgb": [255,255,255], "value": 400, "group_s1": 1, "group_s2": 1 }],
  "groups": [{ "seg": "S2", "from": 7, "to": 10, "sum": 360 }],
  "score": { "sum": 0.0, "structure": 0.0, "color": 0.0, "round": 0.0 },
  "null": { "n": 1000, "bins": [], "observed": 0.0, "p": 0.0, "p_bh": 0.0 },
  "rank": 1, "placeholder": false
}
```

The pipeline writes `web/public/data/*.json`; the web and the serial bridge both read it. `value: null`
is never coerced to 0.

- `segmentation` is optional (`S1` or `S2`; absent means `S2`). It names the segmentation that the
  `status`, `score` and `null` of the view refer to, so one khipu yields one view per segmentation.
- `rgb` is one triple (`[r,g,b]`) or, for a multi-color cord such as `W:KB`, one triple per color
  component (`[[r,g,b],[r,g,b]]`), drawn as alternating segments and never averaged. It is `null`
  when the color is unknown.

## 8. Stack (lean, on purpose)

- **Web**: Vite + TypeScript, no framework (or Preact if state grows). Canvas 2D for cords, SVG for
  charts, scroll chapters with `IntersectionObserver` (and CSS scroll-driven animations where
  supported, with a JS fallback). No GSAP needed for physics; optional for chapter timelines.
  Static deploy to Cloudflare Pages (headers in `web/public/_headers`) so the jury can open a URL if the call drops.
- **Device**: Arduino core for ESP32 + LovyanGFX, `arduino-cli`, versions written in
  `hardware/BUILD_LOG.md`; pinout in `hardware/PINOUT.md`.

## 9. Scope tiers (the clock decides)

| Tier | Web | Device |
|---|---|---|
| **Must** (before checkpoint 3 if possible) | Hero with QU1001 physics + chapter 1 signature + chapter 4 chance with real null output | — |
| **Should** (Saturday night) | Chapters 3, 5 with the five and the 6th, search bar, reduced motion | Boot + idle sway + next candidate with real data over serial |
| **Could** | Real/shuffled toggle everywhere, mobile polish | Chance mode on device, pluck sounds |

If the analysis is late, the design shrinks; the analysis never does.

## 10. References

- Khipu Field Guide (Ashok Khosla), symbolic renderings of 600+ OKR khipus: https://www.khipufieldguide.com
- Open Khipu Repository: https://github.com/khipulab/open-khipu-repository
- Verlet rope on canvas: https://github.com/guerrillacontra/html5-es6-physics-rope ·
  https://explosion-scratch.github.io/blog/rope-simulation
- Explorable explanations / interactive articles (Distill): https://distill.pub/2020/communicating-with-interactive-articles/
- Scrollytelling implementations (The Pudding): https://pudding.cool/process/how-to-implement-scrollytelling
- Permutation test animation (the shuffle idea): https://de.wikipedia.org/wiki/Datei:Permutation_test_example_animation.gif
- LovyanGFX: https://lovyangfx.readthedocs.io/en/latest/01_intro.html
- Andean textiles, materials and dyes (The Met): https://www.metmuseum.org/es/essays/andean-textiles
