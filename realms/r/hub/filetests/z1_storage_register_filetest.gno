// PKGPATH: gno.land/r/nym-tavernheist001/test/storreg
package storreg

import (
	"testing"

	hub "gno.land/r/nym-tavernheist001/hub/v0"
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(hub.Admin()))
	hub.RegisterLevel(cross(cur), "ledger", "The Borrowed Ledger", "gno.land/r/nym-tavernheist001/cellar/ledger/v0", "Returns a live *avl.Tree", "Quick Checks 3, 8", 2)
	println("ok")
}

// Output:
// ok
