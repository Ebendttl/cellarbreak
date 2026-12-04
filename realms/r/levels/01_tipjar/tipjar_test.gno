package tipjar

import (
	"chain"
	"testing"

	"gno.land/p/nt/uassert/v0"
)

const patron = address("g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3")

// Honest play never takes the jar below its seed: real tips go in, and only
// what was tipped can come out.
func TestHonestTipsNeverEmptyTheJar(cur realm, t *testing.T) {
	testing.IssueCoins(ReserveAddress(), chain.NewCoins(chain.NewCoin("ugnot", 1_000_000)))
	testing.SetRealm(testing.NewUserRealm(patron))
	Instance(cross(cur))
	uassert.Equal(t, Seed, JarBalance(patron))

	// A direct MsgCall: the coins arrive in this realm before Tip runs.
	testing.IssueCoins(chain.PackageAddress(pkgPath), chain.NewCoins(chain.NewCoin("ugnot", 5_000)))
	testing.SetOriginSend(chain.NewCoins(chain.NewCoin("ugnot", 5_000)))
	Tip(cross(cur))
	uassert.Equal(t, Seed+5_000, JarBalance(patron))
	uassert.Equal(t, int64(5_000), Credit(patron))

	testing.SetOriginSend(nil)
	Withdraw(cross(cur))
	uassert.Equal(t, Seed, JarBalance(patron))
	uassert.Equal(t, int64(0), Credit(patron))
	uassert.AbortsWithMessage(t, cur, "you have no credit at this jar", func() { Withdraw(cross(cur)) })
}
