package whoami

import (
	"strings"
	"testing"
)

func TestHelloFromRealm(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/attacker"))
	got := Hello(cross(cur))
	if !strings.Contains(got, "pkgpath=gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/attacker") {
		t.Fatalf("got %s", got)
	}
	t.Log(got)
}
