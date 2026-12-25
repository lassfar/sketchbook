#!/bin/sh
# Run from the repository root with Node 24, npm and Playwright Chromium available.
# The app uses zone.js; the stories run without it.
set -eu
repo=$(pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if [ "${1:-}" != --built ]; then npm run build; fi
archive=$(npm pack --silent --pack-destination "$tmp")
cd "$tmp"
npx --yes @angular/cli@22 new consumer --ssr --style=css --skip-git --skip-tests --package-manager=npm --defaults --zoneless=false
cd consumer
npm install "$tmp/$archive"
test ! -d node_modules/react
cp "$repo/tests/angular/app.ts" src/app/app.ts
echo '@import "@lassfar/sketchbook/style.css";' > src/styles.css
npm run build
node "$repo/tests/angular/browser.mjs" "$PWD/dist/consumer/browser"
