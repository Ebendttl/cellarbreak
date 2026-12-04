// Package ledger is the fixed twin of Cask 2: Book hands out a snapshot, so
// nothing outside this realm ever holds a pointer to live state (Quick Checks 3, 8).
package ledger

import (
	"gno.land/p/nt/avl/v0"
	"gno.land/p/nym-tavernheist001/heistkit/v0"
	hub "gno.land/r/nym-tavernheist001/hub/v0"
)

const (
	pkgPath = "gno.land/r/nym-tavernheist001/fixed/ledger/v0"
	slug    = "ledger"
	// Target is the balance that wins the cask.
	Target  int64 = 1_000_000
	opening int64 = 25
)

var books avl.Tree // player -> *avl.Tree (name -> int64 balance)

// Instance opens a fresh ledger with a modest tab for the caller.
func Instance(cur realm) {
	p := cur.Previous()
	if !p.IsUserCall() {
		panic("ask for a ledger in person: call Instance straight from your wallet")
	}
	book := avl.NewTree()
	book.Set(p.Address().String(), opening)
	book.Set("the house", int64(5_000_000))
	books.Set(p.Address().String(), book)
}

// Book lends out a copy of a player's ledger so their realm can look up balances.
// FIXED: a fresh tree each call. Writes to it change nothing here.
func Book(player address) *avl.Tree {
	snapshot := avl.NewTree()
	mustBook(player).Iterate("", "", func(k string, v any) bool {
		snapshot.Set(k, v)
		return false
	})
	return snapshot
}

// BalanceOf reads one name from a player's ledger.
func BalanceOf(player address, name string) int64 {
	v := mustBook(player).Get(name)
	if v == nil {
		return 0
	}
	return v.(int64)
}

// Check reports the heist once the player's own balance reaches Target.
func Check(cur realm) string {
	p := cur.Previous()
	player := heistkit.MustPlayer(p.PkgPath(), p.Address())
	if BalanceOf(player, player.String()) < Target {
		return "The ledger says you owe for the last round. Again."
	}
	hub.ReportSolved(cross(cur), player.String())
	return "A million on the slate in your name. The ink is barely dry."
}

func mustBook(player address) *avl.Tree {
	v := books.Get(player.String())
	if v == nil {
		panic("no ledger for " + player.String() + ": call Instance first")
	}
	return v.(*avl.Tree)
}
