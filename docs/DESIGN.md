# Candlelight Noir — design system

The style tile is the visual reference: `web/public/styletile/index.html` (served at `/styletile/`).
The tokens live in `web/public/styles/tokens.css`; this document explains them. When the two
disagree, fix whichever is wrong and keep them in step.

## The idea

You are in a tavern cellar after closing, with one candle. Everything you touch is a physical
object on a dark oak table: the case file is paper, the ledger is leather, hints are candles you
blow out, trophies are wax seals pressed by the chain itself. The interface is diegetic wherever
it can be. It stops being diegetic the moment that would cost a developer clarity: code, hashes,
gas and errors are always plain, exact and monospaced.

**Spend boldness in one place per screen.** The Cellar's is the dolly shot along the racks. The
Workbench's is the gold counter. The Heist's is the cinematic. Everything around that moment
stays quiet.

## What we take from each reference (principles only, never assets or layouts)

| Reference | Principle we use | Where |
|---|---|---|
| Balatro | Numbers have weight: they punch, overshoot and settle | Gold counter, payout, tallies |
| Inscryption | The UI is objects on a table in a dark room | Workbench: case file, ledger, candles, seals |
| Hades | Dense information with a clear hierarchy; a codex that unlocks; character barks | Codex, Barkeep lines |
| Zachtronics | The code is the game; respect the player's intelligence; post-solve histograms | Editor, Field Manual, histogram card |
| Into the Breach | Show exactly what an action will do before it happens | Dry run before signing |
| Buckshot Roulette | One light source, dread, deliberate sound | Lighting, audio |
| Linear / Raycast | Keyboard first, ⌘K, crisp feedback | Everything developer-facing |
| Hacknet | A live terminal is thrilling | Tx terminal |

## Colour

Each colour is a material in the cellar. All text pairs are checked by `node scripts/contrast.mjs`
(WCAG 2.x AA; 17 pairs, lowest 6.08:1). Change a token, rerun it.

| Token | Hex | Material and job |
|---|---|---|
| `--soot` | `#0c0a08` | The ground. Dealt by taste-skill (warm-black-gold). |
| `--soot-deep` | `#070605` | Vignette edges, terminal wells |
| `--oak` / `--oak-raised` / `--oak-grain` | `#1f1610` / `#2c2017` / `#3d2c1f` | Panels, lifted planks, hairlines |
| `--amber` | `#e8b04a` | Candle light: links, focus, primary actions. The only light source. |
| `--amber-glow` | `#ffcf7a` | The flame's core. Light only, never text. |
| `--brass` | `#c9a45a` | Hardware: hoops, runes, rules (the dealt accent) |
| `--verdigris` | `#6cc0a8` | Success, chain live |
| `--oxblood` / `--ember` | `#8e2420` / `#ef7a6a` | Wax and danger surfaces / danger text on dark |
| `--parchment` / `--ash` | `#efe3c8` / `#b3a58c` | Primary / secondary text on dark |
| `--paper` / `--ink` / `--ink-faded` | `#e9dcbd` / `#2a1f16` / `#5e4b38` | The case file and its writing |

Rules: amber means "light, or something you can act on", nothing else. Verdigris appears only when
the chain confirmed something. Oxblood fills surfaces; text in that colour uses `--ember`.

## Type

Three voices, self-hosted (Latin subsets, `web/public/fonts/`, 196 KB, all SIL OFL 1.1):

| Face | Role | Why |
|---|---|---|
| **IM Fell English** (400, italic) | Names, lore, numbers that matter | Cut from 17th-century printers' founts: it reads as a ledger or a wanted poster. Its old-style figures give the gold counter character. |
| **Figtree** (variable 400–600) | Interface | Quiet and humanist; it stays out of the way. The dealt pairing's text face. |
| **Victor Mono** (variable 400–600, italic) | Code, hashes, gas, the ledger | Exact for code; its cursive italic doubles as quill handwriting. |

**Override recorded:** taste-skill's dealer only offers sans pairings for the `gaming` kind (dealt:
Sora/Figtree + Martian Mono, and with `--axis`: Sora, Anybody, Epilogue). The brief requires a
display serif, and the brief wins, so the display and mono faces were chosen by hand and Figtree kept.

Scale: a perfect fourth (1.333) from 16 px. `--step--1` 12 · `0` 16 · `1` 21 · `2` 28 · `3` 38 ·
`4` 51 · `5` 67 px. Lore is set at step 1 in the serif with 1.6 leading, at most 66ch per line.
UI leading is 1.45.

Typographic rules (from frontend-design): sentence case everywhere. No all-caps labels, no
eyebrow labels above headings, no single accented word in a headline (the title's italic *Heist*
is the one deliberate exception: it's the logotype), no middle-dot meta strings, no "→" on buttons.

## Space, shape, depth

- 4 px grid: `--s-1` 4 … `--s-9` 96.
- Shape follows material, not a single radius: paper is square-cut (`--r-paper` 1 px), wood is
  eased (`--r-wood` 6 px), controls `--r-control` 4 px, wax is round. No uniform "card" radius.
- One light source, up and to the left. `--shadow-object` (lifted wood), `--shadow-paper` (paper on
  the table), `--glow-candle` (only on things that are lit). No generic grey drop shadows.

## Motion

| Kind | Spec | Used for |
|---|---|---|
| Press | 120 ms `--ease-out`, translate 1 px and scale .98 | Every button |
| UI | 160 ms `--ease-out` | Hover colour, focus, small reveals |
| Panel | 200 ms `--ease-out` | Drawers, the palette, tabs |
| Tactile spring | stiffness 420, damping 26, mass 1 (`motion`) | Hover anticipation on casks, the seal stamp, candles |
| Heavy spring | stiffness 180, damping 20, mass 1.6 | Cask doors, the ledger cover |
| Punch | 420 ms keyframes, overshoot to 1.18 and settle | The gold counter after a count-up (ease-out quartic, 900 ms) |
| Ambient | 2.6 s flicker loop on candle flames | Only flames; nothing else loops |

Light: the warm pool is centred on the workbench, the thing you're working on, never on the page top.
Code on parchment wraps; nothing is ever cut off or scrolled in a default scrollbar (scrollbars, where
they exist, are oak-grain thumbs on a clear track).

One choreographed moment per screen at most. Nothing moves because the page scrolled. Camera shake
only on success, never on errors. `prefers-reduced-motion`: durations go to 0, loops stop, the count
jumps to its final value, and the 3D cellar is replaced by the 2D poster path, which stays fully playable.

## Sound

Foley first: cork pop, coin clink (pitch ladder on counters), lock tumbler, quill scratch, parchment,
a low cellar drone. **Muted by default**; the toggle is a small brass bell in the corner with a
visible state. CC0 sources only (Kenney, Freesound CC0), each file logged in `docs/ASSETS.md`.

## Voice

The Barkeep speaks the lore: dry, warm, one joke per paragraph, never winking at the player. The
interface speaks plainly: buttons are verb plus object ("Get instance", "Claim the cask", "Dry run").
Errors say what happened, in the world's voice, with the real cause verbatim:
"The lock holds. Your realm panicked: `<panic text>`." When Onyx is unreachable: "The cellar's
dark: Onyx isn't answering." Never fake a live value.

## Component inventory

| Component | Material | States | Screens |
|---|---|---|---|
| Case file | Parchment, rotated −0.6° | default, hint revealed | Workbench, Codex |
| Hint candle | Wax stick, wick, flame and a warm pool of light on the paper (button, `aria-pressed`) | lit (2.6 s flicker, glow breathes with it), hover lean, blown out: flame snuffs in 260 ms and a 1.8 s smoke wisp rises (remembered) | Workbench |
| Ledger panel | Leather | idle, polling, updated (verdigris flash) | Workbench, Profile |
| Gold counter | Fell numerals (72–100 px) over a soft amber halo | resting, counting, punch, threshold fire | Workbench, Heist |
| Tx terminal | Soot well, Victor Mono | pending (ash), ok (verdigris), error (ember) | Workbench |
| Buttons | primary amber, oak secondary, oxblood danger | hover, press, focus, disabled, busy | All |
| Brass plate (the claim) | Brass with a 4 px edge (`btn-brass`) | rest, hover shine sweep (700 ms), pressed 4 px into the table; text 5.3:1 at its darkest | Workbench, Heist |
| Keyboard hint | `kbd` caps on oak | — | Workbench, palette |
| Command palette (⌘K) | Oak drawer | open, filtered, empty | All |
| Cask row | Oak plank, brass rune | locked, your instance, tapped, dark (chain unreachable) | Cellar |
| Wax seal | The chain's own SVG from `heistkit.Seal` | stamped, hover tilt | Heist, Profile, Wanted board |
| Barkeep bark | Brass-ringed portrait and serif italic | line, error line | Cellar, Workbench |
| Wanted poster | Paper, Fell display | rank, solves, fastest | Wanted board |
| Histogram card | Leather and verdigris bars | yours vs all, export to PNG | Heist |

## Accessibility floor

WCAG AA contrast (scripted); visible 2 px amber focus on everything; every control at least 44 px;
a skip link; screen-reader names on every action (candles are buttons with state, the terminal is
a `role="log"`); full keyboard play; the reduced-motion 2D path is complete; mobile is spectate and
read, and says so politely where the editor would be.

## Using taste-skill on a game

taste-skill's page plan targets company websites (one section per screen, photographs, a finish gate
per landing page). We use its palette and type dealers, its contrast discipline and, in Phase 8, its
consistency checker on every screen at 1440, 1024, 768 and 390. Its landing-page section rules don't
apply to a game's workbench, and the report will say so wherever we diverge.
