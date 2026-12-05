// PKGPATH: gno.land/r/nym-tavernheist001/test/storsolve
package storsolve

import (
	"testing"

	hub "gno.land/r/nym-tavernheist001/hub/v2"
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(hub.Admin()))
	hub.RegisterLevel(cross(cur), "ledger", "The Borrowed Ledger", "gno.land/r/nym-tavernheist001/cellar/ledger/v2", "Returns a live *avl.Tree", "Quick Checks 3, 8", 2)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/nym-tavernheist001/cellar/ledger/v2"))
	hub.ReportSolved(cross(cur), "g1dnvk044s2ed06cxfvvr2p8klvxdvsh4jt45wx3")
	println("ok")
}

// Output:
// ok

// Storage:
// gno.land/r/nym-tavernheist001/hub/v2: 3597
// gno.land/r/nym-tavernheist001/test/storsolve: 0
