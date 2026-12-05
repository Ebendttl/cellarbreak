#!/usr/bin/env bash
# Deploys the hub and the eight casks, registers them and stocks the paid reserves.
#
#   KEY=<gnokey key name> scripts/deploy-onyx.sh            # Onyx (onyx-1)
#   KEY=... REMOTE=https://rpc.gno.land:443 CHAIN_ID=gnoland-1 scripts/deploy-onyx.sh
#
# The key must own the nym-tavernheist001 namespace and becomes the hub admin.
# Deployed code is immutable: a new release bumps VERSION (v1 -> v2) in every
# gnomod.toml and import first, which resets the leaderboard (docs/DEPLOYMENTS.md).
# Needs: gnokey, gno, curl, python3. Set GNOKEY_HOME to use a keybase other than the default.
set -euo pipefail

KEY=${KEY:?set KEY to the gnokey key that owns nym-tavernheist001}
REMOTE=${REMOTE:-https://rpc.onyx.testnets.gno.land:443}
CHAIN_ID=${CHAIN_ID:-onyx-1}
VERSION=${VERSION:-v2}
STOCK=${STOCK:-5000000ugnot}
NS=gno.land/r/nym-tavernheist001
ROOT=$(cd "$(dirname "$0")/.." && pwd)
HOME_FLAG=${GNOKEY_HOME:+-home "$GNOKEY_HOME"}

tx() { # tx <maketx args...>
  # shellcheck disable=SC2086
  gnokey maketx "$@" -gas-fee 1000000ugnot -gas-wanted 60000000 -broadcast -chainid "$CHAIN_ID" -remote "$REMOTE" $HOME_FLAG "$KEY"
}

status() { # status <pkgpath> -> live | inert | absent
  curl -s -G "$REMOTE/abci_query" --data-urlencode 'path="vm/qpkgmeta_json"' \
    --data-urlencode "data=0x$(printf '%s' "$1" | xxd -p | tr -d '\n')" |
    python3 -c 'import sys,json,base64;r=json.load(sys.stdin)["result"]["response"]["ResponseBase"];print(json.loads(base64.b64decode(r["Data"]))["status"] if r["Data"] else "absent")'
}

wait_live() { # Onyx parks new code until its approver enables it.
  for _ in $(seq 1 120); do
    [ "$(status "$1")" = live ] && { echo "  live: $1"; return; }
    sleep 5
  done
  echo "  still parked after 10 minutes: $1 (lint it against the chain's release)" >&2; exit 1
}

deploy() { # deploy <source dir> <pkgpath>: only the shipped files, never tests or fixed twins
  local src=$1 path=$2 stage
  if [ "$(status "$path")" != absent ]; then echo "  exists: $path"; return; fi
  grep -q "module = \"$path\"" "$src/gnomod.toml" || { echo "$src/gnomod.toml is not $path: bump VERSION in the sources first" >&2; exit 1; }
  stage=$(mktemp -d)
  find "$src" -maxdepth 1 -type f \( -name '*.gno' ! -name '*_test.gno' -o -name gnomod.toml \) -exec cp {} "$stage" \;
  tx addpkg -pkgpath "$path" -pkgdir "$stage" -max-deposit 50000000ugnot
  rm -rf "$stage"
}

echo "== checks"
GNO=${GNO:-gno} # an Onyx-matched binary, with GNOROOT and GNOHOME set (docs/TOOLCHAIN.md)
(cd "$ROOT/realms" && "$GNO" lint ./... && "$GNO" test ./r/...)

echo "== hub"
deploy "$ROOT/realms/r/hub" "$NS/hub/$VERSION"
wait_live "$NS/hub/$VERSION"

echo "== casks"
while IFS=$'\t' read -r order slug dir title threat qc; do
  [[ $order == \#* ]] && continue
  deploy "$ROOT/realms/r/levels/$dir" "$NS/cellar/$slug/$VERSION"
done < "$ROOT/scripts/levels.tsv"
while IFS=$'\t' read -r order slug _; do
  [[ $order == \#* ]] && continue
  wait_live "$NS/cellar/$slug/$VERSION"
done < "$ROOT/scripts/levels.tsv"

echo "== register"
while IFS=$'\t' read -r order slug dir title threat qc; do
  [[ $order == \#* ]] && continue
  tx call -pkgpath "$NS/hub/$VERSION" -func RegisterLevel \
    -args "$slug" -args "$title" -args "$NS/cellar/$slug/$VERSION" -args "$threat" -args "$qc" -args "$order"
done < "$ROOT/scripts/levels.tsv"

echo "== stock the reserves that seed new jars and purses"
for slug in tipjar bard; do
  tx call -pkgpath "$NS/cellar/$slug/$VERSION" -func Stock -send "$STOCK"
done

echo "done: $NS/hub/$VERSION"
