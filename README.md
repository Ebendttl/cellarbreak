<p align="center"><img src="web/public/brand/readme-header.png" alt="Tavern Heist: a security wargame for gno.land" width="820"></p>

# Tavern Heist

A security wargame for [gno.land](https://gno.land), in the spirit of Ethernaut but built around
Gno's interrealm security model. The tavern cellar holds eight casks. Each cask is a deliberately
vulnerable realm deployed on the Onyx testnet. You get your own instance of a cask, write an attacker
realm, drain the cask, and the hub stamps a wax seal for you on-chain.

| # | Cask | The flaw |
|---|---|---|
| 0 | The Doorman | Trusts a caller-supplied address for identity |
| I | The Tip Jar | Credits `OriginSend` without `IsUserCall` |
| II | The Borrowed Ledger | Returns a live `*avl.Tree` with mutators |
| III | The Impostor | Interface parameter without a canonical type assert |
| IV | The Bard's Callback | Hands a live realm token to a caller's callback |
| V | Graffiti Wall | Unsanitized user input in `Render` |
| VI | Loaded Dice | Randomness from block height and time |
| VII | Spilled Ale | Unsigned underflow wraps around |

## How to play

You need [Adena](https://adena.app) on the Onyx testnet (`onyx-1`) and a little test GNOT from
the [faucet](https://faucet.gno.land). A first solve costs about 0.025 GNOT in storage.

1. Open a cask and press **Get instance**. This calls the cask's `Instance` from your wallet and
   gives you a copy that only you can touch.
2. Read the cask's source on its case file and find the flaw. Each cask has three candles, and
   each candle you blow out reveals one more hint.
3. Write an attacker realm in the editor and press **Deploy your realm**. It is published under
   your own namespace, `gno.land/r/<your address>/heistNN`. Onyx type-checks every new package
   before enabling it, which usually takes a few seconds.
4. Press **Run the exploit**, then **Claim**. If the lock is broken, the cask reports your solve to
   the hub and you earn a seal. The result card compares your gas and realm size with every recorded solve.

There are two ways to play:

- **The web client** in `web/`: a 3D cellar, an editor, live chain state and a cinematic heist.
  Live at https://tavern-heist.vercel.app
- **gnoweb only**: every realm renders a playable page. Start at the hub:
  https://onyx.testnets.gno.land/r/nym-tavernheist001/hub/v2

## Run the web client

```sh
cd web
npm install
npm run dev        # http://localhost:5173, reads and writes Onyx directly
```

## Repository

- `realms/`: Gno code. `p/heistkit` holds shared helpers, `r/hub` is the registry and leaderboard,
  and `r/levels/<nn>_<name>` holds the casks, each with a `fixed/` twin.
- `spoilers/`: reference exploits, used by the tests and kept out of the web bundle.
- `web/`: the game client (Vite, React, TypeScript, react-three-fiber).
- `scripts/`: `deploy-onyx.sh` deploys and registers everything; `e2e-play.sh` plays a cask end
  to end on a live chain.
- `docs/`: deployments, chain spikes, design system and asset licences.

Built for the Gnome Tavern Hackathon. Current deployment and transaction proofs are in
`docs/DEPLOYMENTS.md`.
