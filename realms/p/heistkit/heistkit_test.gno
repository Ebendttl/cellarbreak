package heistkit

import (
	"strings"
	"testing"
)

const alice = address("g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3")

func TestPlayerOf(t *testing.T) {
	cases := []struct {
		pkgPath string
		addr    address
		want    address
		ok      bool
	}{
		{"", alice, alice, true},
		{"gno.land/r/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/heist", "g1other", alice, true},
		{"gno.land/r/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/heist#crew/1", "g1other", alice, true},
		{"gno.land/e/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/run", alice, alice, true},
		{"gno.land/r/nym-tavern777/heist", "g1other", "", false},
		{"gno.land/p/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3/lib", "g1other", "", false},
		{"gno.land/r/g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3", "g1other", "", false},
	}
	for _, c := range cases {
		got, ok := PlayerOf(c.pkgPath, c.addr)
		if got != c.want || ok != c.ok {
			t.Errorf("PlayerOf(%q) = %s,%v want %s,%v", c.pkgPath, got, ok, c.want, c.ok)
		}
	}
}

func TestSealDeterministicAndUnique(t *testing.T) {
	a := Seal(2, "ledger", alice)
	if a != Seal(2, "ledger", alice) {
		t.Fatal("seal not deterministic")
	}
	if a == Seal(2, "ledger", "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5") || a == Seal(3, "impostor", alice) {
		t.Fatal("seal not unique per player and level")
	}
	if !strings.HasPrefix(a, "<svg") || len(a) > 4000 {
		t.Fatalf("seal svg bad: %d bytes", len(a))
	}
}

func TestCellarMapEscapesLabels(t *testing.T) {
	m := CellarMap([]string{"The Doorman", `<script>"x"`}, []bool{true})
	if strings.Contains(m, "<script>") || !strings.Contains(m, "&lt;script&gt;") {
		t.Fatal("label not escaped")
	}
	if len(m) > 50_000 {
		t.Fatalf("map too big: %d", len(m))
	}
}

func TestTxLink(t *testing.T) {
	got := TxLink("gno.land/r/nym-tavernheist001/hub/v0", "Instance", "note", "a b&c")
	want := "/r/nym-tavernheist001/hub/v0$help&func=Instance&note=a+b%26c"
	if got != want {
		t.Fatalf("got %s want %s", got, want)
	}
}

func TestUgnot(t *testing.T) {
	if got := Ugnot(1_500_000); got != "1.500000 GNOT" {
		t.Fatal(got)
	}
	if got := Ugnot(42); got != "0.000042 GNOT" {
		t.Fatal(got)
	}
}

func TestParseLevelPath(t *testing.T) {
	h, p := ParseLevelPath("hint/2/player/" + alice.String())
	if h != 2 || p != alice {
		t.Fatalf("got %d %s", h, p)
	}
	h, p = ParseLevelPath("?player=" + alice.String())
	if h != 0 || p != alice {
		t.Fatalf("query: got %d %s", h, p)
	}
	h, p = ParseLevelPath("hint/9/player/](x)")
	if h != 0 || p != "" {
		t.Fatalf("bad input accepted: %d %s", h, p)
	}
}

func TestTextEscapesMath(t *testing.T) {
	if got := Text("costs $5 and $$x$$"); strings.Contains(strings.ReplaceAll(got, `\$`, ""), "$") {
		t.Fatalf("unescaped $ in %q", got)
	}
}

func TestButtonEscapesAttributes(t *testing.T) {
	b := Button(`go" onclick="x`, `/r/x$help&func=F`)
	if strings.Contains(b, `" onclick="`) || !strings.Contains(b, "&amp;func=F") {
		t.Fatalf("button not escaped: %s", b)
	}
}
