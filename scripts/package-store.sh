#!/usr/bin/env bash
# Builds Leve for the Mac App Store into build/store/Leve.app, and proves that it holds no update code,
# key or text and no network code (#55). The direct download keeps Sparkle and scripts/package-app.sh.
#   scripts/package-store.sh [package-app.sh options, such as --arch]
#
# It copies the sources to build/store-src, takes the update keys and texts out of the copy
# (scripts/store_build.py), and runs the unchanged package-app.sh there with LEVE_STORE=1, under which
# Package.swift leaves Sparkle out. In the copy, SwiftPM cannot drop Sparkle's pin from Package.resolved.
# The signature is package-app.sh's own, for a test; scripts/upload-store.sh signs for the store.
set -euo pipefail
cd "$(dirname "$0")/.."

staged=build/store-src
mkdir -p "$staged"
for part in Sources Tests Support scripts; do
  rsync -a --delete "$part/" "$staged/$part/"
done
cp Package.swift "$staged/Package.swift"
python3 scripts/store_build.py stage "$staged"

app=$PWD/build/store/Leve.app
LEVE_STORE=1 "$staged/scripts/package-app.sh" --force --output "$app" --archive "$PWD/build/store/Leve.zip" "$@" >&2
python3 scripts/store_build.py check "$app"
printf '%s\n' "$app"
