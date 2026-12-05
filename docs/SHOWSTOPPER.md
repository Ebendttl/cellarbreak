# Showstopper pass

Client-only polish for the first ten seconds. No contract changes. Every piece has one switch in
`web/src/features.ts`; set it to `false` and rebuild to turn that piece off.

| Flag | What it does | Off means |
|---|---|---|
| `titles` | The Barkeep's name for each thief by casks robbed: 1 Pickpocket, 2 Cellar Rat, 4 Lock Whisperer, 6 Cellar Ghost, 8 Master of the Keys (`web/src/ui/titles.ts`). On the Wanted posters, the profile and the result card; a first solve that earns a new title gets its own Barkeep line. Derived from the hub's solve records. | No titles anywhere. |
| `directorsCut` | The heist cinematic, director's cut, 6.6 s (`web/src/screens/heistCut.tsx`): a beat of silence as the camera eases in and the lock is tried, slow-motion pins and dial, the cask head breaking into five boards (fixed-step rigid bodies with gravity and floor bounce), coins arcing into the ledger as its pages flip and the counter slams up in flames, the seal dropping, dripping and stamping with a shake and an amber flash, the Barkeep amused. Synced to the score's sting. Skippable (Esc, Enter, Skip); Replay works. Reduced motion: three stills (lock, break, seal), 1.5 s each. One canvas; all motion inside it or on small elements, so it holds 60 fps. Dev: `/heist/<slug>?hold=<ms>` freezes any moment. | The original cinematic. |
| `coldOpen` | Title cinematic, about 6 s, once per browser session: darkness, a match, one candle, the light blooms while the camera comes in through the door, the title writes itself in gold, the Barkeep turns to look up and his line types in, then the buttons rise. Any key or click jumps to the final frame. Reduced motion never plays it (the title fades in). | The title screen as before. |
| `livingProof` | Under the title: gold robbed (each solve and replay at the cask's payout), heists pulled, thieves, and the last heist with that thief's seal. Along the bottom, a chalk-on-slate ticker of recent claims; new ones chalk themselves in. All read from the hub's events on the Onyx indexer every 20 s. An empty cellar says so; if the indexer is down, nothing shows. | No strip, no ticker. |
| `score` | An original tavern score composed in code (WebAudio, `web/src/audio/score.ts`): plucked strings over a low drone in the cellar, a clock tick, muted thump and tense pad at the workbench, a brass-and-strings sting when a cask bursts. Layers crossfade by screen and duck when the Barkeep's face changes and under the sting. The header bell becomes a brass lever with a one-time "Pull for sound" hint. Silent until the player pulls it; the choice is remembered; the code loads only then. | The bell and the old cellar drone. |

## Brand
The Keyhole Cask mark and its exports live in `web/public/brand/` (see `docs/ASSETS.md`).
They are files, not a feature, so there is no flag: revert `web/index.html` to drop them from the page head.

## Checking it
- `node scripts/flow-mock.mjs` (from `web/`, dev server running) plays the cold open, skips it, checks
  it plays once per session, then plays the whole heist with a stand-in wallet against Onyx.
- In development, `/?coldopen=<beat>` holds the opening on one beat (`spark`, `candle`, `bloom`,
  `title`, `look`, `ready`) for screenshots.
