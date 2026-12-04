package subtreasury

import (
	"chain"
	"chain/banker"
	"testing"

	"gno.land/p/nt/testutils/v0"
)

func TestSubTreasury(cur realm, t *testing.T) {
	alice := testutils.TestAddress("alice")
	bob := testutils.TestAddress("bob")
	sink := testutils.TestAddress("sink")
	testing.IssueCoins(chain.PackageAddress(pkgPath), chain.NewCoins(chain.NewCoin("ugnot", 10_000)))

	testing.SetRealm(testing.NewUserRealm(alice))
	aliceSub := Seed(cross(cur), 3_000)
	testing.SetRealm(testing.NewUserRealm(bob))
	bobSub := Seed(cross(cur), 2_000)

	if aliceSub == bobSub || aliceSub == chain.PackageAddress(pkgPath) {
		t.Fatalf("sub-addresses not distinct: alice=%s bob=%s", aliceSub, bobSub)
	}
	if InstanceAddress(alice) != aliceSub {
		t.Fatalf("DerivePkgSubAddr %s != cur.Sub address %s", InstanceAddress(alice), aliceSub)
	}
	if Balance(alice) != 3_000 || Balance(bob) != 2_000 {
		t.Fatalf("balances alice=%d bob=%d", Balance(alice), Balance(bob))
	}

	// A later call re-mints the same sub-token and spends with a RealmSend banker.
	testing.SetRealm(testing.NewUserRealm(alice))
	Drain(cross(cur), sink)
	if Balance(alice) != 0 || Balance(bob) != 2_000 {
		t.Fatalf("after alice drain: alice=%d bob=%d", Balance(alice), Balance(bob))
	}
	if got := banker.NewReadonlyBanker().GetCoin(sink, "ugnot"); got != 3_000 {
		t.Fatalf("sink got %d, want 3000", got)
	}
	t.Logf("aliceSub=%s bobSub=%s host=%s", aliceSub, bobSub, chain.PackageAddress(pkgPath))
}
