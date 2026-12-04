// Package heist07 is the reference exploit for Cask 7, Spilled Ale.
// SPOILER: pour one more pint than you have.
package heist07

import ale "gno.land/r/nym-tavernheist001/cellar/ale/v0"

// Run pours 11 of the player's 10 pints to the house.
func Run(cur realm) {
	me := cur.Previous().Address()
	ale.Pour(cross(cur), ale.House(), ale.Pints(me, me)+1)
}
