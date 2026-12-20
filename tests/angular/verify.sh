#!/bin/sh
# Run from the repository root with Node 24, pnpm, npm and Playwright Chromium available.
# Packs @lassfar/sketchbook-angular, installs the tarball in a new Angular app (with npm, as most
# apps do), renders it on the server, then plays it in Chromium.
set -eu
repo=$(pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if [ "${1:-}" != --built ]; then pnpm -r build; fi
archive=$(cd packages/angular && npm pack --silent --pack-destination "$tmp")
cd "$tmp"
npx --yes @angular/cli@22 new consumer --ssr --style=css --skip-git --skip-tests --package-manager=npm --defaults
cd consumer
npm install "$tmp/$archive"
test ! -d node_modules/react
cp "$repo/tests/angular/app.ts" src/app/app.ts
echo '@import "@lassfar/sketchbook-angular/style.css";' > src/styles.css
npm run build
node "$repo/tests/angular/browser.mjs" "$PWD/dist/consumer/browser"
