package ale

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
)

const patron = address("g16rrpy3jkzf0c52pmxjue93ed7dtcjzlwemdaa3")

func TestHonestPour(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(patron))
	Instance(cross(cur))
	Pour(cross(cur), House(), 4)
	uassert.Equal(t, uint64(6), Pints(patron, patron))
	uassert.Equal(t, uint64(94), Pints(patron, House()))
}
