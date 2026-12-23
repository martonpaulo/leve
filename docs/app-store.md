# App Store listing

Every text and answer App Store Connect asks for, for the Mac App Store version of Leve
([#56](https://github.com/martonpaulo/leve/issues/56)). Nothing here is submitted yet, and the owner
has not approved it yet.

The listing describes the store version, which `scripts/package-store.sh` builds: no Sparkle and no
update check ([#55](https://github.com/martonpaulo/leve/issues/55)), and no pausing of media
([#53](https://github.com/martonpaulo/leve/issues/53)). When a feature changes, change the text here
in the same commit. Only the Name field holds the app's name: the other texts say "the app" or
nothing, so a different name changes one line.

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
- [What the owner decides](#what-the-owner-decides)

## App information

Limits: [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information).

| Field | Limit | Value |
| --- | --- | --- |
| Name | 2 to 30 characters | **Waits for the owner.** `Leve`, or `Leve: Meeting Alerts` if Apple says it is taken |
| Subtitle | 30 characters | `Never miss your next meeting` |
| Bundle ID | | `com.martonpaulo.leve` |
| SKU | cannot change later | `leve-macos` |
| Primary language | | English (U.S.) |
| Primary category | | Productivity, as `LSApplicationCategoryType` in `Support/Info.plist` |
| Secondary category | optional | None |
| Content rights | | No: the app does not contain, show or access third-party content |
| License agreement | | Apple's standard agreement |
| Privacy policy URL | required | `https://leve.martonpaulo.com/privacy/` |
| Price | | Free, with no in-app purchase |

## Version information

Limits: [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information).
[Review guidelines](https://developer.apple.com/app-store/review/guidelines/) 2.3.7 and 2.3.10 keep
prices, trademarks and other platforms out of these texts.

| Field | Limit | Value |
| --- | --- | --- |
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

With this answer Apple's table gives 9+. With No it gives 4+. Yes is the careful reading; the owner decides.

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

1. Sign in to a macOS account made for this, with no calendar account in it, on a display set to 1440 x 900 at 2x.
2. In Calendar, make two calendars, Work and Personal, and invented events for today: "Design review", "Lunch with Ana", "Weekly planning".
3. Install the store version there, open it and allow the calendar.
4. Open the menu, press Command + Shift + 3, and do the same with Settings › Calendars open.
5. Check that each picture is 2880 x 1800 and shows no real name, address or event.

If step 5 also gives a better alert or break, over a real desktop, use it in place of the drawn one.

## Upload

`make store-upload` builds the universal store version, checks it, signs it, makes the installer package,
has Apple validate it and uploads it. It submits nothing for review. `scripts/upload-store.sh
--validate-only` stops before the upload. It has not run past its first check yet: it stops and names
what is missing. It needs, on the Mac that runs it:

1. The team's Apple Distribution and Mac Installer Distribution certificates in the keychain.
2. `STORE_PROFILE`: a Mac App Store provisioning profile for `com.martonpaulo.leve`. The App ID needs the
   Communication Notifications capability, for the calendar's picture on a reminder.
3. `STORE_API_KEY_FILE`, `STORE_API_KEY_ID` and `STORE_API_ISSUER_ID`: an App Store Connect API key that may
   upload builds.
4. The app record in App Store Connect, which Apple's API cannot create.

Each upload needs a higher `CFBundleVersion` than the one before. `Support/LastStoreBuild` holds the last
one sent; the script refuses an equal or lower number, and writes the new one after an upload. Commit it.
A build that Apple refuses after the upload has used its number, so the next one takes a new version.

## What the owner decides

1. The name on the store.
2. The subtitle, the description and the other texts above.
3. The health or wellness answer: Yes with 9+, or No with 4+.
4. The price, and the countries where the app is available.
5. The support page's contact: GitHub issues, which need a GitHub account, or an address too.
6. The license: Apple's standard agreement, or a custom one with the MIT text.
7. The trader status that the [European Union's rules](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)
   ask for. A trader's address, phone and email are shown on the listing.
8. The reviewer's contact: a name, an email and a phone number.
9. The pictures, and whether the release after approval is manual.
