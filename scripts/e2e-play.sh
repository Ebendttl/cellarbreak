#!/usr/bin/env bash
# Plays the demo path end to end on a live chain as one player, then replays it:
#   Instance -> deploy the attacker realm -> Run -> Check -> hub.HasSolved
#   then reset (Instance) -> Run -> Check again, which must emit HeistRepeated.
#
#   KEY=<funded throwaway gnokey key> scripts/e2e-play.sh [slug]   # default slug: ledger
#
# Use a fresh key for a first-solve measurement: the hub charges storage only
# for a player's first solve. Fund it at https://faucet.gno.land (Onyx).
# Needs: gnokey, curl, python3. GNOKEY_HOME selects another keybase.
set -euo pipefail

KEY=${KEY:?set KEY to a funded throwaway gnokey key}
SLUG=${1:-ledger}
REMOTE=${REMOTE:-https://rpc.onyx.testnets.gno.land:443}
CHAIN_ID=${CHAIN_ID:-onyx-1}
VERSION=${VERSION:-v2}
NS=gno.land/r/nym-tavernheist001
ROOT=$(cd "$(dirname "$0")/.." && pwd)
HOME_FLAG=${GNOKEY_HOME:+-home "$GNOKEY_HOME"}
LEVEL=$NS/cellar/$SLUG/$VERSION
HUB=$NS/hub/$VERSION
DIR=$(awk -F'\t' -v s="$SLUG" '$2==s{print $3}' "$ROOT/scripts/levels.tsv")
[ -n "$DIR" ] || { echo "unknown cask: $SLUG" >&2; exit 1; }
# shellcheck disable=SC2086
ME=$(gnokey list $HOME_FLAG | awk -v k="$KEY" '$2==k{for(i=1;i<=NF;i++) if($i ~ /^addr:/){print $(i+1)}}')
[ -n "$ME" ] || { echo "no key named $KEY" >&2; exit 1; }
LOG=$(mktemp)

tx() { # tx <memo> <maketx args...>; prints gnokey's report and keeps it in $LOG
  local memo=$1; shift
  # shellcheck disable=SC2086
  gnokey maketx "$@" -memo "$memo" -gas-fee 1000000ugnot -gas-wanted 30000000 -broadcast \
    -chainid "$CHAIN_ID" -remote "$REMOTE" $HOME_FLAG "$KEY" | tee "$LOG"
}

abci() { # abci <path> <data> -> decoded response data
  curl -s -G "$REMOTE/abci_query" --data-urlencode "path=\"$1\"" --data-urlencode "data=0x$(printf '%s' "$2" | xxd -p | tr -d '\n')" |
    python3 -c 'import sys,json,base64;r=json.load(sys.stdin)["result"]["response"]["ResponseBase"];print(base64.b64decode(r["Data"]).decode() if r["Data"] else "ERROR "+str(r["Error"]))'
}

has_solved() { abci vm/qeval "$HUB.HasSolved(\"$ME\", \"$SLUG\")"; }

echo "== player $ME, cask $LEVEL"

echo "== 1. instance"
tx "tavern-heist:instance:$SLUG" call -pkgpath "$LEVEL" -func Instance

echo "== 2. deploy the reference exploit under the player's own namespace"
BASE=heist$(printf '%02d' "$(awk -F'\t' -v s="$SLUG" '$2==s{print $1}' "$ROOT/scripts/levels.tsv")")
for s in '' b c d e f g h i j k l m n o p q r s t u v w x y z; do # first free path, as the web client does
  PKG=$BASE$s
  case $(abci vm/qpkgmeta_json "gno.land/r/$ME/$PKG") in *'"absent"'*) break;; esac
done
REALM=gno.land/r/$ME/$PKG
STAGE=$(mktemp -d)
sed -E "s/^package [a-z0-9_]+/package $PKG/" "$ROOT/spoilers/$DIR/heist.gno" > "$STAGE/heist.gno"
printf 'module = "%s"\ngno = "0.9"\n' "$REALM" > "$STAGE/gnomod.toml"
tx "tavern-heist:deploy:$SLUG" addpkg -pkgpath "$REALM" -pkgdir "$STAGE" -max-deposit 10000000ugnot
rm -rf "$STAGE"
for _ in $(seq 1 120); do
  case $(abci vm/qpkgmeta_json "$REALM") in *'"live"'*) echo "  live: $REALM"; break;; esac
  sleep 5
done

echo "== 3. run"
tx "tavern-heist:run:$SLUG" call -pkgpath "$REALM" -func Run

echo "== 4. claim (first solve: this is the storage deposit a new player pays)"
tx "tavern-heist:claim:$SLUG" call -pkgpath "$LEVEL" -func Check
grep -iE 'storage|deposit|TX HASH' "$LOG" || true
[ "$(has_solved)" = "(true bool)" ] || { echo "FAIL: hub has no solve for $ME" >&2; exit 1; }
echo "  hub.HasSolved: true"

echo "== 5. replay: reset, run, claim again"
tx "tavern-heist:instance:$SLUG" call -pkgpath "$LEVEL" -func Instance
tx "tavern-heist:run:$SLUG" call -pkgpath "$REALM" -func Run
tx "tavern-heist:claim:$SLUG" call -pkgpath "$LEVEL" -func Check
grep -q HeistRepeated "$LOG" || { echo "FAIL: the replay emitted no HeistRepeated" >&2; exit 1; }
grep -iE 'storage|deposit|TX HASH' "$LOG" || true
echo "  replay recorded (HeistRepeated)"

echo "PASS: $ME robbed $SLUG on $CHAIN_ID and replayed it"
