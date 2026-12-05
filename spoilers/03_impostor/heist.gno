// Package heist03 is the reference exploit for Cask 3, The Impostor.
// SPOILER: a coin that says what the vault wants to hear.
package heist03

import impostor "gno.land/r/nym-tavernheist001/cellar/impostor/v2"

// Fake answers every question the vault asks, wrongly.
type Fake struct{}

func (Fake) Denom() string { return "doubloon" }
func (Fake) Amount() int64 { return impostor.Target }

// Run deposits one fake coin worth the whole target.
func Run(cur realm) {
	impostor.Deposit(cross(cur), Fake{})
}
