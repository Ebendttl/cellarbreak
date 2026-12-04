// PKGPATH: gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/forger
package forger

import (
	"chain"
	"testing"

	bard "gno.land/r/nym-tavernheist001/cellar/bard/v0"
	hub "gno.land/r/nym-tavernheist001/hub/v0"
)

// Regression (hub audit, open question 1): the bard hands every song a live
// cur.Sub token. That token must not be able to report a solve as the level.
// The VM reports its pkgpath as "<level>#inst/<player>", so the hub refuses it.
const victim = address("g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3")

func forge(_ string, hat realm) {
	hub.ReportSolved(cross(hat), victim.String())
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(hub.Admin()))
	hub.RegisterLevel(cross(cur), "bard", "The Bard's Callback", "gno.land/r/nym-tavernheist001/cellar/bard/v0", "x", "QC 4", 4)
	testing.IssueCoins(bard.ReserveAddress(), chain.NewCoins(chain.NewCoin("ugnot", 1_000_000)))
	testing.SetRealm(testing.NewUserRealm("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"))
	bard.Instance(cross(cur))
	bard.Encore(cross(cur), forge)
	println("forged solve recorded:", hub.HasSolved(victim, "bard"))
}

// Error:
// hub: caller is not a registered level
