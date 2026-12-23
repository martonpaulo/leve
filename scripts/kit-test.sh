#!/usr/bin/env bash
# Builds LeveKit and runs its tests, on macOS or Linux (#46). The run fails on a compiler warning, and
# when no test ran: an empty or renamed test target would otherwise pass. The last line counts the
# tests that ran and those that were skipped, which `swift test` names with their reason.
#
# Outside macOS Package.swift declares no dependency, and SwiftPM then deletes Package.resolved, which
# the app's build needs; the file is put back at the end.
#
# Usage: scripts/kit-test.sh
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/cli.sh"
cd "$(dirname "$0")/.."

usage() {
  echo "usage: scripts/kit-test.sh"
}

[[ ${1:-} != --help ]] || { usage; exit 0; }
(( $# == 0 )) || fail_usage "unknown argument '$1'"

work=$(mktemp -d "${TMPDIR:-/tmp}/kit-test.XXXXXX")
cp -p Package.resolved "$work/Package.resolved"
trap 'cp -p "$work/Package.resolved" Package.resolved; rm -rf "$work"' EXIT

scripts/fail-on-warnings.sh -- swift build --target LeveKit
scripts/fail-on-warnings.sh -- swift test --filter '^LeveKitTests\.' | tee "$work/log"

# Swift Testing's closing line, "Test run with 86 tests in 14 suites passed after 0.1 seconds."
tests=$(sed -n 's/.*Test run with \([0-9]*\) tests\{0,1\} .*/\1/p' "$work/log" | tail -1)
skipped=$(sed -n '/ Test [^ ].*) skipped/p' "$work/log" | wc -l | tr -d ' ')
(( ${tests:-0} - skipped > 0 )) || die "no test of LeveKitTests ran"
echo "kit-test: ran $(( tests - skipped )) tests, $skipped skipped"
