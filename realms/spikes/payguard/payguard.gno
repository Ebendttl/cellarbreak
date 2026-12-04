// Package payguard is a Phase 1 spike: what do IsUser / IsUserCall / IsUserRun
// report for MsgCall, MsgRun and realm callers?
package payguard

import (
	"strconv"

	"chain/runtime/unsafe"
)

var last string

// Probe records how the immediate caller classifies.
func Probe(cur realm) string {
	p := cur.Previous()
	last = "caller=" + p.PkgPath() +
		" IsUser=" + strconv.FormatBool(p.IsUser()) +
		" IsUserCall=" + strconv.FormatBool(p.IsUserCall()) +
		" IsUserRun=" + strconv.FormatBool(p.IsUserRun()) +
		" OriginSend=" + unsafe.OriginSend().String()
	return last
}

func Render(_ string) string {
	return "last probe: `" + last + "`"
}
