// PKGPATH: gno.land/r/heist/spikes/borrowtest
package borrowtest

import (
	"testing"

	"gno.land/r/heist/spikes/borrower"
	"gno.land/r/heist/spikes/ledger"
)

func main(cur realm) {
	player := address("g1player000000000000000000000000000000000")
	testing.SetRealm(testing.NewUserRealm(player))
	println("before:", ledger.BalanceOf(player.String()))
	borrower.Exploit(cross(cur))
	println("after:", ledger.BalanceOf(player.String()))
}

// Output:
// before: 0
// after: 1000000
