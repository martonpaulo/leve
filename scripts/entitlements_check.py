#!/usr/bin/env python3
"""Leve runs in the App Sandbox with only the entitlements recorded here (#54).

Usage: entitlements_check.py [folder with the two entitlement files, default Support/]

Fails when a file lacks an entitlement, holds one that is not recorded with its reason, or turns one
off. A temporary exception is never recorded: the Mac App Store asks for its own review of each.
package-app.sh signs the app with Leve.entitlements, and verify-release-identity.sh compares the two.
"""

import pathlib
import plistlib
import sys

EVERY_BUILD = {
    "com.apple.security.app-sandbox": "the Mac App Store requires the App Sandbox",
    "com.apple.security.personal-information.calendars": "Leve reads the events of the day",
}
PROVISIONED = {
    "com.apple.developer.usernotifications.communication": "a reminder shows its calendar's picture (#29)",
}
FILES = {
    "Leve.entitlements": EVERY_BUILD,
    "Leve.provisioned.entitlements": EVERY_BUILD | PROVISIONED,
}


def problems(name, found, wanted):
    """Each difference between a file's entitlements and the recorded ones, in one line."""
    for key in wanted:
        if found.get(key) is not True:
            yield f"{name}: {key} is missing or off ({wanted[key]})"
    for key in found:
        if key not in wanted:
            yield f"{name}: {key} has no recorded reason in scripts/entitlements_check.py"


def main(folder):
    lines = []
    for name, wanted in FILES.items():
        with open(pathlib.Path(folder) / name, "rb") as file:
            lines += problems(name, plistlib.load(file), wanted)
    for line in lines:
        print(line, file=sys.stderr)
    return 1 if lines else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "Support"))
