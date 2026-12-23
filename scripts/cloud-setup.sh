#!/usr/bin/env bash
# Prepare a Claude Code cloud session for this repository with Skill Deck's engine (skill-deck#914).
# The packages and the Mac-only paths are in .github/cloud.json. Swift, which tests LeveKit there (#46),
# comes from scripts/cloud-swift.sh.
#
#   bash scripts/cloud-setup.sh            # set the session up (as root)
#   bash scripts/cloud-setup.sh --dry-run  # print each step's command and change nothing
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
parent="$(dirname "$root")"
deck="${SKILL_DECK:-$parent/workbench}"
if [[ -z "${SKILL_DECK:-}" && ! -d "$deck" ]]; then
  deck="$parent/skill-deck"
fi
engine="$deck/skills/bench-setup/scripts/cloud_setup.py"
if [[ ! -f "$engine" ]]; then
  echo "cloud-setup: no Skill Deck at $deck; attach martonpaulo/workbench to the session" >&2
  exit 2
fi
python3 "$engine" run --root "$root" "$@"
if [[ " $* " == *" --dry-run "* ]]; then
  echo "bash $root/scripts/cloud-swift.sh"
elif ! bash "$root/scripts/cloud-swift.sh"; then
  # Documents and scripts change without Swift, so the session goes on and says what it lacks.
  echo "cloud-setup: no Swift here, so scripts/kit-test.sh cannot run in this session" >&2
fi
