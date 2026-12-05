# Deployments

**Brand name vs on-chain names.** The game is called Cellarbreak (renamed from Tavern Heist on
2026-12-05). On-chain identifiers keep the old name, because deployed paths are immutable and
existing transactions already carry them: the namespace `nym-tavernheist001`, every realm path under
it, and the `tavern-heist:<kind>:<slug>` memos the client writes (the stats and the Agents board read
them back). Players see Cellarbreak everywhere except inside a realm path.

## Onyx (`onyx-1`), 2026-12-05: v2 (current)

Every redeploy resets the leaderboard, so v2 bundles all pending contract changes:
- Compact hub storage: players live in 32 address buckets of plain text, created in `init`.
  The deployer pays for the bucket nodes once, so a player's first solve stays under 1 KB.
- `HeistRepeated` event: a replay after a reset leaves a trace for indexers and costs no storage.
- Paths `hub/v2` and `cellar/<slug>/v2`; `heistkit/v0` is unchanged and was not redeployed.

v1 went out an hour earlier with the compact storage but without pre-created buckets. Its first
real claim cost 1,218 bytes (0.1218 GNOT, claim tx `41052021…`) because that player was the
first into a new bucket, which is over the 1 KB target. v1 was retired before anyone else played.

Deployed by the gnomcp agent key `g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3` (namespace owner, hub
admin). Verified locally on Onyx's release first: lint clean, 23 packages pass.

| Package | Deploy tx |
|---|---|
| `gno.land/r/nym-tavernheist001/hub/v2` | `99b97568…` |
| `gno.land/r/nym-tavernheist001/cellar/doorman/v2` | `ce9ba61f…` |
| `gno.land/r/nym-tavernheist001/cellar/tipjar/v2` | `cb90965d…` |
| `gno.land/r/nym-tavernheist001/cellar/ledger/v2` | `b75ae6ef…` |
| `gno.land/r/nym-tavernheist001/cellar/impostor/v2` | `884184f9…` |
| `gno.land/r/nym-tavernheist001/cellar/bard/v2` | `8d03833b…` |
| `gno.land/r/nym-tavernheist001/cellar/graffiti/v2` | `874ecb39…` |
| `gno.land/r/nym-tavernheist001/cellar/dice/v2` | `d2e8cc30…` |
| `gno.land/r/nym-tavernheist001/cellar/ale/v2` | `49bcabb5…` |

`RegisterLevel` for all eight slugs: txs `704fb22c…` through `801eb4ff…`. Reserves: Tip Jar `Stock`
5 GNOT (`2ec73dcf…`), Bard `Stock` 5 GNOT (`fc9c8004…`).

### Proof: a fresh player on v2 (Cask II)

Player `g15z2m3xyry09vx2ye4gcnxemv5n2f3tf5vjed2l` (throwaway gnomcp key `e2e1`, faucet-funded):

| Step | Tx | Result |
|---|---|---|
| Instance | `62b19646…` | ledger opened |
| Deploy `heist02b` | `cffa546c…` | live |
| Run | `8c5ce3f1…` | gas 4,498,346 |
| Claim (first solve) | `baf0f61a…` (block 1644923) | `HeistSolved`; **storage deposit 243 bytes, 0.0243 GNOT** |
| Reset (Instance) | `e9769f90…` | fresh ledger |
| Run again | `bee1a64c…` | |
| Claim again | `b783535c…` (block 1644930) | `HeistRepeated`; no storage deposit |

The deposit figures come from the claim's `StorageDepositEvent` on the Onyx indexer. Before v1, the
same claim cost 7.19 KB (0.7369 GNOT). GnoScan:
https://gnoscan.io/transactions/details?txhash=baf0f61ae33a4da5efb2ae6156e784c7416582636becb48b298097a124aa9ce9&chainId=onyx-1

Repeat any time with `scripts/e2e-play.sh` (needs a funded throwaway gnokey key).

## Onyx, 2026-12-05: v0 (retired)

Deployed by the gnomcp agent key `g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3`, which owns the
`nym-tavernheist001` namespace and is the hub admin (set by `init(cur)`, verified with `Admin()`).
Source: commit `2619713`, verified on Onyx's exact release (`fc79041f4`) before deploying.

| Package | Deploy tx |
|---|---|
| `gno.land/p/nym-tavernheist001/heistkit/v0` | `6f5cbf22…` |
| `gno.land/r/nym-tavernheist001/hub/v0` | `845f89cc…` |
| `gno.land/r/nym-tavernheist001/cellar/doorman/v0` | `3a84c15e…` |
| `gno.land/r/nym-tavernheist001/cellar/tipjar/v0` | `228acf35…` |
| `gno.land/r/nym-tavernheist001/cellar/ledger/v0` | `7d583b66…` |
| `gno.land/r/nym-tavernheist001/cellar/impostor/v0` | `92d1a811…` |
| `gno.land/r/nym-tavernheist001/cellar/bard/v0` | `6477030e…` |
| `gno.land/r/nym-tavernheist001/cellar/graffiti/v0` | `7a18b7c0…` |
| `gno.land/r/nym-tavernheist001/cellar/dice/v0` | `648567d6…` |
| `gno.land/r/nym-tavernheist001/cellar/ale/v0` | `cad0f613…` |

All ten went live through Onyx's auto-approver (some parked for under a minute first).
`RegisterLevel` for all eight slugs: txs `c2771baa…` through `c99dd3d5…`.
Reserves: Tip Jar `Stock` 5 GNOT (`d5450533…`), Bard `Stock` 5 GNOT (`131a28e4…`), 50 seeded
instances each. Storage deposits for the ten packages cost about 20 GNOT.

gnoweb: https://onyx.testnets.gno.land/r/nym-tavernheist001/hub/v0
