// Package heist00 is the reference exploit for Cask 0, The Doorman.
// SPOILER: it names Brannigan as the giver and the player as the taker.
package heist00

import doorman "gno.land/r/nym-tavernheist001/cellar/doorman/v0"

// Run takes the keys for the EOA that calls it.
func Run(cur realm) {
	me := cur.Previous().Address()
	doorman.HandOverKeys(cross(cur), doorman.Brannigan(), me)
}
