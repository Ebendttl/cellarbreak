# Showstopper pass

Client-only polish for the first ten seconds. No contract changes. Every piece has one switch in
`web/src/features.ts`; set it to `false` and rebuild to turn that piece off.

| Flag | What it does | Off means |
|---|---|---|
| `coldOpen` | Title cinematic, about 6 s, once per browser session: darkness, a match, one candle, the light blooms while the camera comes in through the door, the title writes itself in gold, the Barkeep turns to look up and his line types in, then the buttons rise. Any key or click jumps to the final frame. Reduced motion never plays it (the title fades in). | The title screen as before. |
| `livingProof` | Not built yet. | |
| `score` | Not built yet. | |

## Brand
The Keyhole Cask mark and its exports live in `web/public/brand/` (see `docs/ASSETS.md`).
They are files, not a feature, so there is no flag: revert `web/index.html` to drop them from the page head.

## Checking it
- `node scripts/flow-mock.mjs` (from `web/`, dev server running) plays the cold open, skips it, checks
  it plays once per session, then plays the whole heist with a stand-in wallet against Onyx.
- In development, `/?coldopen=<beat>` holds the opening on one beat (`spark`, `candle`, `bloom`,
  `title`, `look`, `ready`) for screenshots.
