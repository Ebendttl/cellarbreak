# Cellarbreak — project memory

Cellarbreak (formerly Tavern Heist; the on-chain namespace `nym-tavernheist001` and the
`tavern-heist:*` transaction memos keep the old name) is a security wargame for Gno.land (think Ethernaut, rebuilt for Gno's
interrealm security model). Each level is a deliberately vulnerable realm ("a cask in
the tavern cellar"). Players write and deploy an attacker realm, drain the cask, and
earn an on-chain trophy. Built for the Gnome Tavern Hackathon on DoraHacks.

## Hard facts (do not drift from these)
- Deadline: submissions close **18 Dec 2026, 01:00 UTC**. Judging 18–21 Dec.
- Judging weights: technical 40%, user appeal 20%, creativity 20%, docs and demo 20%.
- Target network: Onyx testnet, chain ID `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`,
  indexer `https://indexer.onyx.testnets.gno.land/graphql`. Faucet: https://faucet.gno.land (Onyx).
- Mainnet `gnoland-1` (RPC `https://rpc.gno.land:443`) has no faucet. Onyx runs mainnet's code.
- Namespace: `nym-tavernheist001` (registered on Onyx 2026-12-04, tx `ca251f7f…`, owned by the
  throwaway gnomcp deploy key `g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3`). Paths:
  `gno.land/p/nym-tavernheist001/heistkit/v0`, `gno.land/r/nym-tavernheist001/hub/v2` (current; v0 and v1 are retired, still on chain),
  `gno.land/r/nym-tavernheist001/cellar/<level>/v2`, fixed twins under `.../fixed/<level>/v0`.
  Mainnet needs its own registration with the user's key.
- Onyx allowlists MsgRun and parks deploys until auto-approved (see docs/SPIKES.md). Players solve
  every level with a deployed attacker realm under `r/<their g1 address>/`.
- Rules: the project name must not start with "Gno". The submission needs a live testnet
  deployment, a public repo, a README, a demo video and a pitch.
- Retention prize (month 3 and 6): live on mainnet, a monthly release, 50→100 unique users,
  500→1,500 txs, 20→50 MAU, used by at least one other project, 200→500 followers.

## Gno rules this codebase lives by
- Authenticated mutators take `cur realm` as their first parameter. Never trust an `address` argument
  for identity. Use `cur.Previous()` for the caller.
- Payment-guarded paths use `cur.Previous().IsUserCall()`, not `IsUser()`.
- Never store a `realm` value. Store `Address()` or `PkgPath()` as a string.
- Never return pointers to internal mutable state, or `/p/` types that have mutator methods,
  from the hub. (The *levels* break these rules on purpose. The hub must not.)
- Sanitize everything written into `Render` output.
- Run `gno fmt`, `gno lint` and `gno test` before every commit that touches `.gno` files.
- Read before writing Gno: docs.gno.land/resources/gno-interrealm-v2,
  /resources/gno-security-guide, /resources/gno-ai-contract-review, /resources/effective-gno.

## Repo layout
- `realms/` holds all Gno code (`p/heistkit`, `r/hub`, `r/levels/<nn>_<name>`, plus a `fixed/` twin per level).
- `spoilers/` holds the reference exploit realms. Tests use them. Keep them out of the web bundle.
- `web/` holds the game client (Vite + React + TypeScript + react-three-fiber).
- `assets-src/` holds raw generated and downloaded assets. `web/public/assets/` holds optimized output.
- `docs/` holds level writeups, the threat-class map, `ASSETS.md` (licenses) and the demo script.
- `scripts/` holds deploy, e2e play-through and asset-optimization scripts.

## Working agreements
- Work in phases from BUILD_PROMPT.md. Commit at the end of each phase with a clear message.
- Never commit keys, mnemonics, `.env` or API keys. Use throwaway testnet keys only.
- Meshy budget: **100 credits total**. Check each task's credit cost first and log it in the running
  tally in `docs/ASSETS.md`. Ask before any single task over 20 credits. Spend credits only on hero
  props, in this order: cask, Barkeep gnome (rigged + idle), lockbox, coin. Everything else is CC0
  (Kenney, Quaternius, Poly Haven, ambientCG).
- Prove each claim about chain behaviour with a test before building UI on it.
- Every downloaded or generated asset gets a row in `docs/ASSETS.md` (source, author, license, URL).
