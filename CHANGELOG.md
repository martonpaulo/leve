# Changelog

Every notable change to Leve. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and Leve uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- The break screen offers Pause Music and Videos whenever sound plays.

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
