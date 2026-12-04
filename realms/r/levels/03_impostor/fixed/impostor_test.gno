package impostor

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
)

const patron = address("g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3")

// Real coins can be deposited once each, and the mint caps honest credit far
// below the target.
func TestRealDoubloons(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(patron))
	Instance(cross(cur))
	a := Mint(cross(cur))
	Deposit(cross(cur), a)
	uassert.AbortsWithMessage(t, cur, "that doubloon has already been counted", func() { Deposit(cross(cur), a) })
	Deposit(cross(cur), Mint(cross(cur)))
	Deposit(cross(cur), Mint(cross(cur)))
	uassert.Equal(t, int64(30), Credit(patron))
	uassert.AbortsWithMessage(t, cur, "the mint is closed for you: 30 doubloons is plenty", func() { Mint(cross(cur)) })
}
