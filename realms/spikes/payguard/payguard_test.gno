package payguard

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
)

func TestProbeMsgCall(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(testutils.TestAddress("alice")))
	got := Probe(cross(cur))
	if !strings.Contains(got, "IsUser=true IsUserCall=true IsUserRun=false") {
		t.Fatalf("MsgCall user: %s", got)
	}
	t.Log(got)
}

func TestProbeRealmCaller(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/attacker/x"))
	got := Probe(cross(cur))
	if !strings.Contains(got, "IsUser=false IsUserCall=false") {
		t.Fatalf("realm caller: %s", got)
	}
	t.Log(got)
}
