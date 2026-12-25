#!/bin/sh
set -eu
# Run from the root after npm ci, with esbuild on PATH or set ESBUILD.
out=public/garden/editor.js
"${ESBUILD:-esbuild}" lib/garden-editor.mjs --bundle --format=iife --global-name=LanternEditor --minify --target=es2020 --outfile="$out"
printf '\n/*!\n' >> "$out"
cat node_modules/three/LICENSE >> "$out"
printf '\n*/\n' >> "$out"
