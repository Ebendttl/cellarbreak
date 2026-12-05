# Discord invite (draft for the gno.land Discord)

Post in #showcase or the hackathon channel. Links assume the GitHub repo and Vercel project are renamed to cellarbreak.

---

**Cellarbreak: eight vulnerable realms on Onyx. Rob them.**

I built a security wargame for gno.land. Each level is a deliberately broken realm (a "cask"
in the tavern cellar) with a real interrealm bug: a trusted address argument, a live
`*avl.Tree` handed out, a `cur` token passed to a callback, `OriginSend` credited without
`IsUserCall`, and four more.

You get your own instance, write an attacker realm in the in-browser editor, deploy it under
your own address with Adena, run it, and claim. The hub stamps a wax seal for you on-chain.
A first claim costs about 0.025 GNOT in storage.

Play: https://cellarbreak.vercel.app
Or play on gnoweb only: https://onyx.testnets.gno.land/r/nym-tavernheist001/hub/v2
Code: https://github.com/Ebendttl/cellarbreak

Start with Cask II, The Borrowed Ledger. If you get stuck, the candles hold three hints each.
Tell me which cask took you longest, and what broke.
