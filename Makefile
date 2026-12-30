# Task entry points: skill-deck's shared targets, plus Leve's own install targets. `make check` is
# the gate before every commit and the Validate workflow's job (AGENTS.md, "Build and validate").

.DEFAULT_GOAL := help

.PHONY: help build test kit-test gnome-test gnome-pack gnome-setup gnome-session-test lint format validate store-check check app dmg icon keys appcast strings store-upload install uninstall run clean

# Any compiler warning fails `build` and `test`: Package.swift turns warnings into errors, and
# scripts/fail-on-warnings.sh fails on any `warning:` line that still points into a project file.
CONFIGURATION ?= debug
SWIFT_SOURCES ?= Sources Tests
# Icon Composer's renderer, run from its real path: it finds icrtool beside itself.
ICTOOL ?= $(shell xcode-select -p)/../Applications/Icon Composer.app/Contents/Executables/ictool

GNOME_DATA := $(if $(XDG_DATA_HOME),$(XDG_DATA_HOME),$(HOME)/.local/share)

# FORCE=1 lets `app` and `dmg` replace their output; `install` always replaces the bundle.
FORCE ?=
FORCE_FLAG = $(if $(filter 1,$(FORCE)),--force,)

APP_BUNDLE := /Applications/Leve.app
LSREGISTER := /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

# -- Shared targets ------------------------------------------------------------

help: ## List the targets
	@awk 'BEGIN {FS = ":.*## "} \
		/^# -- / {n = $$0; gsub(/(^# -- | -+$$)/, "", n); printf "\n%s\n", n} \
		/^[a-z-]+:.*## / {printf "  make %-12s %s\n", $$1, $$2} \
		END {printf "\n"}' $(MAKEFILE_LIST)

build: ## Build (CONFIGURATION=debug|release); fails on any warning in a project file
	@scripts/fail-on-warnings.sh -- swift build -c $(CONFIGURATION)

test: ## Swift Testing suites; fail on any warning
	@scripts/fail-on-warnings.sh -- swift test

kit-test: ## Build LeveKit and run its tests only, on macOS or Linux; fail on any warning
	@scripts/kit-test.sh

# The GNOME extension (#50): its rules are held to the Kit by Tests/SharedCases/cases.json.
gnome-test: ## The GNOME extension's JavaScript tests in gjs, with the shared table of cases
	@scripts/gnome-test.sh

gnome-pack: ## Pack the GNOME extension into build/, for gnome-extensions install
	@mkdir -p build
	@gnome-extensions pack gnome/leve@martonpaulo --extra-source=lib --extra-source=icons --out-dir build --force

# The launcher is how Leve opens again after Quit Leve: an extension cannot put itself in the app list.
gnome-setup: gnome-pack ## Install the extension for this user, and Leve in GNOME's app list
	@gnome-extensions install --force build/leve@martonpaulo.shell-extension.zip
	@install -Dm644 gnome/leve.desktop $(GNOME_DATA)/applications/com.martonpaulo.leve.desktop
	@install -Dm644 site/assets/app-icon.png $(GNOME_DATA)/icons/hicolor/512x512/apps/com.martonpaulo.leve.png
	@echo "Installed. Log out and in, then open Leve from the app list."

gnome-session-test: ## Prove the extension in a separate headless GNOME Shell; pictures in artifacts/gnome-session
	@scripts/gnome-test.sh --session

lint: ## SwiftLint, then swift-format lint; read-only, fails on any finding
	@swiftlint lint --strict --quiet
	@swift format lint --strict --recursive $(SWIFT_SOURCES)

format: ## Rewrite the sources with swift-format (the only target that edits sources)
	@swift format format --in-place --recursive $(SWIFT_SOURCES)

validate: ## Repository invariants (scripts/validate.sh) and the fleet's layer, text, link, DRY, sleep, shortcut and text-width checks; no compiler, seconds
	@scripts/validate.sh
	@python3 scripts/swift_layers.py
	@python3 scripts/text_check.py .
	@python3 scripts/header_check.py
	@python3 scripts/issue_links.py .
	@out=$$(python3 scripts/dry_check.py 2>&1) || { echo "$$out"; exit 1; }
	@python3 scripts/sleep_guard.py .
	@python3 scripts/shortcut_check.py .
	@python3 scripts/croqui_check.py site

# The App Store build (#55), for this Mac's processor only: its package is signed and sent by store-upload.
store-check: ## Build the App Store version and prove it holds no update code, key or text and no network code
	@python3 -B scripts/store_build_test.py
	@scripts/package-store.sh --arch $(shell uname -m) >/dev/null

check: build lint test validate store-check ## Everything a commit needs, stopping at the first failure

app: ## build/Leve.app and its update zip, signed with the Keychain's Developer ID certificate (FORCE=1 replaces)
	@scripts/package-app.sh $(FORCE_FLAG)

# The app icon is authored as Support/AppIcon.icon; this renders its four appearances to check it,
# then regenerates the disk image's art from it.
icon: ## Render the app icon's appearances to artifacts/icon; regenerate the installer icon, DMG background and site icons
	@mkdir -p artifacts/icon
	@for r in Default Dark ClearLight TintedDark; do \
		"$(ICTOOL)" Support/AppIcon.icon --export-image --output-file "artifacts/icon/$$r.png" \
			--platform macOS --rendition $$r --width 512 --height 512 --scale 1 >/dev/null; done
	@echo "Wrote artifacts/icon/{Default,Dark,ClearLight,TintedDark}.png"
	@# The disk image's art, committed: the installer icon from the Default appearance, and the
	@# background at 1x and 2x (project-setup swift-apps.md, Make targets).
	@"$(ICTOOL)" Support/AppIcon.icon --export-image --output-file artifacts/icon/AppIcon-1024.png \
		--platform macOS --rendition Default --width 1024 --height 1024 --scale 1 >/dev/null
	@scripts/render-installer-icon.swift
	@scripts/render-dmg-background.swift
	@tiffutil -cathidpicheck artifacts/dmg-bg.png artifacts/dmg-bg@2x.png \
		-out Support/LeveInstallerBackground.tiff
	@# The site's icons, committed too; ImageMagick joins the three favicon sizes.
	@scripts/render-site-icons.swift
	@magick artifacts/icon/favicon-16.png artifacts/icon/favicon-32.png artifacts/icon/favicon-48.png site/favicon.ico

dmg: app ## The branded disk image artifacts/Leve-<version>.dmg from build/Leve.app (FORCE=1 replaces)
	@scripts/make-dmg.sh $(FORCE_FLAG)

store-upload: ## Sign, validate and upload the App Store version; names each certificate, profile or key that is missing
	@scripts/upload-store.sh

keys: ## Once per machine: check the Sparkle key in the login Keychain matches SUPublicEDKey
	@scripts/make-keys.sh

# For a rehearsal or a recovery; the release workflow calls make-appcast.sh itself.
VERSION ?=
BUILD_NUMBER ?=
ARCHIVE ?=
SIGNATURE ?=
appcast: ## Add one entry to appcast.xml (VERSION, BUILD_NUMBER, ARCHIVE, SIGNATURE)
	@scripts/make-appcast.sh --version "$(VERSION)" --build-number "$(BUILD_NUMBER)" \
		--archive "$(ARCHIVE)" --signature '$(SIGNATURE)'

# The compiler lists every String(localized:) key; the catalog keeps the English source strings.
strings: ## Refresh Support/Localizable.xcstrings from the app's String(localized:) calls
	@scripts/strings.sh

clean: ## Remove the SwiftPM build and build/
	swift package clean
	rm -rf .build build artifacts

# -- Leve targets --------------------------------------------------------------

# Notifications, calendar access and launch at login reach only a real bundle.
# `quit` returns before Leve exits; opening the new copy while the old one is still closing fails
# with LaunchServices error -600, so wait for the process to end (at most 5 seconds).
# Another signature makes macOS ask for its calendar, notification and Keychain access again, so
# install checks the built app's before it touches the installed one.
install: FORCE = 1
install: app ## Quit a running Leve, copy build/Leve.app into /Applications and open it
	@scripts/package-app.sh --check-signature build/Leve.app
	@-osascript -e 'quit app "Leve"' >/dev/null 2>&1
	@for i in $$(seq 1 25); do pgrep -x Leve >/dev/null || break; sleep 0.2; done
	@rm -rf $(APP_BUNDLE)
	@ditto build/Leve.app $(APP_BUNDLE)
	@-$(LSREGISTER) -f $(APP_BUNDLE) >/dev/null 2>&1
	@open $(APP_BUNDLE)
	@printf 'Installed and opened %s\n' "$(APP_BUNDLE)"

uninstall: ## Quit Leve and remove /Applications/Leve.app
	@-osascript -e 'quit app "Leve"' >/dev/null 2>&1
	@rm -rf $(APP_BUNDLE)
	@printf 'Removed %s\n' "$(APP_BUNDLE)"

run: build ## Run the debug executable, unbundled; calendar and notifications need `make install`
	@.build/debug/Leve
