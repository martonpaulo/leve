#!/usr/bin/env python3
"""The Mac App Store build of Leve: what it leaves out, and the proof that it left it out (#55).

Usage:
  store_build.py stage FOLDER            take the update keys and texts out of the copied sources in FOLDER
  store_build.py check APP               fail when the built app still holds anything of the direct download
  store_build.py number BUILD            fail unless BUILD is higher than the last one sent to the store
  store_build.py entitlements PROFILE    print the entitlements to sign with, for a decoded profile
  store_build.py split PEM FOLDER        write application.pem and installer.pem, one identity each, from `openssl pkcs12 -nodes`

`check` reads the bundle and never opens it. The store forbids an update mechanism of the app's own
(App Review Guideline 2.4.5), so there is no framework, SU* key, update text or network code. Without a
network entitlement, the App Sandbox also refuses every connection the app could try.
"""

import base64
import datetime
import hashlib
import json
import pathlib
import plistlib
import os
import re
import stat
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
UPDATE_TEXTS = "Sources/Leve/App/UpdateCopy.swift"
# A shorter text, such as "Updates", can be part of another word; the tables compare it whole.
MINIMUM_SEARCHED_LENGTH = 16
LAST_BUILD = "Support/LastStoreBuild"
OWNER_ONLY = stat.S_IRUSR | stat.S_IWUSR  # these files hold a private key
STORE_CERTIFICATES = {"application": "Support/StoreApplicationCertificate.cer", "installer": "Support/StoreInstallerCertificate.cer"}
SPARKLE_WORDS = ("Sparkle", "SPUUpdater", "SUFeedURL", "SUPublicEDKey", "appcast", "raw.githubusercontent.com")
NETWORK_LIBRARIES = ("Network.framework", "CFNetwork.framework", "WebKit.framework", "libcurl")
NETWORK_SYMBOL = re.compile(
    r"_(?:OBJC_CLASS_\$_(?:NSURLSession\w*|NSURLConnection|NSURLDownload|WKWebView)"
    r"|\$s10Foundation10URLSession\w*|\$s7Network\w*|nw_\w+|CFSocket\w*|CFStreamCreatePairWithSocket\w*"
    r"|socket|connect|getaddrinfo)$")
FILE_FOR_ALL = stat.S_IRGRP | stat.S_IROTH
FOLDER_FOR_ALL = FILE_FOR_ALL | stat.S_IXGRP | stat.S_IXOTH
SANDBOX = "com.apple.security.app-sandbox"


def update_texts(root):
    """The String Catalog keys of the update texts, read from the one file that defines them."""
    source = (pathlib.Path(root) / UPDATE_TEXTS).read_text(encoding="utf-8")
    keys = [re.sub(r"\\\([^)]*\)", "%@", key) for key in re.findall(r'localized:\s*"([^"]+)"', source)]
    if not keys:
        raise SystemExit(f"error: {UPDATE_TEXTS} defines no text, so nothing can prove that the store build has none")
    return keys


def stage(folder):
    """The copied Info.plist without its SU* keys, and the copied catalog without the update texts."""
    plist = folder / "Support/Info.plist"
    info = plistlib.loads(plist.read_bytes())
    plist.write_bytes(plistlib.dumps({key: value for key, value in info.items() if not key.startswith("SU")}))
    path = folder / "Support/Localizable.xcstrings"
    catalog = json.loads(path.read_text(encoding="utf-8"))
    for key in update_texts(folder):
        if key not in catalog["strings"]:
            raise SystemExit(f"error: the String Catalog has no «{key}»; run make strings")
        del catalog["strings"][key]
    path.write_text(json.dumps(catalog, ensure_ascii=False), encoding="utf-8")


def bundle_problems(app, texts):
    """What the files of a built app still hold of the direct download, one line each."""
    contents = app / "Contents"
    info = plistlib.loads((contents / "Info.plist").read_bytes())
    executable = contents / "MacOS" / info["CFBundleExecutable"]
    for key in info:
        if key.startswith("SU"):
            yield f"Info.plist sets {key}"
    for path in sorted(contents.rglob("*")):
        name = path.relative_to(app)
        if path.suffix in (".framework", ".xpc", ".app", ".dylib", ".bundle", ".appex"):
            yield f"{name} is nested code"
        elif path.is_file() and not path.is_symlink():
            data = path.read_bytes()
            for word in SPARKLE_WORDS:
                if word.encode() in data:
                    yield f"{name} holds «{word}»"
            for text in texts:
                if len(text) >= MINIMUM_SEARCHED_LENGTH and text.encode() in data:
                    yield f"{name} holds the update text «{text}»"
    others = [path for path in (contents / "MacOS").iterdir() if path != executable]
    if others:
        yield f"Contents/MacOS holds more than {executable.name}: {', '.join(sorted(path.name for path in others))}"
    tables = [*contents.rglob("*.strings"), *contents.rglob("*.stringsdict")]
    if not any(table.stem == "Localizable" for table in tables):
        yield "the bundle has no Localizable table to read"
    for table in tables:
        # plutil reads every form a compiled table takes: binary, XML and the old text one.
        text = subprocess.run(["plutil", "-convert", "json", "-o", "-", str(table)], capture_output=True, check=True)
        for key in json.loads(text.stdout):
            if key in texts:
                yield f"{table.relative_to(app)} holds the update text «{key}»"


def mode_problems(app):
    """Files only their owner can read: the installed app then fails its own signature check for other users."""
    for path in sorted([app, *app.rglob("*")]):
        if not path.is_symlink():
            wanted = FOLDER_FOR_ALL if path.is_dir() else FILE_FOR_ALL
            if path.stat().st_mode & wanted != wanted:
                yield f"{path.relative_to(app.parent)} is not readable by every user"


def code_problems(libraries, symbols):
    """Network code the executable links, from `otool -L` and `nm -u`."""
    for name in (*NETWORK_LIBRARIES, "Sparkle"):
        if name in libraries:
            yield f"the executable links {name}"
    for symbol in sorted(set(symbols.split())):
        if NETWORK_SYMBOL.match(symbol):
            yield f"the executable uses {symbol}"


def entitlement_problems(entitlements):
    if entitlements.get(SANDBOX) is not True:
        yield f"the signature lacks {SANDBOX}"
    for key in entitlements:
        if key.startswith(("com.apple.security.network.", "com.apple.security.temporary-exception.")):
            yield f"the signature asks for {key}"


def output(*command):
    return subprocess.run(command, capture_output=True, check=True).stdout


def check(app):
    info = plistlib.loads((app / "Contents/Info.plist").read_bytes())
    executable = str(app / "Contents/MacOS" / info["CFBundleExecutable"])
    signed = output("codesign", "-d", "--entitlements", "-", "--xml", str(app))
    return [
        *bundle_problems(app, update_texts(ROOT)),
        *mode_problems(app),
        *code_problems(output("xcrun", "otool", "-L", executable).decode(),
                       output("xcrun", "nm", "-u", "-j", executable).decode()),
        *entitlement_problems(plistlib.loads(signed) if signed else {}),
    ]


def number_problems(build, last):
    if not re.fullmatch(r"[1-9][0-9]*", build):
        yield f"the build number is a whole number, not «{build}»"
    elif int(build) <= last:
        yield (f"build {build} is not higher than {last}, the last one sent to the store ({LAST_BUILD}); "
               "raise the version with scripts/bump-version.sh")


def store_entitlements(profile, wanted, bundle_id, now):
    """`wanted` plus the two identifiers the profile gives the app; refuses a profile that does not fit it."""
    granted = profile.get("Entitlements", {})
    identifier = granted.get("com.apple.application-identifier", "")
    team = granted.get("com.apple.developer.team-identifier", "")
    problems = []
    if "OSX" not in profile.get("Platform", []):
        problems.append("the profile is not for macOS")
    if profile.get("ProvisionedDevices") or profile.get("ProvisionsAllDevices"):
        problems.append("the profile is for development or direct distribution, not for the Mac App Store")
    if not team or identifier != f"{team}.{bundle_id}":
        problems.append(f"the profile is for «{identifier}», not for {bundle_id}")
    if profile.get("ExpirationDate", now) <= now:
        problems.append("the profile has expired")
    for key in wanted:
        if key.startswith("com.apple.developer.") and granted.get(key) is not True:
            problems.append(f"the profile does not grant {key}; turn the capability on for the App ID and make it again")
    if problems:
        raise SystemExit("\n".join(f"error: {problem}" for problem in problems))
    return {**wanted, "com.apple.application-identifier": identifier, "com.apple.developer.team-identifier": team}


def split(pem, wanted):
    """Each identity of `wanted` (name -> public certificate, DER) as PEM text: its certificate and its key.

    Refuses a bundle with any other identity, so no other key ever enters the build's keychain.
    """
    kept = {}  # localKeyID -> its two blocks: openssl writes the same one before a key and its certificate
    for bag in re.split(r"(?m)^(?=Bag Attributes)", pem):
        block = re.search(r"-----BEGIN ([A-Z ]+)-----\n(.+?)-----END \1-----\n?", bag, re.S)
        mark = re.search(r"localKeyID: ([0-9A-F ]+)", bag)
        if block and mark:
            kind = "certificate" if block[1] == "CERTIFICATE" else "key"
            kept.setdefault(mark[1].strip(), {})[kind] = block
    found = {}
    for blocks in kept.values():
        if set(blocks) != {"certificate", "key"}:
            raise SystemExit("error: the bundle holds a certificate or a key without its other half; export it again")
        digest = hashlib.sha1(base64.b64decode(blocks["certificate"][2])).digest()
        name = next((name for name, der in wanted.items() if hashlib.sha1(der).digest() == digest), None)
        if name is None:
            raise SystemExit("error: the bundle holds an identity that is not one of the two store certificates; export only those")
        found[name] = blocks["certificate"][0].rstrip() + "\n" + blocks["key"][0].rstrip() + "\n"
    if missing := [name for name in wanted if name not in found]:
        raise SystemExit(f"error: the bundle lacks the {' and the '.join(missing)} certificate")
    return found


def main(arguments):
    if arguments[:1] == ["split"] and len(arguments[1:]) == 2:
        wanted = {name: (ROOT / path).read_bytes() for name, path in STORE_CERTIFICATES.items()}
        for name, text in split(pathlib.Path(arguments[1]).read_text(encoding="utf-8"), wanted).items():
            path = pathlib.Path(arguments[2]) / f"{name}.pem"
            with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, OWNER_ONLY), "w", encoding="utf-8") as file:
                file.write(text)
        return 0
    if len(arguments) != 2 or arguments[0] not in ("stage", "check", "number", "entitlements"):
        print(__doc__, file=sys.stderr)
        return 2
    command, value = arguments
    problems = []
    if command == "stage":
        stage(pathlib.Path(value))
    elif command == "check":
        problems = check(pathlib.Path(value))
    elif command == "number":
        problems = list(number_problems(value, int((ROOT / LAST_BUILD).read_text())))
    else:
        info = plistlib.loads((ROOT / "Support/Info.plist").read_bytes())
        wanted = plistlib.loads((ROOT / "Support/Leve.provisioned.entitlements").read_bytes())
        now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
        profile = plistlib.loads(pathlib.Path(value).read_bytes())
        sys.stdout.buffer.write(plistlib.dumps(store_entitlements(profile, wanted, info["CFBundleIdentifier"], now)))
    for problem in problems:
        print(f"error: {problem}", file=sys.stderr)
    if command == "check" and not problems:
        print(f"store build: ok, {value} holds no update code, key or text and no network code", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
