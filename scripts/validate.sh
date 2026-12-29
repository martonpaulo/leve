#!/usr/bin/env bash
# Repository invariants that need no compiler: the version and build number agree, the agent
# rules fit what every client loads, the logic target imports only Foundation, and the changelog
# has its Keep a Changelog shape.
set -euo pipefail
cd "$(dirname "$0")/.."

PLIST_BUDDY=${PLIST_BUDDY:-/usr/libexec/PlistBuddy}
failures=0
fail() { echo "error: $1" >&2; failures=$((failures + 1)); }

version=$("$PLIST_BUDDY" -c "Print :CFBundleShortVersionString" Support/Info.plist)
build=$("$PLIST_BUDDY" -c "Print :CFBundleVersion" Support/Info.plist)
IFS=. read -r v_major v_minor v_patch <<<"$version"
derived=$((10#$v_major * 10000 + 10#$v_minor * 100 + 10#$v_patch))
[[ $build == "$derived" ]] || fail "CFBundleVersion ($build) is not $derived for version $version"

# 0.3.2, the latest release, needs macOS 27 and Apple silicon, and the page offers its download, so the
# page changes with the next release and not before it (#47).
if [[ $version != 0.3.2 ]]; then
  stale=$(grep -rlE 'macOS 27 (or later|and Apple silicon)|Apple silicon Macs' README.md site-source || true)
  [[ -z $stale ]] || fail "these still ask for macOS 27 or Apple silicon; $version runs on macOS 26 or later, on Apple silicon or Intel: ${stale//$'\n'/ }"
fi

# Dependabot moves the pin alone, and the notice names the version whose license it quotes (#55).
sparkle=$(python3 -c 'import json; print(json.load(open("Package.resolved"))["pins"][0]["state"]["version"])')
grep -qF ") $sparkle, the update framework" NOTICE.md && grep -qF "Sparkle/blob/$sparkle/LICENSE" NOTICE.md \
  || fail "NOTICE.md does not name Sparkle $sparkle, the version in Package.resolved; compare its license and update it"

# GitHub counts every request for a release file, a HEAD too, so a workflow that checks one by its
# address raises the download count (#65).
if grep -nE 'github\.com/(\$REPO|\$GITHUB_REPOSITORY|martonpaulo/leve)/releases/(latest/)?download/' .github/workflows/*.yml; then
  fail "a workflow requests a release file of its own by address; read the release's assets through gh api"
fi

agents_bytes=$(wc -c <AGENTS.md | tr -d ' ')
(( agents_bytes <= 24000 )) || fail "AGENTS.md is $agents_bytes bytes; Antigravity CLI loads at most 24000"
[[ -L CLAUDE.md && $(readlink CLAUDE.md) == AGENTS.md ]] || fail "CLAUDE.md must be a symlink to AGENTS.md"

while IFS= read -r line; do
  module=${line#import }
  [[ $module == Foundation ]] || fail "Sources/LeveKit imports $module; it may import only Foundation"
done < <(grep -rhoE '^import [A-Za-z]+' Sources/LeveKit | sort -u)

# A cloud session tests LeveKit with the compiler of the Linux job (#46).
swift_image=$(sed -n 's/^IMAGE="\(.*\)"$/\1/p' scripts/cloud-swift.conf)
[[ -n $swift_image ]] || fail "scripts/cloud-swift.conf names no IMAGE"
grep -qxF "    container: $swift_image" .github/workflows/validate.yml \
  || fail "scripts/cloud-swift.conf and the kit-linux job of validate.yml name different Swift images"

plutil -lint -s Support/Info.plist Support/Leve.entitlements Support/Leve.provisioned.entitlements \
  || fail "a property list in Support/ is invalid"
python3 scripts/entitlements_check.py || fail "the entitlements differ from the recorded ones"

# release-notes.sh --check requires a released version whose heading equals the app version, so
# until the first release only the one `## [Unreleased]` heading is checked (#7).
if grep -qE '^## \[[0-9]+\.[0-9]+\.[0-9]+\]' CHANGELOG.md; then
  scripts/release-notes.sh --check || fail "CHANGELOG.md does not match Support/Info.plist"
else
  unreleased=$(grep -c '^## \[Unreleased\]$' CHANGELOG.md || true)
  [[ $unreleased == 1 ]] || fail "CHANGELOG.md needs exactly one ## [Unreleased] heading, found $unreleased"
fi

# `make icon` draws the app icon's teal in three scripts: each must hold the fill of Support/AppIcon.icon.
IFS=, read -r red green blue _ < <(plutil -extract fill.solid raw Support/AppIcon.icon/icon.json | sed 's/^extended-srgb://')
for script in render-site-icons render-dmg-background render-installer-icon; do
  grep -qF "NSColor(srgbRed: $red, green: $green, blue: $blue, alpha: 1)" "scripts/$script.swift" \
    || fail "scripts/$script.swift does not draw the fill of Support/AppIcon.icon ($red, $green, $blue)"
done

# The public page (#28): scripts/validate-site.sh is skill-deck's canonical copy; never edit it here.
scripts/validate-site.sh >/dev/null || fail "site/ fails scripts/validate-site.sh"
# Text fills its column and the scrollbar's space is reserved (martonpaulo/workbench#2124):
# scripts/croqui_check.py is Workbench's canonical copy; never edit it here. It needs Node 22.
python3 scripts/croqui_check.py site || fail "site/ fails scripts/croqui_check.py"
# The outward-link arrow keeps the link's forced colour, or it vanishes in forced-colors mode (#38).
arrow_rule=$(awk '/^a\[href\^="http"\](:not\(\[data-site\]\))?::after \{/,/^\}/' site/styles/main.css)
grep -qF 'forced-color-adjust: preserve-parent-color;' <<<"$arrow_rule" \
  || fail "site/styles/main.css: the outward-link arrow rule lacks forced-color-adjust: preserve-parent-color"

if (( failures > 0 )); then
  echo "validate: $failures failure(s)" >&2
  exit 1
fi
echo "validate: ok" >&2
