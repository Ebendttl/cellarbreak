// Package heist05 is the reference exploit for Cask 5, Graffiti Wall.
// SPOILER: markdown is code when nobody escapes it.
package heist05

import graffiti "gno.land/r/nym-tavernheist001/cellar/graffiti/v2"

// Run hangs a sign on the wall pointing at this realm.
func Run(cur realm) {
	me := cur.Previous().Address()
	graffiti.Scrawl(cross(cur), "[free ale this way](/r/"+me.String()+"/heist05)")
}
