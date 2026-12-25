# Contributing to Leve

## Quick Start

Xcode 26 or later, SwiftLint, and the swift-format bundled with Xcode.

```bash
git clone https://github.com/martonpaulo/leve.git && cd leve && make install
```

Leve opens in the menu bar and asks for calendar and notification access once.

## Commands

| Command | What it does |
| :--- | :--- |
| `make check` | Runs build, lint, tests, the repository checks and `make store-check`; the gate before every commit. Without the team's certificate it stops at that last step, which CI then runs for your pull request. |
| `make build` | Builds the package and fails on any warning. |
| `make test` | Runs the Swift Testing suites. |
| `make kit-test` | Builds the logic target `LeveKit` and runs its tests, without the app. It works on Linux too, with Swift 6.2 or later; there, use it and not a plain `swift build`, which deletes `Package.resolved`. |
| `make gnome-test` | Runs the GNOME extension's JavaScript tests in gjs, with the shared table of cases, and checks its settings schema. |
| `make gnome-pack` | Packs the GNOME extension into `build/leve@martonpaulo.shell-extension.zip`, for `gnome-extensions install`. |
| `make gnome-session-test` | Proves the extension in a separate headless GNOME Shell with a made-up calendar, in a throwaway folder, in about four minutes; pictures go to `artifacts/gnome-session/`. |
| `make lint` | Runs SwiftLint and swift-format lint without changing files. |
| `make format` | Rewrites the sources with swift-format. |
| `make validate` | Checks the version, build number, agent rules, the logic target's imports, the layers in `scripts/swift_layers.json` and the changelog. |
| `make app` | Builds and signs `build/Leve.app` and its update archive; `FORCE=1` replaces them. |
| `make store-check` | Builds the Mac App Store version, without Sparkle, into `build/store/`, and proves that it holds no update code, key or text and no network code. Signed as `make app`. |
| `make store-upload` | Signs, validates and uploads the Mac App Store version, or names each certificate, profile or key that is missing ([`docs/app-store.md`](docs/app-store.md#upload)). |
| `make dmg` | Builds the branded disk image `artifacts/Leve-<version>.dmg` from `build/Leve.app`, for a local rehearsal (Node 24 or older). |
| `make keys` | Checks once per Mac that the Sparkle key in the login Keychain matches `SUPublicEDKey`. |
| `make appcast` | Adds one entry to `appcast.xml`, for a rehearsal or a recovery; the release workflow does it itself. |
| `make install` | Builds Leve, replaces `/Applications/Leve.app` and opens it. |
| `make uninstall` | Quits Leve and removes it from `/Applications`. |
| `make icon` | Renders the four appearances of `Support/AppIcon.icon` into `artifacts/icon/`, and regenerates the disk image's icon and background in `Support/` and the site's icons in `site/`. Needs ImageMagick. Then run `scripts/social-card.sh`, which draws the icon on the social card. |
| `scripts/verify-minimum-macos.sh --app <App.app>` | Checks that everything in the packaged app runs on macOS 26, on Apple silicon and Intel. `make app` runs it on every build. |
| `scripts/validate-site.sh` | Checks the public page in `site/`: links, metadata, sitemap and the shared site library's files. |
| `make strings` | Refreshes `Support/Localizable.xcstrings` from the `String(localized:)` calls. |

## Secrets and variables

| Name | Where | What for |
| :--- | :--- | :--- |
| `DEVELOPER_ID_IDENTITY` | the shell; the release workflow sets its own | Optional. A Developer ID Application certificate, by name or SHA-1, to choose between several; unset, the script finds the only one in the Keychain. |
| `NOTARY_PROFILE` | the shell | The `notarytool` Keychain profile for a local notarization rehearsal; `skd-notary` by default. |
| `DEVELOPER_ID_CERT_P12`, `DEVELOPER_ID_CERT_PASSWORD` | GitHub secrets | The Developer ID Application certificate, as base64 `.p12`, and its password, for `release.yml`. |
| `NOTARY_API_KEY`, `NOTARY_API_KEY_ID`, `NOTARY_API_ISSUER_ID` | GitHub secrets | The team App Store Connect API key, for notarization in `release.yml` and `notary-check.yml`, and for the store build in `store-upload.yml`. |
| `PROVISIONING_PROFILE` | the shell | Optional. The path of the Developer ID provisioning profile, for a `make dmg` whose reminders show the calendar picture; without it they show a dot. |
| `DEVELOPER_ID_PROFILE_BASE64` | GitHub secret | The same profile, as base64, for `release.yml`, which stops without it. |
| `SPARKLE_PRIVATE_KEY` | GitHub secret | The EdDSA key that signs each update archive. |
| `STORE_PROFILE` | the shell | The path of the Mac App Store provisioning profile, for `make store-upload`. |
| `STORE_API_KEY_FILE`, `STORE_API_KEY_ID`, `STORE_API_ISSUER_ID` | the shell | The path, key ID and issuer ID of an App Store Connect API key that may upload builds, for `make store-upload`. |
| `STORE_CERTS_P12`, `STORE_CERTS_PASSWORD`, `STORE_PROFILE_BASE64` | GitHub secrets | The two Mac App Store certificates as one base64 `.p12`, its password, and the base64 provisioning profile, for `store-upload.yml`. |
| `HOMEBREW_TAP_TOKEN` | GitHub secret, optional | A fine-grained token with Contents read and write on `martonpaulo/homebrew-tap`, so `release.yml` bumps the cask. |
