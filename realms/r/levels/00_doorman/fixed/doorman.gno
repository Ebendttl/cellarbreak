// Package doorman is the fixed twin of Cask 0: HandOverKeys identifies the
// caller from the live crossing frame, never from an argument (Quick Check 1).
package doorman

import (
	"chain"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nym-tavernheist001/heistkit/v0"
	hub "gno.land/r/nym-tavernheist001/hub/v2"
)

const (
	pkgPath = "gno.land/r/nym-tavernheist001/fixed/doorman/v0"
	slug    = "doorman"
)

// brannigan holds the cellar keys in every fresh instance.
var brannigan = chain.DerivePkgSubAddr(pkgPath, "brannigan")

type door struct {
	keyholder address
}

var doors avl.Tree // player -> *door

// Instance gives the caller a fresh door with Brannigan holding the keys.
func Instance(cur realm) {
	p := cur.Previous()
	if !p.IsUserCall() {
		panic("ask for a door in person: call Instance straight from your wallet")
	}
	doors.Set(p.Address().String(), &door{keyholder: brannigan})
}

// HandOverKeys passes the cellar keys from their holder to someone new.
// FIXED: the giver is whoever is actually calling, read from cur.Previous().
// `from` must match it; it is kept only so the API matches the vulnerable twin.
func HandOverKeys(cur realm, from, to address) {
	d := doorOf(cur)
	caller := cur.Previous().Address()
	if caller != d.keyholder || from != caller {
		panic("the doorman checks faces, not names: only the keyholder hands over the keys")
	}
	d.keyholder = to
}

// Check reports the heist to the hub once the player holds the keys.
func Check(cur realm) string {
	p := cur.Previous()
	player := heistkit.MustPlayer(p.PkgPath(), p.Address())
	if mustDoor(player).keyholder != player {
		return "The keys still jingle on Brannigan's belt."
	}
	hub.ReportSolved(cross(cur), player.String())
	return "You hold the cellar keys. The Barkeep pretends not to notice."
}

// Keyholder returns who holds the keys in player's instance.
func Keyholder(player address) address {
	return mustDoor(player).keyholder
}

// Brannigan returns the rightful keyholder's address.
func Brannigan() address { return brannigan }

func doorOf(cur realm) *door {
	p := cur.Previous()
	return mustDoor(heistkit.MustPlayer(p.PkgPath(), p.Address()))
}

func mustDoor(player address) *door {
	v := doors.Get(player.String())
	if v == nil {
		panic("no door for " + player.String() + ": call Instance first")
	}
	return v.(*door)
}
