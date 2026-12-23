#!/usr/bin/env bash
# Draws the App Store pictures that need no running app into artifacts/app-store/, 2880 x 1800 px (#56).
#   scripts/store-screenshots.sh
# It compiles only the alert and break views, never Leve: nothing here opens the app, a window or the
# calendar, and the script stops if its program links EventKit. docs/app-store.md says what each
# picture lacks and which ones need the real app.
set -euo pipefail
cd "$(dirname "$0")/.."

out=artifacts/app-store
work=$(mktemp -d)
trap '/bin/rm -rf "$work"' EXIT
mkdir -p "$out"

swiftc -swift-version 6 -parse-as-library -emit-module -emit-library -static -module-name LeveKit \
  -emit-module-path "$work/LeveKit.swiftmodule" -o "$work/libLeveKit.a" Sources/LeveKit/*.swift

# One file, so the drawing code sees the views' private types without opening them to the app.
cat Sources/Leve/Blocker/FullScreenAlert.swift Sources/Leve/Break/BreakScreen.swift \
  Sources/Leve/Blocker/FullScreenOverlay.swift scripts/store-screenshots.swift > "$work/Screenshots.swift"
swiftc -swift-version 6 -parse-as-library -default-isolation MainActor -I "$work" -L "$work" -lLeveKit \
  -o "$work/screenshots" "$work/Screenshots.swift" Sources/Leve/Blocker/SoftSound.swift Sources/Leve/App/Copy.swift

if otool -L "$work/screenshots" | grep -q EventKit; then
  echo "store-screenshots: the program links EventKit, so macOS could ask for the calendar" >&2
  exit 1
fi
"$work/screenshots" "$out" -AppleLocale en_US -AppleLanguages '(en)'

for file in "$out"/*.png; do
  sips -g pixelWidth -g pixelHeight -g hasAlpha "$file"
done
