# TAVERN HEIST — Master Build Prompt for Claude Code

> Paste everything below the line into Claude Code, opened in the `tavern-heist` repo.
> CLAUDE.md (project memory) must already be in the repo root.

---

You are the lead engineer and creative director on **Tavern Heist**, and you bring 30 years of
shipping across UI/UX, frontend, backend and games. Think AAA indie: Supergiant's polish,
LocalThunk's game feel, Zachtronics' respect for the player's intelligence. We are entering the
Gnome Tavern Hackathon (Gno.land, DoraHacks). Submissions close **18 Dec 2026, 01:00 UTC**.
Judging weights: technical 40%, user appeal 20%, creativity 20%, docs and demo 20%.
Read `CLAUDE.md` first and follow it at all times.

## The product in one paragraph
Tavern Heist is the first hands-on security wargame for Gno. The tavern cellar holds locked
casks, and each cask is a level: a realm with a real, documented Gno vulnerability and gold
inside. The player gets their own instance, writes an **attacker realm** in Gno, deploys it,
drains the cask and earns an on-chain trophy. Every level maps to one of the quick checks in
the official *Gno Contract Review Guide for AI Agents*. Two clients read the same chain
state. One is **gnoweb**: the realms render fully playable Markdown with TxLinks, which
proves the Gno-native story. The other is a **cinematic web client** that makes judges
say "wait, this is a hackathon project?"

## How you work
- Use a task list. Work phase by phase. Each phase ends with a **gate**: what must be true
  before moving on. Commit at every gate.
- Be honest: if the chain doesn't behave the way this prompt assumes, stop, write down what
  you observed, adapt the level design and tell me. Never fake a level.
- Spawn subagents only for clearly parallel work (for example asset generation while contracts
  compile). Give each a narrow brief.
- When you need a decision from me, ask one short question, then keep working on anything not blocked.

---

## PHASE 0 — Toolchain, skills and plugins (do this first)

1. Verify the toolchain: `gno version`, `gnokey version`, `gnodev --help`, `node -v` (need 22.12+), `git`.
   If gno is missing, install it with the official installer from docs.gno.land/builders/install.
2. Install design skills:
   - Taste Skill (anti-slop frontend):
     `/plugin marketplace add Leonxlnx/taste-skill` then `/plugin install taste-skill@taste-skill`
     Then, in `web/`, run its deal with page kind `gaming`:
     `node <skill-dir>/scripts/start.mjs deal --page gaming`
     Use its consistency checker on every major screen at the end (Phase 8).
   - Also add the "classics" high-end variant for reference:
     `npx skills add https://github.com/Leonxlnx/taste-skill-classics --skill "high-end-visual-design"`
   - Anthropic `frontend-design` skill (already enabled on my account). Load it before any UI work.
3. Install the 3D asset pipeline:
   - Meshy skills: `npx skills add meshy-dev/meshy-3d-agent` (or use the enabled
     `meshy-3d-generation` skill). It signs in through the browser or uses `MESHY_API_KEY` in `.env`.
     Put `.env` in `.gitignore` **before** creating it.
   - Optional MCP: `claude mcp add meshy --env MESHY_API_KEY=$MESHY_API_KEY -- npx -y @meshy-ai/meshy-mcp-server`
   - Tools: `npm i -g @gltf-transform/cli` (GLB optimization), `ffmpeg`, `imagemagick`, `svgo`.
4. Install the Gno AI tooling: gnomcp from https://mcp.gno.dev (read the install script before
   running it). Use it to read live realms, check deploys and audit our own levels.
5. **Do NOT install the Unity or Unreal plugins.** They drive desktop engine editors. Our game
   must run instantly in a browser next to the Adena wallet extension, and judges won't download a
   native build. Three.js through react-three-fiber gives us the same cinematic quality on the web.

**Gate 0:** all tools respond; skills are listed in `/skills`; `.env` is git-ignored.

---

## PHASE 1 — Prove the chain mechanics (spikes before features)

Create `realms/` with a `gnomod.toml` per package and run everything on `gnodev`.
Write throwaway spike tests (keep them in `realms/spikes/`) that prove or disprove each claim:

1. **Sub-realm treasuries:** inside a crossing function, `sub := cur.Sub("inst/<addr>")` gives
   a distinct address. Coins sent to `sub.Address()` can be spent with
   `banker.NewBanker(banker.BankerTypeRealmSend, sub)`. If this doesn't work, fall back to one
   realm treasury with per-instance accounting.
2. **Storage-realm borrow:** an external realm calling `.Set()` on an `*avl.Tree` that the victim
   returned *does* mutate the victim's state. This powers the "Borrowed Ledger" level.
3. **IsUser vs IsUserCall:** a `gnokey maketx run` (MsgRun) script passes `IsUser()` but fails
   `IsUserCall()`.
4. **Caller identity from a deployed realm:** when realm `gno.land/r/<g1addr>/x` cross-calls the
   hub, `cur.Previous().PkgPath()` reveals `<g1addr>`, which proves the player deployed it.
5. **Render size and query gas:** a `Render` that emits a 40 KB inline `data:` SVG still renders
   in gnoweb (local gnoweb at :8888).

**Gate 1:** a table in `docs/SPIKES.md` lists each claim as ✅ or ❌ with the evidence (test name and output).
Redesign any level whose premise is ❌ before Phase 2.

---

## PHASE 2 — Contracts (the 40% "technical" score lives here)

### Packages
- `realms/p/heistkit/v0`: the level SDK. Holds the `Level` metadata type, instance-key helpers,
  SVG trophy generator (pure, deterministic, wax-seal style, unique per level and player),
  and markdown helpers (sanitized, using `p/nt/markdown/sanitize/v0` or `p/moul/md/v0`).
- `realms/r/hub/v0`: the registry, profiles, trophies, leaderboard and Render. Levels report solves by
  cross-calling `hub.ReportSolved(cross(cur), player string)`. The hub trusts only
  registered level pkgpaths (`cur.Previous().PkgPath()`). It exposes read APIs other projects can use:
  `HasSolved(addr, levelID) bool`, `Rank(addr) int`, `Solves(addr) []string`. These cover the
  "used by other projects" retention criterion.
  The hub must be bulletproof: follow every rule in the AI review guide checklist.

### Levels (each is a mini-realm with its own story, its own bug and a `fixed/` twin)
| # | Name | Vulnerability (maps to the review guide) | Win condition |
|---|------|------------------------------------------|---------------|
| 0 | The Doorman | Trusts a caller-supplied `address` param (Quick Check 1) | You become the cellar's owner |
| 1 | The Tip Jar | Credits `OriginSend()` without `IsUserCall()` (QC 2); an attacker realm replays one tx's envelope across many `Tip` calls. (Redesigned: Onyx allowlists MsgRun, see docs/SPIKES.md F1) | Jar balance is 0 |
| 2 | The Borrowed Ledger | Returns live `*avl.Tree` with mutators (QC 3, 8) | Your ledger balance ≥ 1,000,000 |
| 3 | The Impostor | Interface param without canonical type assert (QC 5) | Vault credits a fake coin |
| 4 | The Bard's Callback | Invokes a caller-supplied callback with realm authority (QC 4, 7) | Bard's purse is empty |
| 5 | Graffiti Wall | Unsanitized Render (QC 10) | Victim's page renders a link to your realm |
| 6 | Loaded Dice | Randomness from block height and time, predictable inside one tx; an attacker realm precomputes each roll (redesigned: no MsgRun on Onyx) | You win 5 rolls in a row |
| 7 | Spilled Ale | Unsigned underflow wraps around (Go integer semantics) | Your ale balance > total supply |

Each level gets:
- Story copy, written as tavern lore and spoken by the Barkeep. One paragraph, witty, no cringe.
- `Instance(cur realm)`, which creates the player's instance (a sub-realm treasury seeded with test GNOT
  where relevant), `Check(cur realm)`, which checks the invariant and reports to the hub, and `Render(path)`.
- A file test that runs the **reference exploit** from `spoilers/` and asserts the win. A second test
  asserts the same exploit **fails** against the `fixed/` twin.
- A hint ladder (3 hints, from vague to explicit) and a link to the exact docs section.

### Render (the gnoweb client must be fully playable)
- Hub home: an inline SVG cellar map (casks lit or unlit per player when `?player=g1…` is given),
  TxLinks (`$help&func=Instance`), a leaderboard and recent heists.
- Each level page: lore, a link to its `$source` file, buttons, hints behind `/hint/1..3` paths,
  and the player's instance state.

**Gate 2:** `gno test ./realms/...` is green; every level has exploit-wins and fixed-blocks tests;
`gno lint` is clean. Then run `gnomcp` (or a review subagent following
docs.gno.land/resources/gno-ai-contract-review) against **the hub** and fix every finding.

---

## PHASE 3 — Art direction: "Candlelight Noir"

Before any UI code, load the `frontend-design` and Taste Skill skills and write `docs/DESIGN.md`.
The direction blends these references. Steal the principle, never the assets:

| Reference | What we steal | Where it shows up |
|---|---|---|
| **Balatro** (Apple Design Award 2025) | Numbers that punch, shake and catch fire; subtle CRT; tactile wobble | Gold counter, heist payout, score tallies |
| **Inscryption** | Diegetic UI: the interface is physical objects on a table in a dark room | The workbench: case file, ledger book, wax seals, candles as hint tokens |
| **Hades** | Clean hierarchy at high information density; a Codex that unlocks; character barks | Codex of threat classes; Barkeep portrait and voice lines |
| **Exapunks / TIS-100 (Zachtronics)** | Coding as the game; printable zine manual; post-solve histograms | Editor plus live state; "Field Manual" zine; your gas and code size vs everyone |
| **Into the Breach** | Perfect telegraphing: show exactly what an action will do | "Dry run" preview before you sign a tx |
| **Buckshot Roulette** | One light source, dread, deliberate sound | Lighting and audio in the cellar |
| **Linear / Raycast** | Keyboard-first, ⌘K palette, crisp micro-interactions | Everything dev-facing |
| **Hacknet** | The thrill of a live terminal | Tx log terminal streaming your tx results |

Design system requirements:
- **Palette:** soot black, smoked oak, candle amber (the primary light), verdigris (success, chain-live),
  oxblood (danger, alarms), parchment. Define tokens in CSS variables and verify contrast is WCAG AA or better.
- **Type:** an expressive display serif for lore and titles, a characterful mono for code and the ledger,
  and a quiet UI sans. No Inter, no default system stacks, no purple gradients. Self-host the fonts.
- **Motion:** spring physics for anything tactile; tight 120–200 ms ease-out for UI; one big
  choreographed moment per screen at most. Honour `prefers-reduced-motion` with a full 2D fallback.
- **Sound:** foley-first (cork pop, coin clink, lock tumbler, quill scratch, low cellar drone).
  Muted by default; a beautiful toggle.
Write the DESIGN.md with tokens, type scale, motion specs and component inventory, then show me a
static style-tile page (`/styletile`) before building screens.

**Gate 3:** I approve the style tile. If I'm not around, take your best judgment and note it.

---

## PHASE 4 — Asset pipeline (high-end, fully licensed)

Budget: **100 Meshy credits total** (the whole account balance). Before every Meshy task, check its
credit cost and log it in the running credit tally in `docs/ASSETS.md`. Ask before any single task
that costs more than 20 credits, and before anything that would push the total past 100.
1. **Meshy (hero props only, GLB), in this priority:** (1) an oak cask with iron hoops and a brass lock;
   (2) a gnome Barkeep (stylized, rigged, idle animation; "wipe the mug" only if credits remain);
   (3) an iron lockbox; (4) a coin. Everything else (lantern, stone archway, wax-seal stamp, filler props)
   comes from CC0 sources (Kenney, Quaternius, Poly Haven, ambientCG) or is built procedurally.
   Style: painterly stylized PBR, Arcane/Supergiant-adjacent,
   NOT photoreal. Use multiview or reference images for consistency; keep one style prompt suffix
   for all props. Download GLB plus textures into `assets-src/meshy/`.
2. **CC0 libraries:** Poly Haven (a warm interior HDRI, stone, wood and plaster PBR textures),
   ambientCG (backup materials), Kenney (UI audio, particles), Quaternius (filler props).
   Download with scripts (`scripts/fetch-assets.mjs`) so the pipeline is reproducible.
3. **Icons:** game-icons.net (CC BY 3.0, **attribution required** in credits) for threat-class
   glyphs; recolour through CSS.
4. **Audio:** Kenney UI and RPG audio (CC0) plus Freesound **CC0-only** files. Check each file's license.
5. **Optimize:** `gltf-transform optimize` with meshopt or Draco plus KTX2 textures; target ≤ 1.5 MB per hero
   prop and ≤ 6 MB total initial 3D payload. Generate poster images for the 2D fallback.
6. Every asset gets a row in `docs/ASSETS.md`: file, source URL, author, license, modifications.

**Gate 4:** all assets are optimized, credited and loading in a test scene at 60 fps on a mid laptop.

---

## PHASE 5 — The web client (screens)

Stack: **Vite + React + TypeScript**, `@react-three/fiber` + `drei` + `postprocessing`,
`motion` for UI, GSAP for cinematic timelines, Howler for audio, Monaco for the editor
(with a Gno Monarch grammar derived from Go), Zustand for state, TanStack Query for chain reads.
Chain access: `@gnolang/gno-js-client` / `tm2-js-client`; decode `vm/qeval_json` with `@gnojs/amino`;
use the Onyx tx-indexer GraphQL for the activity feed. Wallet: **Adena** (`window.adena`:
`AddEstablish`, `GetAccount`, `DoContract`). Check docs.adena.app for whether DoContract supports
add-package (`/vm.m_addpkg`) and run (`/vm.m_run`) messages. If it does, players deploy their attacker realm
from the browser. If not, generate the exact `gnokey` command with one-click copy.

Screens:
1. **Title:** a 3D cellar door with candle flicker and dust motes in a volumetric light shaft.
   "Descend" connects Adena (or "Watch only" for spectators and judges without a wallet).
2. **The Cellar (level select):** a dolly shot along cask racks. Each cask shows lock state, a difficulty
   rune, solve count and the threat-class glyph. Solved casks are tapped and glowing. The Barkeep at the
   bar gives contextual barks (Hades-style, never repeating within a session).
3. **The Workbench (a level):** three panes on a dark oak table.
   - Left, **Case File** (parchment): lore, the vulnerable source with the bug *not* highlighted,
     hint candles (blow one out to reveal a hint; blown candles are remembered), and a link to the docs.
   - Centre, **the Editor** (Monaco): a starter template for the attacker realm, the Gno grammar,
     inline lint results when gnomcp or the server is available, and a "Dry run" preview.
   - Right, **the Ledger** (a leather book): live instance state from `qeval_json` polling, the gold
     counter and a **Tx Terminal** streaming each tx hash, gas used, events and errors.
   - Primary actions: Get instance → Deploy / Run exploit → Claim. Keyboard: ⌘K palette, ⌘↵ to run.
4. **The Heist (success cinematic, 4–6 s, skippable):** the lock tumbler spins, the cask door bursts,
   coins arc out (instanced meshes and physics), the gold counter slams up Balatro-style with fire at
   the threshold, a wax seal stamps the trophy onto your case file and the Barkeep delivers a line.
   Then a **Zachtronics histogram card**: your gas used and code size vs all solvers, shareable as
   an image (render the card to PNG for X posts).
5. **The Codex:** an illustrated field manual of Gno threat classes; entries unlock as you solve;
   each links to official docs. Also a printable zine PDF (`/manual.pdf`).
6. **Wanted Board:** the leaderboard as weathered wanted posters (rank, solves, fastest heist).
7. **Hall of Heists:** a gallery of winning attacker realms (links to their on-chain `$source`),
   blurred as spoilers until you solve that level.
8. **Profile:** your trophy shelf with the same SVG seals the chain renders (fetched from the hub's Render).
9. **Agent Mode page:** "Can your AI agent rob the tavern?" How to point gnomcp at the game, plus a separate
   self-declared agent leaderboard.

Quality bars: LCP < 2.5 s on 4G (3D lazy-loads after first paint); 60 fps in the cellar on an
M1 or mid-range laptop; full keyboard navigation; screen-reader labels on every action; the
reduced-motion 2D path is fully playable; mobile is spectate-and-read (the editor is desktop-first, said politely).

**Gate 5:** a full playthrough of levels 0–2 works on local gnodev from the browser with Adena on a
local network profile.

---

## PHASE 6 — Game feel ("juice") pass
Dedicate a full pass to feel. Add hover anticipation on casks, a coin-clink pitch ladder on counters,
camera micro-shake on big moments (not on errors), parchment paper sounds, candle flame reacting to the
cursor, error states in voice ("The lock holds. Your realm panicked: …" with the real panic text),
and a satisfying idle cellar. Remove anything that slows down a repeat player (a skip button on every cinematic).

---

## PHASE 7 — Deploy and real users
1. `scripts/deploy-onyx.sh`: deploys `p/heistkit`, `r/hub` and all levels to Onyx with
   `-max-deposit` caps; registers levels in the hub; prints gnoweb URLs.
2. `scripts/e2e-play.sh`: three fresh testnet accounts solve levels 0–3 on Onyx using the
   spoiler exploits; asserts trophies and leaderboard. Save the tx receipts into `docs/e2e/`.
3. Web client: build and deploy to Vercel or Cloudflare Pages, pointing at Onyx. Add GnoConnect meta tags.
4. Draft (don't post) an invite for the #gnome-tavern-hackathon Discord channel inviting builders to
   play. I'll post it. Real players before judging are our strongest proof.

## PHASE 8 — QA, audit and taste gate
- Run the Taste Skill consistency checker on every screen at 1440, 1024, 768 and 390, and fix all findings.
- Have a fresh subagent that has not seen the code play the game cold from the README and report
  friction. Fix the top 5 issues.
- Run a security review of the hub with the AI review checklist (the levels are vulnerable by design; document that).
- Lighthouse report, an axe accessibility scan, and a bundle analysis. Commit the reports under `docs/qa/`.

## PHASE 9 — Docs, demo and submission (the 20% we will not leave on the table)
- **README:** a hero GIF, the one-line pitch, "Play in 60 seconds" (web and gnoweb paths),
  architecture diagram (Mermaid), level table mapped to docs quick checks, retention plan
  (monthly "seasons" of new levels, other projects using `HasSolved`/`Rank`), and credits.
- **docs/levels/*.md:** writeups behind a spoiler warning.
- **Demo video script (≤ 3 min) in `docs/DEMO.md`:** a 0–10 s cold open on the heist cinematic;
  10–40 s problem (a brand-new security model, nothing hands-on to learn it); 40–150 s live heist on
  Level 2 (Borrowed Ledger) showing the editor, a real Onyx tx and the gnoweb page updating;
  150–170 s Gno-native proof (the same game is fully playable in gnoweb; the hub is used by other realms);
  170–180 s the ask and roadmap.
- **DoraHacks BUIDL copy** (`docs/SUBMISSION.md`): problem, solution, why Gno, technical depth,
  live links, what's next. No "Gno" prefix in the project name.

---

## Non-negotiables
- No fake data on any screen that claims to be live. When the chain is unreachable, say so in-world
  ("The cellar's dark — Onyx isn't answering").
- No secrets in git. Throwaway testnet keys only.
- Nothing copied from Balatro, Hades, Inscryption or any other game: no art, sounds, fonts or UI
  layouts lifted 1:1. Learn the principles; make it ours.
- If something in this prompt turns out to be wrong for the current Gno version, the chain is the
  source of truth. Adapt, document and tell me.

Start with Phase 0 now. Show me the task list, then go.
