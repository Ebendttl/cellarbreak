// Package ledger is a Phase 1 spike victim: it hands out its live *avl.Tree.
package ledger

import "gno.land/p/nt/avl/v0"

var balances avl.Tree // address string -> int64

// Ledger returns the live tree (the deliberate bug: QC 3 and 8).
func Ledger() *avl.Tree {
	return &balances
}

// Credit is the only intended writer.
func Credit(cur realm, amount int64) {
	key := cur.Previous().Address().String()
	balances.Set(key, BalanceOf(key)+amount)
}

func BalanceOf(key string) int64 {
	v := balances.Get(key)
	if v == nil {
		return 0
	}
	return v.(int64)
}
