# Local playthrough on gnodev — 2026-12-04

All eight casks robbed on a real gnodev node (gno v1.8.1), signed by gnodev's `test1` key
`g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5`, the same namespace the spoiler realms live under.
The hub's admin was set by `init(cur)` to the deployer (`test1`).

| Step | Tx hash | Result |
|---|---|---|
| Register 8 levels (one MsgRun) | `e7020945…` | `registered` |
| Tip Jar `Stock` 1 GNOT | `c9bf7ba3…` | reserve funded |
| Tip Jar `Instance` | `4b43fce6…` | jar seeded 100,000 ugnot |
| `heist01.Run` with `-send 10000ugnot` | `1e0dbff6…` | 29.8M gas; envelope read by the paid realm, replayed 10× |
| Tip Jar `Check` | `340461f8…` | "Empty jar, full pockets…" |
| Bard `Stock` / `Instance` | `ee0e320a…` / `fa65e454…` | purse seeded 100,000 ugnot |
| `heist04.Run` | `7b0645c5…` | purse balance 0 (sub-token banker inside the attacker's callback) |
| Instances for doorman, ledger, impostor, graffiti, dice, ale | `8af1b00c…` `219ce0f2…` `e022df20…` `515a3d33…` `439e5202…` `63c4e731…` | |
| Run heist00/02/03/05/06/07 and every `Check` (one MsgRun) | `fa08ea6c…` | all eight solved; `hub.Solves` = 8, `hub.Rank` = 1 |

gnoweb (:8888): hub home 0.08 s; with `?player=` all 8 casks lit (map SVG 5.2 KB); trophy shelf
8 seals in 0.24 s; level pages under 0.08 s; Graffiti's exploit renders as a live
`<a href="/r/g1jg8m…/heist05">` on the victim's own page.
