package graffiti

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
)

func TestLiveLinkTo(t *testing.T) {
	const ns = "/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/"
	uassert.True(t, liveLinkTo("- [x]("+ns+"a)\n", ns))
	uassert.True(t, liveLinkTo("- [x](https://gno.land"+ns+"a)\n", ns))
	uassert.False(t, liveLinkTo("- \\[x\\]("+ns+"a)\n", ns))  // escaped brackets
	uassert.False(t, liveLinkTo("- \\[x]("+ns+"a)\n", ns))    // escaped opener
	uassert.False(t, liveLinkTo("- x]("+ns+"a)\n", ns))       // no opener
	uassert.False(t, liveLinkTo("- [\nx]("+ns+"a)\n", ns))    // opener on another line
	uassert.False(t, liveLinkTo("- [x](/r/g1other/a)\n", ns)) // someone else's realm
}
