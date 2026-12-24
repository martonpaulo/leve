# Leve on GNOME

The GNOME Shell extension, the second shell over Leve's core ([#50](https://github.com/martonpaulo/leve/issues/50)).
The product rules are in [`docs/product.md`](../docs/product.md), the architecture in
[`docs/architecture.md`](../docs/architecture.md).

## Layout

- `leve@martonpaulo/` is the extension, named by its UUID so that the folder installs as it is.
- `leve@martonpaulo/lib/rules.js` is the JavaScript copy of `Sources/LeveKit`; `zone.js` reads
  wall-clock time as Foundation's `Calendar` does. `copy.js` holds every visible word, as
  `Copy.swift` does on macOS, in English. `parts.js` holds the GNOME-only decisions.
  These four files import nothing from `gi://`, so the tests run them in any engine.
- `lib/controller.js` is the coordinator, as `AppModel.swift` is on macOS; the other `lib/` files read
  GNOME (Evolution Data Server, MPRIS, the sound server, a speech program) and draw.
- `leve.desktop` is Leve in GNOME's app list, put there by `make gnome-install`. It turns the extension
  on, which is how Leve opens again after Quit Leve.
- `tests/` holds the JavaScript tests, run by `scripts/gnome-test.sh`; `tests/session/` holds what
  `scripts/gnome-test.sh --session` uses in its throwaway GNOME session.

## Rules

- **One rule, one owner.** The Swift Kit owns every rule. Change it there first, then in
  `lib/rules.js`, then in `Tests/SharedCases/cases.json`, which both test suites read; the Kit's
  `SharedCaseTests.swift` checks every expected value against the Kit. A difference between the two
  shells is written in `docs/product.md` with its reason. `dry-check.json` `twins` names each rule.
- **GNOME's review rules hold**, though the extension is installed from this repository only
  ([review guidelines](https://gjs.guide/extensions/review-guidelines/review-guidelines.html)):
  nothing is created before `enable()`; `disable()` releases every actor, signal, timer, modal grab
  and process; no binary, no deprecated module, no excessive log; no event title in the log.
- **GNOME 51 only** in `metadata.json`, the version tested. Add a version only after the session
  test passes on it.
- **Read-only calendars.** Leve never writes to Evolution Data Server.
- A process is started only through `Gio.Subprocess` with an argument list, never a shell.
- The settings schema compiles with `glib-compile-schemas --strict`; `scripts/gnome-test.sh` checks it.

## Checks

- `make gnome-test`: the JavaScript tests and the schema, in seconds. CI runs it in the `gnome` job.
- `make kit-test`: the Swift side of the shared table, on macOS or Linux.
- `make gnome-session-test`: a separate headless GNOME Shell under its own D-Bus session, with HOME
  and the XDG folders in a throwaway folder, about four minutes. Never install, enable or configure
  the extension in the session in use to test it. Pictures go to `artifacts/gnome-session/`.
