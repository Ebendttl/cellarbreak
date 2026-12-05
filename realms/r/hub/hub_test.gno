package hub

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
)

const (
	doormanPath = "gno.land/r/nym-tavernheist001/cellar/doorman/v0"
	ledgerPath  = "gno.land/r/nym-tavernheist001/cellar/ledger/v0"
	alice       = address("g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3")
	bob         = address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
)

// gno test runs init without a deployer, so tests install an admin directly.
const root = address("g1z7aa0xmra37ukp4y448jhmqv6vtgtt2sn35kx0")

func TestNoAdminLocksRegistry(cur realm, t *testing.T) {
	admin = ""
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsWithMessage(t, cur, "hub: admin only", func() {
		RegisterLevel(cross(cur), "x", "x", "gno.land/r/x/y", "x", "x", 0)
	})
}

func TestHubFlow(cur realm, t *testing.T) {
	admin = root
	testing.SetRealm(testing.NewUserRealm(root))
	RegisterLevel(cross(cur), "doorman", "The Doorman", doormanPath, "Trusts an address argument", "QC 1", 0)
	RegisterLevel(cross(cur), "ledger", "The Borrowed Ledger", ledgerPath, "Returns a live *avl.Tree", "QC 3, 8", 2)

	// Only the registered level realm may report its slug.
	testing.SetRealm(testing.NewCodeRealm(doormanPath))
	ReportSolved(cross(cur), alice.String())
	ReportSolved(cross(cur), alice.String()) // idempotent
	testing.SetRealm(testing.NewCodeRealm(ledgerPath))
	ReportSolved(cross(cur), alice.String())
	ReportSolved(cross(cur), bob.String())

	uassert.True(t, HasSolved(alice, "doorman"))
	uassert.False(t, HasSolved(bob, "doorman"))
	uassert.Equal(t, 1, Rank(alice))
	uassert.Equal(t, 2, Rank(bob))
	uassert.Equal(t, 0, Rank("g1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"))
	uassert.Equal(t, "doorman,ledger", strings.Join(Solves(alice), ","))
	uassert.Equal(t, 1, SolveCount("doorman"))
	uassert.Equal(t, 2, SolveCount("ledger"))
	uassert.Equal(t, 2, Players())

	// Solves returns a copy: mutating it changes nothing.
	s := Solves(alice)
	s[0] = "forged"
	uassert.True(t, HasSolved(alice, "doorman"))

	home := Render("?player=" + alice.String())
	uassert.True(t, strings.Contains(home, "The Doorman"))
	uassert.True(t, strings.Contains(Render("player/"+alice.String()), "Rank **1**"))
	uassert.True(t, strings.Contains(Render("seal/"+alice.String()+"/doorman"), "data:image/svg+xml;base64,"))
}

func TestReportSolvedRejectsStrangers(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/fake"))
	uassert.AbortsWithMessage(t, cur, "hub: caller is not a registered level", func() {
		ReportSolved(cross(cur), alice.String())
	})
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsWithMessage(t, cur, "hub: caller is not a registered level", func() {
		ReportSolved(cross(cur), alice.String())
	})
}

func TestAdminOnly(cur realm, t *testing.T) {
	admin = root
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsWithMessage(t, cur, "hub: admin only", func() {
		RegisterLevel(cross(cur), "evil", "Evil", "gno.land/r/evil/x", "x", "x", 9)
	})
	uassert.AbortsWithMessage(t, cur, "hub: admin only", func() {
		TransferAdmin(cross(cur), bob)
	})
}

func TestRegisterValidates(cur realm, t *testing.T) {
	admin = root
	testing.SetRealm(testing.NewUserRealm(root))
	uassert.AbortsWithMessage(t, cur, "hub: invalid level", func() {
		RegisterLevel(cross(cur), "Bad Slug", "x", "gno.land/r/x", "x", "x", 1)
	})
	RegisterLevel(cross(cur), "tipjar", "The Tip Jar", "gno.land/r/nym-tavernheist001/cellar/tipjar/v0", "x", "QC 2", 1)
	uassert.AbortsWithMessage(t, cur, "hub: pkgpath already registered to another slug", func() {
		RegisterLevel(cross(cur), "other", "x", "gno.land/r/nym-tavernheist001/cellar/tipjar/v0", "x", "x", 1)
	})
}

func TestRenderSanitizesPath(t *testing.T) {
	out := Render("player/<script>](javascript:x)")
	uassert.False(t, strings.Contains(out, "<script>"))
	out = Render("](evil)/x/y/z")
	uassert.False(t, strings.Contains(out, "](evil)"))
	out = Render("?player=[x](y)")
	uassert.False(t, strings.Contains(out, "[x](y)"))
}

func TestRegisterRejectsForeignOrMalformedPaths(cur realm, t *testing.T) {
	admin = root
	testing.SetRealm(testing.NewUserRealm(root))
	for _, p := range []string{
		"gno.land/r/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/fake", // a player's namespace
		"gno.land/r/nym-tavernheist001/cellar/ledger/v0 ",          // trailing space
		"gno.land/r/nym-tavernheist001/cellar/le)dger/v0",          // markdown break-out
		"gno.land/r/nym-tavernheist001/cellar/",                    // bare prefix
		"gno.land/r/nym-tavernheist001/cellar//v0",                 // empty segment
	} {
		uassert.AbortsWithMessage(t, cur, "hub: invalid level", func() {
			RegisterLevel(cross(cur), "x", "X", p, "x", "x", 1)
		})
	}
	uassert.AbortsWithMessage(t, cur, "hub: invalid level", func() {
		RegisterLevel(cross(cur), "x", "X", "gno.land/r/nym-tavernheist001/cellar/x/v0", "x", "x", 100)
	})
}

// The cur.Sub forgery path is covered against the real VM by
// realms/r/levels/04_bard/filetests/z_hat_forgery_filetest.gno
// (testing.NewCodeRealm refuses "#" paths).

func TestRankAcrossManyPlayersAndCase(cur realm, t *testing.T) {
	admin = root
	testing.SetRealm(testing.NewUserRealm(root))
	RegisterLevel(cross(cur), "ale", "Spilled Ale", "gno.land/r/nym-tavernheist001/cellar/ale/v0", "x", "x", 7)
	RegisterLevel(cross(cur), "dice", "Loaded Dice", "gno.land/r/nym-tavernheist001/cellar/dice/v0", "x", "x", 6)
	players := []address{testutils.TestAddress("p1"), testutils.TestAddress("p2"), testutils.TestAddress("p3")}
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/nym-tavernheist001/cellar/ale/v0"))
	for _, p := range players {
		ReportSolved(cross(cur), p.String())
	}
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/nym-tavernheist001/cellar/dice/v0"))
	ReportSolved(cross(cur), players[2].String()) // two solves: rises to the top among these
	// Package state persists across tests, so compare ranks relatively.
	r0, r1, r2 := Rank(players[0]), Rank(players[1]), Rank(players[2])
	uassert.True(t, r2 > 0 && r2 < r0 && r2 < r1) // two solves beats one
	uassert.Equal(t, r0, r1)                      // competition ranking: ties share a rank
	uassert.Equal(t, 0, Rank(testutils.TestAddress("nobody")))
	upper := address(strings.ToUpper(players[2].String()))
	uassert.Equal(t, Rank(players[2]), Rank(upper))
	uassert.True(t, HasSolved(upper, "dice"))
}
