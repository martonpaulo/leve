#!/usr/bin/env bash
# Builds, signs, validates and uploads Leve to App Store Connect (#55). It submits nothing for review.
#   scripts/upload-store.sh                 build, sign, validate and upload
#   scripts/upload-store.sh --validate-only stop after Apple's validation
#
# It needs, and names each one that is missing before it builds anything:
#   - in the keychain, the «Apple Distribution» and «Mac Installer Distribution» certificates whose public
#     halves are Support/StoreApplicationCertificate.cer and Support/StoreInstallerCertificate.cer;
#   - STORE_PROFILE, the path of the Mac App Store provisioning profile of com.martonpaulo.leve;
#   - STORE_API_KEY_FILE, STORE_API_KEY_ID and STORE_API_ISSUER_ID, an App Store Connect API key.
# Nothing of them is printed or enters the repository. After an upload it writes the build number to
# Support/LastStoreBuild: commit that file, because the next upload must have a higher one.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/cli.sh"
cd "$(dirname "$0")/.."

usage() { echo "usage: scripts/upload-store.sh [--validate-only]" >&2; }
validate_only=0
case ${1:-} in
  '') ;;
  --validate-only) validate_only=1 ;;
  --help) usage; exit 0 ;;
  *) usage; exit 2 ;;
esac

build=$(plutil -extract CFBundleVersion raw "$PLIST")
python3 scripts/store_build.py number "$build"

# The SHA-1 of the identity whose public half is the file $1, when the keychain holds it and it is valid.
# By fingerprint, never by name: two certificates can share a name.
missing=()
certificate() {
  local wanted
  wanted=$(openssl x509 -inform DER -in "$1" -noout -fingerprint -sha1 | cut -d= -f2 | tr -d ':')
  [[ $wanted =~ ^[0-9A-F]{40}$ ]] || die "no fingerprint could be read from $1"
  security find-identity -v 2>/dev/null | awk -v wanted="$wanted" '$2 == wanted { print $2 }' | sort -u
}
application=$(certificate Support/StoreApplicationCertificate.cer)
installer=$(certificate Support/StoreInstallerCertificate.cer)
[[ -n $application ]] || missing+=('the Apple Distribution certificate of Support/StoreApplicationCertificate.cer, valid and with its key, in the keychain')
[[ -n $installer ]] || missing+=('the Mac Installer Distribution certificate of Support/StoreInstallerCertificate.cer, valid and with its key, in the keychain')
[[ -f ${STORE_PROFILE:-} ]] || missing+=('STORE_PROFILE, the path of the Mac App Store provisioning profile')
[[ -f ${STORE_API_KEY_FILE:-} ]] || missing+=('STORE_API_KEY_FILE, the path of the App Store Connect API key')
[[ -n ${STORE_API_KEY_ID:-} ]] || missing+=('STORE_API_KEY_ID')
[[ -n ${STORE_API_ISSUER_ID:-} ]] || missing+=('STORE_API_ISSUER_ID')
if (( ${#missing[@]} )); then
  echo 'error: the store build cannot be signed and sent. Missing:' >&2
  printf '  - %s\n' "${missing[@]}" >&2
  exit 1
fi

work=$(mktemp -d)
trap '/bin/rm -rf "$work"' EXIT
security cms -D -i "$STORE_PROFILE" >"$work/profile.plist"
python3 scripts/store_build.py entitlements "$work/profile.plist" >"$work/Leve.entitlements"

app=$(scripts/package-store.sh)
# Every user of the Mac must read it: Apple refuses a package holding a file only its owner reads.
install -m u=rw,go=r "$STORE_PROFILE" "$app/Contents/embedded.provisionprofile"
xattr -cr "$app"
codesign --force --sign "$application" --options runtime --entitlements "$work/Leve.entitlements" "$app" >&2
codesign --verify --deep --strict "$app" >&2
python3 scripts/store_build.py check "$app"

package=build/store/Leve-$build.pkg
rm -f "$package"
productbuild --component "$app" /Applications --sign "$installer" "$package" >&2
pkgutil --check-signature "$package" >&2

key=(--api-key "$STORE_API_KEY_ID" --api-issuer "$STORE_API_ISSUER_ID" --p8-file-path "$STORE_API_KEY_FILE")
xcrun altool --validate-app "$package" "${key[@]}" >&2
if (( validate_only )); then
  echo "App Store Connect validated $package. Nothing was uploaded." >&2
  exit 0
fi
xcrun altool --upload-package "$package" "${key[@]}" >&2
printf '%s\n' "$build" >Support/LastStoreBuild
echo "Uploaded build $build. Commit Support/LastStoreBuild." >&2
