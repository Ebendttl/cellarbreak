# Phase 1 — chain spikes (Gate 1)

Run 2026-12-04. Local toolchain: gno v1.8.1 (`GNOROOT` = v1.8.1 source, deps fetched from Onyx).
Onyx `onyx-1` runs commit `fc79041f4` (tags v1.8.0-rc.1 and v1.8.0). Spike code is in `realms/spikes/`.
"gnodev" means a real in-memory node with gnoweb on :8888, driven through gnomcp's `local` profile.
"Onyx" means the live testnet, signed by the throwaway gnomcp agent key `g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3`.

## Results

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | `cur.Sub("inst/<addr>")` gives a distinct address whose coins a `RealmSend` banker built from the sub-token can spend | ✅ | `TestSubTreasury` (alice and bob get distinct sub-addresses, both differ from the host, `chain.DerivePkgSubAddr` matches, drain moves exactly 3000). gnodev, native ugnot: `Fund` tx `39de83e0…` (5 GNOT in), `Seed` tx `c76a204d…` → sub `g1uu0xpzwtyd8xgylgt86sf4ulxjfwzlxfwyjes9` holds 3,000,000; `Drain` in a **separate** tx `8cbdf379…` → 0. `cur.Sub` is in Onyx's release (`"Sub"` present in `uverse.go` at `fc79041f4`). |
| 2 | An external realm calling `.Set()` on an `*avl.Tree` the victim returned mutates the victim's state | ✅ | `borrower/filetests/z0_borrow_filetest.gno`: before 0 → after 1000000, storage diff `gno.land/r/heist/spikes/ledger:+1040b`. gnodev: `borrower.Exploit` tx `5d762787…`, then `ledger.BalanceOf(...)` = `1000000`. Mechanism: borrow rule #2 (an avl `/p/` method on a victim-stamped receiver runs with the victim's authority). |
| 3 | A MsgRun script passes `IsUser()` but fails `IsUserCall()` | ✅ (but see F1) | gnodev MsgCall tx `add332eb…`: `caller= IsUser=true IsUserCall=true IsUserRun=false OriginSend=1000ugnot`. gnodev MsgRun tx `9bb19af0…`: `caller=gno.land/e/g1jg8m…/run IsUser=true IsUserCall=false IsUserRun=true`. Unit tests `TestProbeMsgCall` and `TestProbeRealmCaller` (a realm caller fails both). |
| 4 | When `gno.land/r/<g1addr>/x` cross-calls the hub, `cur.Previous().PkgPath()` reveals `<g1addr>`, proving that address deployed it | ✅ | **Onyx**: `knocker.Knock` tx `ec3c29ed…` → `pkgpath=gno.land/r/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/knocker`. Gate: `r/sys/names.IsEnabled()` = true, `IsPaused()` = false, `IsAuthorizedAddressForNamespace(agent, agent)` = true, `IsAuthorizedAddressForNamespace(agent, other g1)` = false. Caveat: a player can also deploy under a registered name (`r/<name>/…`); the hub must resolve that through `r/sys/users`. |
| 5 | A Render emitting a 40 KB inline `data:` SVG still renders in gnoweb | ✅ | gnodev :8888: 40,031 B SVG → HTTP 200 in 0.27 s, one `<img src="data:image/svg+xml;base64,…">`. **Onyx gnoweb** (`/r/g16rr…/bigsvg`): HTTP 200, one `<img>`, CSP `img-src 'self' data: …`. 200 KB: renders (4.3 s on Onyx). 800 KB: HTTP 500, `vm/qrender` → `out of gas in location: CPUCycles`. |

| 6 | (added in Phase 2) On Onyx's inert path, `init(cur realm)` sees the submitting EOA as `cur.Previous()`, not the approver | ✅ | **Onyx**: `gno.land/r/g16rr…/initwho` deploy tx `1eb44a42…` → `Deployer()` = `addr=g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3 pkgpath= IsUserCall=true`. Under `gno test` (unit and filetest) init sees an **empty** deployer; the hub falls back to a bootstrap admin there. |

## Findings that change the plan

**F1 — MsgRun is allowlisted on Onyx. ❌ for players.** `params/vm:p:run_submitters` =
`["g1aeddlftlfk27ret5rf750d7w5dume3kcsm8r8m"]`. gnomcp refused the agent key before signing (`run_not_allowed`).
No player can send `gnokey maketx run` on Onyx or mainnet. This breaks two level premises:
- **Level 1 "The Tip Jar"** (an `IsUser()` guard bypassed by MsgRun) cannot be exploited on Onyx.
  **Redesign:** keep QC 2 (payment guards) but make the bug "credits `OriginSend()` without checking
  `IsUserCall()`". The player MsgCalls their own attacker realm with `-send 1ugnot`; the coins land at
  the attacker realm, which then calls `Tip` N times in the same tx. Each call re-reads the same
  `OriginSend()` envelope and credits it again. Withdraw empties the jar. The fixed twin uses
  `cur.Previous().IsUserCall()`, which is what blocks the realm. This is the real "intermediate realm
  consumes the OriginSend envelope" class from the security guide, and it needs no MsgRun.
  The `IsUser()` vs `IsUserCall()` distinction (spike 3) stays as the level's lore and hint 3.
- **Level 6 "Loaded Dice"** ("predictable inside one MsgRun"). **Redesign:** the same idea inside one
  MsgCall to the attacker realm. Block height and time are fixed for the whole tx, so the attacker
  realm computes each roll before it calls `Roll`, five times in one transaction. Still to prove with
  the reference exploit in Phase 2.

**F2 — Code submission is `inert` on Onyx.** Every deploy parks first; an automatic approver
(gpao) type-checks it and enables it. Observed: the agent's packages went live within about a minute.
A package that fails type-check stays parked forever, and the chain does not type-check simulations.
Consequences: lint against Onyx's release before every deploy; the web client's "Deploy" step must
show a "waiting for approval" state and poll until live (gnomcp reports `package_status`; raw path is
`vm/qpkgmeta_json`).

**F3 — Coins sent to a function that never reads them are refused.** `Seed` with `-send` failed at
simulation: `coins were sent but the called function never read them`. Every payable entry point
must read `unsafe.OriginSend()` (and guard with `IsUserCall()`). The exploit realms in L1 must read it too.
Settled in Phase 2 by reading the keeper (`gno.land/pkg/sdk/vm/keeper.go`, `chain/runtime/unsafe.X_originSend`):
the read must be made **by the realm that was paid** (the MsgCall target). A callee reading the
envelope does not vouch for its caller. MsgRun is exempt. So L1's exploit realm reads `OriginSend()`
in its own entry point; that requirement is now part of the level's hint ladder.

**F4 — Render cost is bounded by query gas, not only the 1 MiB export cap.** Budget the hub's cellar
map at ≤ 50 KB and keep heavy SVG work out of Render loops.

**F5 — Onyx's `gno.land/p/nt/avl/v0` `Get` returns one value** (`any`, nil if absent), not `(v, ok)`.
Import APIs must be read from Onyx, not from memory.

**F6 — Toolchain.** The prebuilt `gno` bakes in a CI `GNOROOT`; it needs `GNOROOT` set to a source
tree of the same version. Local is v1.8.1, one patch ahead of Onyx's `fc79041f4`. A chain-matched
binary needs Go (not installed). Until then, Onyx's auto-approver is the final type-check.

**F7 — Namespace identity is solid for address paths.** `r/<g1addr>/…` is only deployable by that
address on Onyx. The hub can therefore attribute a solve to the player who deployed the attacker realm.

**F8 — Gno `uint64` arithmetic wraps like Go's.** `op_binary.go:967` is a plain Go subtraction. Level 7's
premise holds.

**F9 — A `cur.Sub` token handed to a caller-declared callback stays current for the callback's
duration** and builds a working `RealmSend` banker (filetest and gnodev `heist04` tx `7b0645c5…`).
Level 4 is built on this; its fixed twin passes the caller's own `realm` value, which `NewBanker` refuses.

## Throwaway artifacts on Onyx
Deployed by agent `g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3` (gnomcp-held testnet key; no key material in this repo):
`gno.land/r/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/{whoami,knocker,bigsvg,initwho}`.
