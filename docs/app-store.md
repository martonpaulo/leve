# App Store listing

Every text and answer App Store Connect asks for, for the Mac App Store version of Leve
([#56](https://github.com/martonpaulo/leve/issues/56)). The owner approved the texts
on 2026-12-23. They are in App Store Connect, on the version page and in App Information. The owner had
version 1.0.0 sent for review on 2026-12-25.

The listing describes the store version, which `scripts/package-store.sh` builds: no Sparkle and no
update check ([#55](https://github.com/martonpaulo/leve/issues/55)), and no pausing of media
([#53](https://github.com/martonpaulo/leve/issues/53)). When a feature changes, change the text here
in the same commit, and in App Store Connect. The texts say "the app", not its name.

The limits come from Apple's pages, read on 2026-12-23 and linked in each section.

## Contents

- [App information](#app-information)
- [Version information](#version-information)
- [Age rating](#age-rating)
- [App privacy](#app-privacy)
- [Export compliance](#export-compliance)
- [Notes for the reviewer](#notes-for-the-reviewer)
- [Screenshots](#screenshots)
- [Upload](#upload)
- [What is left before the review](#what-is-left-before-the-review)
- [Moving from 0.4.0](#moving-from-040)

## App information

Limits: [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information).

| Field | Limit | Value |
| --- | --- | --- |
| Name | 2 to 30 characters | `Leve: Meeting Alerts`, accepted by Apple. On the Mac the app stays `Leve` |
| Subtitle | 30 characters | `Never miss your next meeting` |
| Bundle ID | | `com.martonpaulo.leve` |
| SKU | cannot change later | `leve` |
| Apple ID of the app | set by Apple | `6851365784` |
| Primary language | | English (U.S.) |
| Primary category | | Productivity, as `LSApplicationCategoryType` in `Support/Info.plist` |
| Secondary category | optional | None |
| Content rights | | No: the app does not contain, show or access third-party content |
| License agreement | | Apple's standard agreement |
| Privacy policy URL | required | `https://leve.martonpaulo.com/privacy/`, saved in App Store Connect |
| Price | | Free, with no in-app purchase, saved in App Store Connect |
| Availability | | All countries and regions except China mainland: 174, saved in App Store Connect |
| Trader status | asked by the [European Union's rules](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements) | Not a trader |

## Version information

Limits: [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information).
[Review guidelines](https://developer.apple.com/app-store/review/guidelines/) 2.3.7 and 2.3.10 keep
prices, trademarks and other platforms out of these texts.

| Field | Limit | Value |
| --- | --- | --- |
| Version | the build's `CFBundleShortVersionString` | `1.0.0`. The page must show the same version as the build |
| Support URL | required, with a way to reach a person | `https://leve.martonpaulo.com/support/`, with GitHub issues as the contact |
| Marketing URL | optional | `https://leve.martonpaulo.com/` |
| Copyright | year and owner; Apple adds the symbol | `2026 Marton Paulo` |
| What's New | not asked for a first version | None |
| Sign-in required | | No |
| Release | | Manual, after approval |

### Promotional text

At most 170 characters.

```text
Your next event in one short line in the menu bar, and a calm full-screen alert just before it starts. For people who get lost in their work.
```

### Description

At most 4,000 characters, plain text.

```text
You sit down to work, look up, and the meeting started ten minutes ago. This app is for people who get deep into their work and lose track of time.

ONE SHORT LINE IN THE MENU BAR
"Free until 2:00 PM". "in 12 min". "20 min left". You see how much time you have without opening anything. The line never names the event, so a shared screen gives nothing away.

AN ALERT YOU CANNOT MISS
A notification comes a few minutes before each event. Just before the start, a calm full-screen alert covers every display in the color of the event's calendar, with a ring that counts down. Join the call with one click, or close the alert and go on.

TODAY, AND ONLY TODAY
The menu lists what is left of your day, with a Join button for events that have a video call link. All-day events have their own section and never interrupt you.

BREAKS THAT WAIT FOR THE RIGHT MOMENT
After 55 minutes of work, the screen asks you to stop, breathe and look away for 5 minutes. A break never covers an event or a call. Skip it, or take it later. You can change both times or turn breaks off.

HEAR THE TIME PASS
The app can say the time every 15, 30 or 60 minutes, and say the next event's name just before it starts. It stays quiet about the time during your events.

AS MUCH ATTENTION AS YOU WANT
Choose for each calendar: all alerts, no full screen, no alerts, or hidden. Hide or silence one event. Pause every alert for 30 minutes, for an hour or until tomorrow.

PRIVATE BY DESIGN
The app reads the calendars you already have in Calendar and never changes them. There is no account, no tracking and no analytics. Your events stay on your Mac.

It does not create or edit events, keep tasks, or show a week view. Your calendar app does that well.

Needs access to your calendars. The app is in English.
```

### Keywords

At most 100 bytes, separated by commas. No name of another app or company, and no word that the name
or the subtitle already has.

```text
calendar,reminder,menu bar,event,call,countdown,break,focus,time,schedule,agenda,hyperfocus,today
```

## Age rating

Questions: [Age ratings values and definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions).

| Group | Answer | Why |
| --- | --- | --- |
| In-app controls | No to each | No parental controls or age check |
| Capabilities | No to each | No web view, user content, social media, messages, shared location or advertising. A call link opens in another app |
| Mature themes, sexuality, violence, chance-based activities | None or No to each | There is no such content |
| Medical or treatment information | None | A break screen gives no medical information |
| Health or wellness topics | **Yes** | The app suggests a break and says "Stop. Breathe. Look away.", which can count as a self-care recommendation |

With this answer Apple's table gives 9+. The owner chose it on 2026-12-23.

## App privacy

Definition: [App privacy details](https://developer.apple.com/app-store/app-privacy-details/). "Collect"
means to send data off the device.

- **Do you or your third-party partners collect data from this app?** No. The label reads "Data Not Collected".
- **Tracking:** No.

Why this is true:

- `Support/PrivacyInfo.xcprivacy` declares no tracking, no tracking domain and no collected data. Its
  one reason, `CA92.1`, covers the app's own settings in `UserDefaults`.
- `Support/Leve.entitlements` asks for the App Sandbox and the calendars only. Without a network
  entitlement the store version cannot open a connection itself.
- Events stay in memory and settings stay on the Mac. To time breaks, `ActivityMonitor` reads how long
  the keyboard and pointer were idle and whether some app uses a microphone. It reads no key and no
  sound, and stores neither.
- A call link and Report a Bug open in the browser or the call's app, only when the person clicks.

## Export compliance

Page: [Export compliance](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance).
The app uses no encryption. `ITSAppUsesNonExemptEncryption` is `false` in `Support/Info.plist`, so App
Store Connect asks nothing for each build.

## Notes for the reviewer

At most 4,000 bytes. The contact's name, email and phone go only into App Store Connect, never into
this public repository.

```text
WHERE THE APP IS
This is a menu bar app. It has no main window and no Dock icon. After launch, look for the leaf in the menu bar (a moon outside working hours). Click it for today's events, then choose Settings for the options. No account or sign-in is needed.

WHY IT ASKS FOR FULL CALENDAR ACCESS
The app shows today's events and warns before each one starts, so it must read them. macOS lets an app read events only with full access. The app never creates, changes or deletes an event, and it sends no event anywhere.

SEE AN ALERT IN A FEW SECONDS, WITHOUT ANY EVENT
1. Click the menu bar item and choose Settings.
2. Open About and turn on "Show Debug tab".
3. Open Debug. Under "Try now", click Show beside "Full screen".
4. Press Esc or click Close to leave the alert.
For the whole path, click Add beside "Event in 2 minutes": the menu bar counts down, and the full-screen alert appears one minute before the start.

SEE A BREAK
Click the menu bar item and choose "Take a Break Now". Click "Skip This Break" to leave it.

THE FULL-SCREEN ALERT
It covers the displays only just before an event of the person's own calendar, or for a break. It can always be closed, and both can be turned off in Settings.
```

## Screenshots

Sizes: [Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications).
A Mac app needs 1 to 10 pictures, JPEG or PNG, of 1280 x 800, 1440 x 900, 2560 x 1600 or 2880 x 1800 pixels.

Every picture is in the light appearance, the whole screen, and its menu bar shows only Leve's item, Spotlight,
Control Center and the clock ([workbench#3205](https://github.com/martonpaulo/workbench/issues/3205)): take the
hand-made ones on `kerno`, the test machine that stays light. Recorded exception: the full-screen alert ignores
the appearance, so it follows the light wallpaper only.

| Order | Picture | How it is made |
| --- | --- | --- |
| 1 | The full-screen alert | `scripts/store-screenshots.sh` |
| 2 | The menu with today's events | By hand, from the store version |
| 3 | The break | `scripts/store-screenshots.sh` |
| 4 | Settings › Calendars | By hand, from the store version |

`scripts/store-screenshots.sh` writes `1-alert.png` and `2-break.png` into `artifacts/app-store/`, which
Git ignores, at 2880 x 1800. It draws the app's own views with an invented event, and never opens the
app, a window or the calendar. One thing differs from the screen: a plain light background stands
where the real alert shows the blurred desktop.

The menu is a native menu, and Settings needs the app's model, which reads the calendar. Neither can
be drawn this way. Take them from the store version
of [#55](https://github.com/martonpaulo/leve/issues/55), never in an account that holds real events:

1. Sign in to a macOS account made for this, with no calendar account in it, on a display set to 1440 x 900 at 2x,
   in the Light appearance, with only Leve, Spotlight, Control Center and the clock in the menu bar
   ([workbench#3205](https://github.com/martonpaulo/workbench/issues/3205)).
2. In Calendar, make two calendars, Work and Personal, and invented events for today: "Design review", "Lunch with Ana", "Weekly planning".
3. Install the store version there, open it and allow the calendar.
4. Open the menu, press Command + Shift + 3, and do the same with Settings › Calendars open.
5. Check that each picture is 2880 x 1800 and shows no real name, address or event.

If step 5 also gives a better alert or break, over a real desktop, use it in place of the drawn one.

## Upload

GitHub sends each version (owner, 2026-12-24, LEVE-10): the workflow
[`store-upload.yml`](../.github/workflows/store-upload.yml), run by hand on the current `main` commit. It
only validates; with `upload` on it also sends the build and commits `Support/LastStoreBuild`:

```bash
gh workflow run store-upload.yml -R martonpaulo/leve                  # build, sign and validate
gh workflow run store-upload.yml -R martonpaulo/leve -f upload=true   # and send it
```

It stops before the build and names each secret that is missing:

| Secret | What it holds |
| --- | --- |
| `STORE_CERTS_P12`, `STORE_CERTS_PASSWORD` | the Apple Distribution and Mac Installer Distribution identities, in one `.p12`, and its password. The workflow refuses a bundle with any other identity |
| `STORE_PROFILE_BASE64` | the Mac App Store provisioning profile, which holds no private key |
| `NOTARY_API_KEY`, `NOTARY_API_KEY_ID`, `NOTARY_API_ISSUER_ID` | the App Store Connect API key, the one that notarizes releases |

The two certificates are chosen by the fingerprint of `Support/StoreApplicationCertificate.cer` and
`Support/StoreInstallerCertificate.cer`, their public halves. A renewed certificate replaces its file here,
the profile and the secrets together. Both end on 2027-12-23, and so does the profile.

On a Mac, `make store-upload` builds the universal store version, checks it, signs it, makes the installer package,
has Apple validate it and uploads it. It submits nothing for review. `scripts/upload-store.sh
--validate-only` stops before the upload. It sent build 10000 on 2026-12-24. When something is missing it
stops and names it. It needs, on the Mac that runs it:

1. Those two certificates, with their keys, in the keychain.
2. `STORE_PROFILE`: a Mac App Store provisioning profile for `com.martonpaulo.leve`. The App ID needs the
   Communication Notifications capability, for the calendar's picture on a reminder.
3. `STORE_API_KEY_FILE`, `STORE_API_KEY_ID` and `STORE_API_ISSUER_ID`: an App Store Connect API key that may
   upload builds.

The app record exists ([#57](https://github.com/martonpaulo/leve/issues/57)). Its version page must show the
same version as the build.

Each upload needs a higher `CFBundleVersion` than the one before. `Support/LastStoreBuild` holds the last
one sent; the script refuses an equal or lower number, and writes the new one after an upload. Commit it.
A build that Apple refuses after the upload has used its number, so the next one takes a new version.

## What is left before the review

Nothing: version 1.0.0 with build 10000 was sent on 2026-12-25, on the owner's word, and reads "Waiting
for Review". A version goes for review only on the owner's word for that version. The release stays
manual: after Apple approves, the owner decides when it becomes public.

In App Store Connect since 2026-12-25: the App Privacy answer, Data Not Collected, is published; the
version page shows `1.0.0` and holds build 10000; the reviewer's contact is on the version page; the
four pictures are on the version page in the order of [Screenshots](#screenshots). All four come from
the store version on a real desktop in the Light appearance, with invented events only. They replaced
a dark set the same day.

## Moving from 0.4.0

People have 0.4.0 from the disk image or from Homebrew. It updates itself from `appcast.xml` and cannot
install the store version. When the store version is public, and not before:

1. Add one entry to `appcast.xml` with the store version's build number, a `<link>` to the App Store page
   and no `<enclosure>`. Sparkle treats an entry with no download as an announcement: 0.4.0 says that a
   new version exists and shows Learn More, which opens that page. `scripts/make-appcast.sh` writes only
   entries with a download, so this one is written by hand.
2. The page `/support/` tells the person what to do: quit the app, move it from Applications to the Bin,
   get the store version, open it. The settings stay. With Homebrew, `brew uninstall --cask leve`
   without `--zap`, because `--zap` also removes the settings.
3. Mark the cask as deprecated, with the App Store page as the reason, and change the install section of
   `README.md`. Keep the feed and the last disk image: an installed 0.4.0 still reads the feed.

What was seen on 2026-12-24, on macOS 27.3, with the signed store build in place of an installed 0.4.0
([#54](https://github.com/martonpaulo/leve/issues/54)): macOS moved the settings into the app's container,
Open at login stayed on, and the calendar access stayed allowed. Not seen yet: the same move with the copy
that the App Store installs, the entry of step 1 in an installed 0.4.0, and macOS 26.
