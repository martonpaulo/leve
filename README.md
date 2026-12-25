<!-- header:start: written by readme_header.py from product.json; never edit by hand -->

<div align="center">

<a href="https://leve.martonpaulo.com/"><img src="site/social-card.jpg" width="100%" alt="Leve&#x27;s icon and name, the words Deep focus never costs you a meeting, and Free for Mac and GNOME, beside a countdown ring that says Meeting in 0:42, with a leaf at the end of the time left."></a>

# Leve

Today's time and today's events at the edge of your attention, in the macOS menu bar, so deep focus never costs you a meeting.

<a href="https://github.com/martonpaulo/leve/releases/latest"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/header/download-for-mac-dark.svg"><img src="docs/readme/header/download-for-mac-light.svg" height="66" align="middle" alt="Download for Mac"></picture></a> &nbsp; <a href="https://github.com/martonpaulo/leve#on-gnome"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/header/install-on-gnome-dark.svg"><img src="docs/readme/header/install-on-gnome-light.svg" height="56" align="middle" alt="Install on GNOME"></picture></a> &nbsp; <a href="https://leve.martonpaulo.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/header/website-dark.svg"><img src="docs/readme/header/website-light.svg" height="56" align="middle" alt="Visit the Website"></picture></a>

<a href="https://github.com/martonpaulo/leve/releases"><img src="https://img.shields.io/github/v/release/martonpaulo/leve?label=version&amp;style=flat&amp;labelColor=30363d&amp;color=0b6f7a" height="20" alt="version"></a>
<a href="https://github.com/martonpaulo/leve/releases"><img src="https://img.shields.io/github/release-date/martonpaulo/leve?label=released&amp;style=flat&amp;labelColor=30363d&amp;color=0b6f7a" height="20" alt="released"></a>
<a href="https://github.com/martonpaulo/leve#requirements"><img src="https://img.shields.io/badge/works%20with-macOS%2026%2B%2C%20GNOME%2051-0b6f7a?style=flat&amp;labelColor=30363d" height="20" alt="works with macOS 26+, GNOME 51"></a>

<a href="https://github.com/martonpaulo/leve/actions/workflows/validate.yml"><img src="https://img.shields.io/github/actions/workflow/status/martonpaulo/leve/validate.yml?branch=main&amp;style=flat&amp;labelColor=30363d&amp;label=validate" height="20" alt="validate"></a>
<a href="https://github.com/martonpaulo/leve/actions/workflows/deploy.yml"><img src="https://img.shields.io/github/actions/workflow/status/martonpaulo/leve/deploy.yml?branch=main&amp;style=flat&amp;labelColor=30363d&amp;label=deploy" height="20" alt="deploy"></a>

</div>

<!-- header:end -->

## Why Leve

When you hyperfocus, time disappears. Leve keeps it in view without asking for attention:

- The menu bar says **"Free until 2:00 PM"**, **"in 12 min"** or **"20 min left"**, never the
  event's name, so it is safe on a shared screen.
- A **notification** arrives a few minutes before each event.
- A calm **full-screen alert** covers every display just before an event, with a Join button, until
  you join or close it.
- Leve **says the time** on the half hour during the day, **says the next event** two minutes
  before it starts, and **stays quiet during events**.

It reads today's events only, never changes your calendars, and has no window to manage.

## Requirements

macOS 26 or later, on a Mac with Apple silicon or an Intel processor.

## Install

Download `Leve-<version>.dmg` from the
[latest release](https://github.com/martonpaulo/leve/releases/latest), open it, and drag Leve to
Applications. The disk image is signed and notarized, and Leve updates itself. A version
for the Mac App Store is in preparation; the App Store will update that one.

Or install it with [Homebrew](https://brew.sh):

```bash
brew install --cask martonpaulo/tap/leve
```

If Leve is already installed from the disk image, let Homebrew manage that copy:

```bash
brew install --cask --adopt martonpaulo/tap/leve
```

Or build it from source, with Xcode 26 or later ([`CONTRIBUTING.md`](CONTRIBUTING.md)):

```bash
git clone https://github.com/martonpaulo/leve.git
cd leve
make install
```

## On GNOME

Leve also runs on GNOME 51, as a GNOME Shell extension over the same rules ([#50](https://github.com/martonpaulo/leve/issues/50)). It is installed
from this repository; it is not on extensions.gnome.org. With `gjs` and GNOME's tools installed:

```bash
git clone https://github.com/martonpaulo/leve.git
cd leve
make gnome-install
```

Log out and in, then open **Leve** from the app list, like any other app. Its preferences open from
the menu's **Settings…**. **Quit Leve**, the menu's last item, turns it off until you open it again.

What differs on GNOME, and why:

- **Calendars** come from Evolution Data Server: add accounts in Settings › Online Accounts.
- **Spoken time** needs a speech program, which GNOME does not include: install Speech Dispatcher
  (`spd-say`) or eSpeak NG (`espeak-ng`). Without one, the Alerts page says so and Leve stays quiet.
- **Breaks** stay off while GNOME's own break reminders (Settings › Wellbeing) are on, so two break
  screens never compete; the Breaks page says so.
- **Pause Music and Videos** is on GNOME only: when a player plays, the break screen offers it, and it
  pauses the players and browsers that use MPRIS, Linux's standard media interface. An app without it
  keeps playing.
- **Missing on GNOME:** updates (the extension is installed again from this repository), the rising
  bowl tone and the countdown ring of the full screen (a sound-theme sound and a countdown line
  instead), the voice choice, "Show notifications during Focus" (GNOME has no time-sensitive
  delivery), "Hide All Repeats", Open at login (an extension runs with the session), Report a Bug
  and the Debug tab. The full list is in [`docs/product.md`](docs/product.md#on-gnome).

To remove it, with its entry in the app list:

```bash
gnome-extensions uninstall leve@martonpaulo
rm ~/.local/share/applications/com.martonpaulo.leve.desktop
rm ~/.local/share/icons/hicolor/512x512/apps/com.martonpaulo.leve.png
```

## Use it

Click the leaf in the menu bar:

- **Today** lists the events that have not ended. Open one to join its call, turn off its alerts or
  its full screen, or hide it.
- **Pause Alerts** stops notifications, the full screen and the spoken time for 30 minutes, an hour,
  or until tomorrow.
- **Take a Break Now** starts a break at once, when breaks are on. After **Take It Later** on the break
  screen, "Break due" stays beside the icon until you take it.
- **Check for Updates…** (not in the Mac App Store version), **Settings…**
  (<kbd>⌘</kbd> <kbd>,</kbd>) and **Quit Leve** (<kbd>⌘</kbd> <kbd>Q</kbd>).

In the full-screen alert, <kbd>Return</kbd> joins the call and <kbd>Esc</kbd> closes it.

### Settings

- **General:** open at login, how early the menu bar countdown starts, whether it shows "Free
  until", and the Calendar and Notifications permissions.
- **Alerts:** when the notification and the full screen arrive; how often, between which hours and
  in which voice Leve says the time; whether it says upcoming events.
- **Breaks:** whether Leve asks for breaks, after how much work and for how long, and the soft
  sound.
- **Calendars:** for each calendar, All alerts, No full screen, No alerts, or Hidden.
- **About:** the version, and whether Leve checks for updates automatically (not in the Mac App Store
  version).

## Privacy

Leve reads today's events from the calendars on this Mac and keeps its settings on this Mac. The
only thing it sends over the network is the update check: it reads Leve's update feed on its site, served by GitHub,
once a day or when you choose Check for Updates…. Nothing about you, your Mac or your calendars
leaves it. Turn automatic checks off in Settings ▸ About. The Mac App Store version has no update check
and makes no network request.

## Limitations

- Today only: nothing about tomorrow until midnight.
- No tasks, notes or event editing.
- Cancelled invitations and events you declined are left out.

## Uninstall

Quit Leve and move it from Applications to the Bin. With Homebrew, this also removes its settings:

```bash
brew uninstall --zap --cask leve
```

For a build from source, run `make uninstall`. Then remove Leve from System Settings ▸ General ▸
Login Items if you turned on "Open Leve at login".

## For developers

Commands and conventions are in [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`AGENTS.md`](AGENTS.md).
What Leve is and is not is in [`docs/product.md`](docs/product.md).

## License

[MIT](LICENSE) © 2026 Marton Paulo.
