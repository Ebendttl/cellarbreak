// Package subtreasury is a Phase 1 spike: does cur.Sub("inst/<addr>") give each
// player a distinct, spendable treasury address that survives across transactions?
package subtreasury

import (
	"chain"
	"chain/banker"
	"chain/runtime/unsafe"
)

const pkgPath = "gno.land/r/heist/spikes/subtreasury"

func subpath(player address) string {
	return "inst/" + player.String()
}

// InstanceAddress is pure: anyone (Render, other realms, off-chain) can derive it.
func InstanceAddress(player address) address {
	return chain.DerivePkgSubAddr(pkgPath, subpath(player))
}

// Fund accepts ugnot into the realm's primary treasury.
func Fund(cur realm) int64 {
	if !cur.Previous().IsUserCall() {
		panic("fund with a direct MsgCall")
	}
	return unsafe.OriginSend().AmountOf("ugnot")
}

// Seed moves amount ugnot from the realm's primary treasury into the caller's
// sub-treasury and returns the sub-address.
func Seed(cur realm, amount int64) address {
	player := cur.Previous().Address()
	sub := cur.Sub(subpath(player))
	b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
	b.SendCoins(cur.Address(), sub.Address(), chain.NewCoins(chain.NewCoin("ugnot", amount)))
	return sub.Address()
}

// Drain spends the caller's whole sub-treasury to `to`, signing as the sub-token.
func Drain(cur realm, to address) {
	player := cur.Previous().Address()
	sub := cur.Sub(subpath(player))
	coins := banker.NewReadonlyBanker().GetCoins(sub.Address())
	banker.NewBanker(banker.BankerTypeRealmSend, sub).SendCoins(sub.Address(), to, coins)
}

func Balance(player address) int64 {
	return banker.NewReadonlyBanker().GetCoin(InstanceAddress(player), "ugnot")
}
