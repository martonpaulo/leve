# Leve — product definition

What Leve is, who it is for, and where it stops. The working rules are in
[`AGENTS.md`](../AGENTS.md).

## Contents

- [What it is](#what-it-is)
- [Who it is for](#who-it-is-for)
- [The job](#the-job)
- [What it does](#what-it-does)
- [Feel](#feel)
- [What it will never do](#what-it-will-never-do)
- [On GNOME](#on-gnome)
- [How you know it worked](#how-you-know-it-worked)
- [Constraints](#constraints)
- [Accepted evidence gaps](#accepted-evidence-gaps)
- [Decisions](#decisions)

## What it is

An app that keeps today's time and today's events at the edge of your attention, so deep focus
never costs you a meeting. Leve has two shells over one core ([#50](https://github.com/martonpaulo/leve/issues/50)): a macOS menu bar app, and a
GNOME Shell extension that puts the same line in GNOME's top bar. Both take their decisions from the
same rules: what the line says, when to warn, when a break is due, and what each attention level
does. The Swift Kit owns them; the extension's JavaScript copy is held to it by one table of cases
that both test suites read. A difference between the two shells is written in
[On GNOME](#on-gnome) with its reason.

## Who it is for

People who hyperfocus at the computer, lose track of time, and miss meetings.

## The job

Know, at a glance, whether a meeting is coming, whether one is happening, and when the next free
stretch ends; hear the time pass on the half hour; and be pulled out of the work when a meeting
starts. Today the owner relies on Smart Desk, which grew into a task manager with a sidebar,
pages, CloudKit sync and an iOS app, and whose code nobody wants to work on any more. Leve keeps
only its event alerts.

## What it does

- Shows one short line in the menu bar: "Free until 2:00 PM", "in 12 min", or "20 min left". It
  never names the event there, so a shared screen does not show it (Decided on [#4](https://github.com/martonpaulo/leve/issues/4)); the menu does.
  A General setting leaves only the leaf when nothing is close (Decided on [#10](https://github.com/martonpaulo/leve/issues/10)). Once no event is
  left today the leaf stands alone, unless a separate General setting writes "Nothing else today"
  beside it (Decided on [#16](https://github.com/martonpaulo/leve/issues/16)).
- Shows off-work time: outside the working hours set in Settings › General, 9:00 to 18:00 from
  Monday to Friday by default, the leaf in the menu bar becomes a moon, and the menu says "Working
  until 6:00 PM" or "Off work until Mon 9:00 AM". A General setting turns it off (Decided on [#17](https://github.com/martonpaulo/leve/issues/17)).
- Lists today's remaining events in the menu, with a Join button for Google Meet, Teams, Zoom and
  Webex links.
- Lists all-day events in their own section below, without alerts; Dismiss hides one for the day,
  and a General setting turns the section off. An opt-in General setting counts the ones still
  pending, as "(2)", beside the menu bar icon ([#14](https://github.com/martonpaulo/leve/issues/14)).
- Sends a notification a few minutes before each event.
- Covers every display with a calm full-screen alert just before an event, washed in its
  calendar's color with a ring that counts down to the start, until the owner joins or closes it.
- Says the time as a clock does, "It's 10 o'clock" or "It's 10:30", with no AM or PM.
- Asks for a break after 55 minutes of work: "Stop. Breathe. Look away." for 5 minutes over a
  slowly breathing circle and a short music-box phrase, with Skip This Break and Take It Later. Take It Later hides the
  break and leaves "Break due" beside the menu bar icon until the owner takes it with "Take a
  Break Now"; it never comes back full screen on its own (Decided on [#19](https://github.com/martonpaulo/leve/issues/19)). When sound plays as
  the break starts, a third button, Pause Music and Videos, pauses it (Decided on [#13](https://github.com/martonpaulo/leve/issues/13)). On by
  default, with its
  own Settings tab. Time away from the Mac counts as a break. "Take a Break Now" in the menu starts
  one at once, and it counts like the others (Decided on [#9](https://github.com/martonpaulo/leve/issues/9)).
  Breaks never cover an event or a call (a microphone in use), but that time counts as work, so a
  break that falls due during it appears right after.
  A break never pauses sound on its own: only that button pauses Music, Spotify and TV and the
  playing videos of every Brave, Chrome and Safari tab, with Apple Events; it never resumes them
  and never opens an app (Decided on [#2](https://github.com/martonpaulo/leve/issues/2), [#20](https://github.com/martonpaulo/leve/issues/20)). When an app kept
  playing, a notification after the break names it, and clicking it opens Settings › Breaks at
  the fix: the browser's "Allow JavaScript from Apple Events", or Leve allowed in System Settings ›
  Automation. That fix shows in Settings only while the problem exists, and the same unchanged
  problem is notified again only after 7 days (Decided on [#12](https://github.com/martonpaulo/leve/issues/12)).
- Says the time on the half hour (or every 15 or 60 minutes) between chosen hours, 8:00 to 20:00
  by default, and stays quiet during events.
- Says the next event's name a couple of minutes before it starts ("Standup in 2 minutes"), at
  any hour.
- Lets the owner silence or hide one event, stop the full screen for one event, pause everything
  for a while, and choose how much attention each calendar gets.

## Feel

Leve must feel light: few words, few choices, native controls, soft colors, no badges and no red.
Every surface answers one question. A new option has to remove more effort than it adds.

## What it will never do

- **No tasks, notes or editing of events.** Calendar owns the events; Leve only reads them. Tasks
  are why Smart Desk became too heavy.
- **Nothing beyond today.** Leve plans today's events only; tomorrow starts at midnight. The one
  exception is the first hour after midnight, loaded so an event at 00:05 is still warned about,
  and never listed. A week view is a calendar app's job.
- **No main window.** The menu bar item and Settings are the whole interface, so there is nothing
  to keep open or arrange.
- **No sync, account or server.** Settings live on this Mac. iOS and notes may return later as a
  separate decision, not as hidden scope now.
- **No telemetry.** The only network request is Sparkle's update check against Leve's feed on
  GitHub; nothing about the person, the Mac or the calendars leaves it ([#7](https://github.com/martonpaulo/leve/issues/7)). The Apple Events that
  pause media stay on the Mac ([#2](https://github.com/martonpaulo/leve/issues/2)). The GNOME extension makes no network request at all ([#50](https://github.com/martonpaulo/leve/issues/50)).

## On GNOME

The extension does what the macOS app does, with GNOME's own parts ([#50](https://github.com/martonpaulo/leve/issues/50)). Each part, and what is
missing and why:

- **Top bar line, icon, moon off work, menu with today's events, all-day section, Join, hidden
  events, Pause Alerts, Take a Break Now:** as on macOS, in the extension's own panel button and menu.
- **Calendars:** read, read-only, from Evolution Data Server, where GNOME keeps its calendars and
  online accounts. An event declined by the owner is left out only when the calendar names its
  owner's address; a local calendar names none.
- **Notification:** GNOME's notifications, with Join. GNOME has no time-sensitive delivery, so there
  is no "Show notifications during Focus"; Do Not Disturb holds the banner back.
- **Full-screen alert and break:** drawn by the extension over every monitor, the content on one.
  The countdown is a line of text, not a ring, and the sound is the sound theme's, without the rising
  bowl tone and music-box phrase of macOS.
- **Breaks:** after 55 minutes of work, from the same rules. They stay off while GNOME's own break
  reminders (Settings › Wellbeing) are on, and the Breaks page says so: two break screens would
  compete, and GNOME's knows nothing of meetings.
- **Spoken time and spoken events:** through a speech program, Speech Dispatcher (`spd-say`) or eSpeak
  NG (`espeak-ng`), which GNOME does not include. Without one, the Alerts page says that it is
  missing, and nothing is spoken. There is no voice choice.
- **Pause Music and Videos:** pauses every player that plays through MPRIS, the standard media
  interface of Linux players and browsers. An app without MPRIS keeps playing. MPRIS asks for no
  permission, so there is no "kept playing" notification and no fix in Settings ([#12](https://github.com/martonpaulo/leve/issues/12) is macOS only).
- **A microphone in use means a call:** read from the sound server through GNOME Shell's own mixer,
  as its microphone icon does.
- **Attention for each calendar, working hours, pause, per-event choices:** in the extension's
  preferences and its GSettings. "Hide All Repeats" and "Dismiss All Repeats" are not on GNOME yet.
- **Not on GNOME:** updates (Sparkle is macOS only; the extension is installed again from this
  repository), Open at login (an extension runs with the session), Report a Bug and the Debug tab.
- GNOME 51 only, installed from this repository; it is not published on
  extensions.gnome.org, and that is not planned (owner, 2026-12-23).

## How you know it worked

The owner stops missing meetings while working, and does not open Calendar to check what is next.

## Constraints

- macOS 26 or later, on Apple silicon and Intel, in one universal app ([#47](https://github.com/martonpaulo/leve/issues/47)).
  Built with SwiftPM (tools 6.2) and the newest SDK; `scripts/verify-minimum-macos.sh` refuses a
  packaged app that needs more.
- Calendar access through EventKit (read-only) and notifications through UserNotifications.
- On GNOME: GNOME Shell 51, calendars through Evolution Data Server (read-only), notifications
  through GNOME's message tray, settings in the extension's GSettings. No binary in the extension.
- Distributed directly, like WindowHop: a Developer ID signed and notarized disk image on GitHub
  Releases, the Homebrew cask `martonpaulo/tap/leve`, and Sparkle updates ([#7](https://github.com/martonpaulo/leve/issues/7)). The release policy
  is in [`AGENTS.md`](../AGENTS.md).

## Accepted evidence gaps

- Manual screen-reader passes are not run; the view code, reviewed in each change, is the
  accessibility evidence ([martonpaulo/skill-deck#266](https://github.com/martonpaulo/skill-deck/issues/266)).
- "Show notifications during Focus" appears only when macOS reports time-sensitive notifications
  as supported. A locally signed build without the time-sensitive entitlement reports them as not
  supported, so the option stays hidden.

## Decisions

The history of every product decision is in [`decisions.md`](decisions.md).
