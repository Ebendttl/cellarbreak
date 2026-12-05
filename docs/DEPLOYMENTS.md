# Deployments

## Onyx (`onyx-1`), 2026-12-05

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
