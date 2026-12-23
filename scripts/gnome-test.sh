#!/usr/bin/env bash
# The GNOME extension's checks (#50).
#
# With no argument: the JavaScript tests in gjs, the extension's own engine. They run the shared table
# Tests/SharedCases/cases.json, which the Swift Kit's tests read too, then the words and the
# GNOME-only decisions, after a strict check of the settings schema. Fails when a test fails or
# when no check ran.
#
# With --session: proves the extension in a real GNOME Shell with no screen: a separate headless
# Shell under its own D-Bus session, with HOME, the XDG folders and the runtime folder in a throwaway
# folder, and a made-up calendar there. It never touches the session in use: the environment is
# emptied with `env -i`, and only that session's Shell is pictured. Pictures, results and Leve's log
# lines go to artifacts/gnome-session/. Takes about four minutes, since the alerts come at set minutes.
#
# Usage: scripts/gnome-test.sh [--session]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/cli.sh"
cd "$(dirname "$0")/.."

usage() { echo "usage: scripts/gnome-test.sh [--session]"; }
case ${1:-} in
  --help) usage; exit 0 ;;
  "") tools=(gjs glib-compile-schemas) ;;
  --session) tools=(gnome-shell gnome-extensions gjs dbus-run-session gsettings python3) ;;
  *) fail_usage "unknown argument '$1'" ;;
esac
(( $# <= 1 )) || fail_usage "too many arguments"
for tool in "${tools[@]}"; do
  command -v "$tool" >/dev/null || die "$tool is not installed"
done

if [[ -z ${1:-} ]]; then
  # The Shell refuses to install an extension whose schema does not compile strictly.
  glib-compile-schemas --strict --dry-run "gnome/leve@martonpaulo/schemas"
  exec gjs -m gnome/tests/run.js
fi

repo=$(pwd)
out="$repo/artifacts/gnome-session"
mkdir -p "$out"
# A short path: the Wayland and D-Bus sockets live in its runtime folder, and a socket path is short.
root=$(mktemp -d /tmp/leve-gnome.XXXXXX)
trap 'rm -rf "$root"' EXIT
mkdir -p "$root/home" "$root/config" "$root/data" "$root/cache" "$root/run"
chmod 700 "$root/run"

gnome-extensions pack gnome/leve@martonpaulo --extra-source=lib --extra-source=icons \
  --out-dir "$root" --force

status=0
env -i HOME="$root/home" XDG_CONFIG_HOME="$root/config" XDG_DATA_HOME="$root/data" \
  XDG_CACHE_HOME="$root/cache" XDG_RUNTIME_DIR="$root/run" PATH=/usr/bin:/bin LANG=C.UTF-8 \
  LEVE_ROOT="$root" LEVE_REPO="$repo" LEVE_OUT="$out" LEVE_ZIP="$root/leve@martonpaulo.shell-extension.zip" \
  dbus-run-session -- python3 -I gnome/tests/session/drive.py || status=$?

# Every process of that session ends with its bus, within seconds; name any that did not.
session_processes() {
  local proc found=""
  for proc in /proc/[0-9]*; do
    if grep -qsz "^XDG_RUNTIME_DIR=$root/run\$" "$proc/environ"; then
      found+=" ${proc#/proc/}"
    fi
  done
  printf '%s' "$found"
}
left=$(session_processes)
for _ in 1 2 3 4 5 6 7 8 9 10; do
  [[ -n $left ]] || break
  sleep 1
  left=$(session_processes)
done
[[ -z $left ]] || { echo "error: processes of the test session still run:$left" >&2; status=1; }
exit "$status"
