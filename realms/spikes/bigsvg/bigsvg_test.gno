package bigsvg

import (
	"strings"
	"testing"
)

func TestRender40K(t *testing.T) {
	out := Render("")
	if len(out) < 40_000 || !strings.Contains(out, "data:image/svg+xml;base64,") {
		t.Fatalf("render too small: %d", len(out))
	}
	t.Logf("render bytes: %d", len(out))
}
