# Changelog

Every notable change to Leve. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and Leve uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-24

### Added

- Leve on GNOME: a GNOME Shell extension for GNOME 51, installed from this repository. It shows the
  same line in the top bar, today's events with Join, a notification and a calm full screen on every
  monitor before each event, breaks, and the spoken time when a speech program is installed.

### Changed

- The app icon is a white leaf on solid deep teal, easier to read at small sizes.
- Leve for the Mac App Store, in preparation, has no update check and makes no network request: the App
  Store updates it. The direct download keeps Check for Updates….
- Leve for Mac runs in the App Sandbox, so macOS limits what it can reach. At the first launch, macOS
  moves the settings of an earlier version into Leve's own folder.

### Removed

- Pause Music and Videos on the Mac, with its notification and its fix in Settings, Breaks. Leve for
  Mac no longer asks for permission to control other apps. Leve on GNOME keeps the button.

### Fixed

- A one-minute break now comes. Before, with "Break for" set to 1 minute, the count started again
  every minute, on macOS too.
- Without access to the calendars, Settings, Calendars says that Leve needs access. Before, it said that
  the Mac had no calendar.

## [0.4.0] - 2026-12-22

### Changed

- Leve now runs on macOS 26 and later, on Macs with Apple silicon and on Intel Macs. It needed
  macOS 27 and Apple silicon before.

### Fixed

- On a small display, Settings moves up so that its lower part stays on the screen.

## [0.3.2] - 2026-12-05

The first published release of Leve. The 0.2.0, 0.3.0 and 0.3.1 releases stopped before they were
published, so 0.3.2 carries their changes.

### Added

- The break screen offers Pause Music and Videos whenever sound plays.
- Working hours in Settings, General, 9:00 AM to 6:00 PM from Monday to Friday by default. Outside
  them the menu bar leaf becomes a moon, and the menu says "Working until 6:00 PM" or "Off work
  until Mon 9:00 AM".
- An optional count of today's pending all-day events, such as "(2)", next to the menu bar icon.
- An optional "Nothing else today" beside the menu bar icon once no event with alerts is left today.
- A Hidden events section in the menu lists each event hidden today, and a click shows that one
  event again.
- Report a Bug… in Settings, About opens a bug form with Leve's and macOS's versions filled in.
- A website, <https://leve.martonpaulo.com/>.

### Changed

- The website is lighter and calmer: its background takes the app icon's color, the headlines are
  smaller and lighter, shadows are softer and sections rise into view more gently.
- The full screen and the break come in slowly, over about 2.5 seconds, and their sound rises
  from silence instead of starting at full volume.
- A break never pauses music or videos on its own; the "Pause music and videos" setting is gone,
  and only the break screen's button pauses them.
- The break screen's buttons read Skip This Break and Take It Later, with Pause Music and Videos on
  its own line below them. Take It Later no longer brings the break back after 5 minutes: "Break
  due" waits beside the menu bar icon until you choose Take a Break Now.
- When an app kept playing during a break, a notification after the break names it and opens the
  fix in Settings, Breaks. The fix shows there only while the problem exists.

## [0.2.0] - 2026-10-05

### Added

- The menu bar shows "Free until 2:00 PM", "in 12 min" or "20 min left", never an event's name.
- A notification a few minutes before each event, and a calm full-screen alert with a Join button
  just before it starts.
- Leve says the time on the half hour, says the next event two minutes before it starts, and
  stays quiet during events.
- Breaks: five minutes after 55 minutes of work, never during an event or a call.
- Breaks can pause Music, Spotify, TV and the videos in Brave, Chrome and Safari, when turned on in
  Settings, Breaks.
- One attention level per calendar: All alerts, No full screen, No alerts or Hidden.
- Automatic updates, and Check for Updates… in the menu and in Settings, About.
- A signed and notarized disk image on GitHub Releases, and a Homebrew cask:
  `brew install --cask martonpaulo/tap/leve`.
