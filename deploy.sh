#!/bin/sh
# Build card images if missing, run the tests, apply remote D1 migrations (one DB for both sites), then deploy both Workers
# (uk: keeper-fun-games, es: keeper-fun-games-es) + static assets (exclusions in .assetsignore).
set -e
cd "$(dirname "$0")"

# Card WebPs are not in git: rebuild them from the source zips in images/cards/ when any is missing.
if ! node -e "global.window={};require('./shared/cards.js');const fs=require('fs');
  process.exit(globalThis.KF_CARDS.every(c=>fs.existsSync('images/cards/'+c.id+'.webp')&&fs.existsSync('images/cards/thumb/'+c.id+'.webp'))?0:1)"; then
  set -- images/cards/*.zip
  [ -e "$1" ] || { echo "Card images missing and no source zip in images/cards/" >&2; exit 1; }
  build="$HOME/.cache/kf-cards-build"
  rm -rf "$build" && mkdir -p "$build"
  dirs=""
  n=0
  for zip in "$@"; do
    n=$((n + 1))
    mkdir "$build/$n"
    unzip -q -j "$zip" '*.png' '*.md' -d "$build/$n" || [ $? -eq 11 ]  # 11 = no .md in this zip
    dirs="$dirs $build/$n"
  done
  # shellcheck disable=SC2086
  python3 -I scripts/build-cards.py $dirs
  rm -rf "$build"
fi

# Creature WebPs are not in git either: rebuild them from the source zips in images/creatures/ when any is missing.
if ! node -e "require('./shared/creatures.js');const fs=require('fs');
  process.exit(globalThis.KF_CREATURES.every(c=>['uk','es'].every(l=>['','-b'].every(s=>fs.existsSync('images/creatures/'+l+'/'+c.id+s+'.webp'))&&fs.existsSync('images/creatures/'+l+'/thumb/'+c.id+'.webp')))?0:1)"; then
  set -- images/creatures/*.zip
  [ -e "$1" ] || { echo "Creature images missing and no source zip in images/creatures/" >&2; exit 1; }
  build="$HOME/.cache/kf-creatures-build"
  rm -rf "$build" && mkdir -p "$build"
  for zip in "$@"; do unzip -q -o "$zip" -d "$build"; done
  python3 -I scripts/build-creatures.py "$(dirname "$(find "$build" -name 'manifest*.csv' | head -n 1)")"
  rm -rf "$build"
fi

# Star Wars WebPs are not in git either: rebuild them from the source zip in images/starwars/ when any is missing
# (names / rarity / faction: scripts/starwars-cards.csv).
if ! node -e "require('./shared/starwars.js');const fs=require('fs');
  process.exit(globalThis.KF_STARWARS.every(c=>['uk','es'].every(l=>['','-b'].every(s=>fs.existsSync('images/starwars/'+l+'/'+c.id+s+'.webp'))&&fs.existsSync('images/starwars/'+l+'/thumb/'+c.id+'.webp')))?0:1)"; then
  set -- images/starwars/*.zip
  [ -e "$1" ] || { echo "Star Wars images missing and no source zip in images/starwars/" >&2; exit 1; }
  build="$HOME/.cache/kf-starwars-build"
  rm -rf "$build" && mkdir -p "$build"
  for zip in "$@"; do unzip -q -o "$zip" -d "$build"; done
  python3 -I scripts/build-starwars.py "$(dirname "$(find "$build" -type d -name 'Українська' | head -n 1)")"
  rm -rf "$build"
fi

# Safety net: unit + Playwright e2e tests must pass before anything is published (set -e aborts on failure);
# KF_FULL = the simulations and sweeps of the unit tests in full.
[ -d node_modules ] || pnpm install --frozen-lockfile
pnpm test:full
# Safari engine (iPad / iPhone / desktop Safari) in docker: this host cannot run WebKit itself.
pnpm test:webkit

# The first remote call sometimes fails with a transient Cloudflare API error: retry.
tries=0
until wrangler d1 migrations apply keeper-fun-games --remote; do
  tries=$((tries + 1))
  [ "$tries" -lt 3 ] || { echo "Migrations failed after $tries tries" >&2; exit 1; }
  echo "Migrations failed, retrying in 5 s ($tries/3)..." >&2
  sleep 5
done

wrangler deploy
wrangler deploy --env es
