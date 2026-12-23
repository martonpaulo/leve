# Leve architecture and patterns

The modules and patterns every change follows, moved from `AGENTS.md`.

- **`LeveKit`** holds every rule as pure value types and imports only Foundation:
  `MenuBarStatus`, `AlertPlanner`, `EventAttention`, `SpokenTime`, `MeetingLink`, `BreakTracker`, `OverlayDisplay`, `MediaPause`, `WorkHours`, `BugReport`. A new rule goes
  there with a Swift Testing test; the app target only reads the system and draws.
- **`LeveKit` also builds and is tested on Linux** (`make kit-test`,
  [#46](https://github.com/martonpaulo/leve/issues/46)). Only `MeetingLink` differs: Linux has no `NSDataDetector`,
  so a pattern finds the links, and the same tests hold both to the same answers. `scripts/swift_layers.py`
  fails when a Kit file imports an app framework; its rules are in `scripts/swift_layers.json`.
- **Two shells over one core** ([#50](https://github.com/martonpaulo/leve/issues/50)). The GNOME Shell extension in `gnome/leve@martonpaulo`
  is the second shell. GNOME's rules forbid a binary in an extension, so the rules are written again
  in JavaScript (`lib/rules.js`, `lib/zone.js`). `Tests/SharedCases/cases.json` holds both copies to
  the same answers: `SharedCaseTests.swift` checks every expected value against the Kit, and
  `gnome/tests/cases.test.js` checks the JavaScript copy; `dry-check.json` `twins` names each rule.
  A rule changes in the Kit first. `lib/controller.js` is the extension's `AppModel`. Its own rules
  are in [`gnome/AGENTS.md`](../gnome/AGENTS.md).
- **`AppModel`** is the one coordinator: a minute tick drives the menu bar text, the full-screen
  alert and the spoken time; notifications are scheduled ahead and replanned when a setting, an
  override, the pause or the calendar changes.
- **Today only.** `CalendarStore` fetches the current day, plus the timed events of tomorrow's
  first hour for their alerts only; `AppModel` reloads it on the first tick of a new day, on wake
  and on a time-zone change. The menu lists today alone.
- **Settings** have one owner, `Preferences`, with `leve.<name>.v1` keys; per-event choices live in
  `OverrideStore` and expire with their event.
- **Copy** lives only in `Copy.swift`. **Shell** surfaces follow the `skd-macos-app-shell` standard
  (menu-style `MenuBarExtra`, `SMAppService` login item).
- **Settings follow WindowHop's pattern** (`martonpaulo/windowhop`, `SettingsWindow.swift`): an
  AppKit toolbar `NSTabViewController` that activates and becomes key, panes as tall as their
  content (`settingsPane()`), notes in `settingsNote()`, a status row first, a Permissions section
  with Allowed / Not allowed, and Restore Defaults… / Quit Leve… last. A new pane or row matches it.
- **Feel:** light. Native controls, soft colors, no badges or red, one question per surface
  (`docs/product.md`, Feel).
- Smart Desk (`martonpaulo/smart-desk`) is the reference project for event logic only, never for
  its interface.
