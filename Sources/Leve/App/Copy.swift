import Foundation
import LeveKit

/// Every visible word of Leve, in one place. English only for now (docs/product.md); each value
/// goes through `String(localized:)`, so a String Catalog can translate them later without
/// touching the views.
enum Copy {
    // MARK: Menu bar

    static let untitledEvent = String(localized: "Untitled event")
    static let appName = String(localized: "Leve")

    static func status(_ status: MenuBarStatus) -> String {
        switch status {
        case .clear:
            String(localized: "Nothing else today")
        case .freeUntil(let date):
            String(localized: "Free until \(time(date))")
        case .upcoming(let title, let minutes):
            String(localized: "\(short(title)) in \(minutes) min")
        case .ongoing(let title, let minutesLeft, let end):
            String(localized: "\(short(title)) · \(timeLeft(minutesLeft, end: end))")
        }
    }

    /// The menu bar item's text: the status without the event's name, which the menu, the alerts
    /// and the voice still say. A shared screen shows the menu bar, never the open menu (#4).
    static func menuBarStatus(_ status: MenuBarStatus) -> String {
        switch status {
        case .clear, .freeUntil:
            Self.status(status)
        case .upcoming(_, let minutes):
            String(localized: "in \(minutes) min")
        case .ongoing(_, let minutesLeft, let end):
            timeLeft(minutesLeft, end: end)
        }
    }

    /// "20 min left" within the hour; past it, when the event ends, "until 5:00 PM", or "until Fri"
    /// for an event that ends on another day. Counting 180 minutes is harder to read than a time.
    static func timeLeft(_ minutes: Int, end: Date, now: Date = .now, calendar: Calendar = .current) -> String {
        if minutes < 60 {
            return String(localized: "\(minutes) min left")
        }
        // An event that ends at midnight still ends today.
        if calendar.isDate(end.addingTimeInterval(-1), inSameDayAs: now) {
            return String(localized: "until \(time(end))")
        }
        let day = end.formatted(.dateTime.weekday(.abbreviated).locale(Locale(identifier: "en_US")))
        return String(localized: "until \(day)")
    }

    /// The menu's working-hours line (#17): "Working until 6:00 PM", or "Off work until Mon 9:00 AM"
    /// when the next start is on another day.
    static func workLine(isOffWork: Bool, change: Date?, now: Date, calendar: Calendar = .current) -> String {
        guard let change else { return isOffWork ? offWork : String(localized: "Working") }
        var when = time(change)
        if !calendar.isDate(change, inSameDayAs: now) {
            let day = change.formatted(.dateTime.weekday(.abbreviated).locale(Locale(identifier: "en_US")))
            when = "\(day) \(when)"
        }
        return isOffWork ? String(localized: "Off work until \(when)") : String(localized: "Working until \(when)")
    }

    /// Also said by VoiceOver after the menu bar text while outside the working hours.
    static let offWork = String(localized: "Off work")

    static func pausedUntil(_ date: Date) -> String {
        String(localized: "Alerts paused until \(time(date))")
    }

    static let calendarAccessNeeded = String(localized: "Leve needs access to your calendars")
    static let allowCalendarAccess = String(localized: "Allow Calendar Access…")
    static let openPrivacySettings = String(localized: "Open Privacy Settings…")
    static let today = String(localized: "Today")
    static let noMoreEvents = String(localized: "No more events today")
    static let allDay = String(localized: "All day")
    static func eventRow(_ event: CalendarEvent, override: EventOverride?) -> String {
        let start = event.isAllDay ? allDay : time(event.start)
        let row = "\(start)  \(event.title)"
        switch override {
        case .silenced: return String(localized: "\(row) (alerts off)")
        case .noFullScreen: return String(localized: "\(row) (no full screen)")
        case .hidden, nil: return row
        }
    }

    static func timeRange(_ event: CalendarEvent) -> String {
        event.isAllDay ? allDay : "\(time(event.start)) – \(time(event.end))"
    }

    static func join(_ provider: MeetingProvider) -> String {
        switch provider {
        case .googleMeet: String(localized: "Join Google Meet")
        case .microsoftTeams: String(localized: "Join Microsoft Teams")
        case .zoom: String(localized: "Join Zoom")
        case .webex: String(localized: "Join Webex")
        case .other: String(localized: "Open Link")
        }
    }

    // One word per attention level everywhere: alerts on or off, full screen or not, hidden.
    static let alertsOffForEvent = String(localized: "Turn Off Alerts for This Event")
    static let alertsBackOn = String(localized: "Turn Alerts Back On")
    static let noFullScreenInMenu = String(localized: "Don’t Show Full Screen")
    static let fullScreenBackOn = String(localized: "Show Full Screen Again")
    static let hideEvent = String(localized: "Hide This Event")
    static let hideSeries = String(localized: "Hide All Repeats")
    static let dismissSeries = String(localized: "Dismiss All Repeats")
    static let hiddenSeriesSection = String(localized: "Hidden repeating events")
    static let showSeries = String(localized: "Show")

    static let hiddenEvents = String(localized: "Hidden events")

    static func hiddenEventCount(_ count: Int) -> String {
        count == 1 ? String(localized: "One event") : String(localized: "\(count) events")
    }

    static let debug = String(localized: "Debug")
    static let debugMenu = String(localized: "Show Debug tab")
    static let simulateEvent = String(localized: "Simulate Event in 2 Minutes")
    static let showFullScreenNow = String(localized: "Show Full Screen Now")
    static let showBreakNow = String(localized: "Show Break Now")
    static let sendTestNotification = String(localized: "Send Test Notification")
    static let sayTimeNow = String(localized: "Say the Time Now")
    static let clearSimulated = String(localized: "Clear Simulated Events")

    static func simulatedEventTitle(_ number: Int) -> String {
        String(localized: "Test event \(number)")
    }

    static let pause = String(localized: "Pause Alerts")
    static let pauseThirtyMinutes = String(localized: "For 30 Minutes")
    static let pauseOneHour = String(localized: "For 1 Hour")
    static let pauseUntilTomorrow = String(localized: "Until Tomorrow")
    static let resume = String(localized: "Resume Alerts")
    static let takeBreakNow = String(localized: "Take a Break Now")
    static let checkForUpdates = String(localized: "Check for Updates…")
    static let settings = String(localized: "Settings…")
    static let quit = String(localized: "Quit Leve")

    // MARK: Notifications and full screen

    /// The notification's title: "Standup (in 5 min)", or "Standup (now)". macOS draws the title
    /// as one left-aligned line, so the time left cannot sit on the right.
    static func notificationTitle(_ event: CalendarEvent, now: Date) -> String {
        let minutes = event.minutesUntilStart(from: now)
        return minutes == 0
            ? String(localized: "\(event.title) (now)") : String(localized: "\(event.title) (in \(minutes) min)")
    }

    /// A countdown such as "4:59" or "0:42", rounded up so it never shows 0:00 early.
    static func clock(seconds: TimeInterval) -> String {
        let whole = Int(seconds.rounded(.up))
        return "\(whole / 60):" + String(format: "%02d", whole % 60)
    }

    static let now = String(localized: "Now")
    static let startingNow = String(localized: "Starting now")

    static func startsInSeconds(_ seconds: TimeInterval) -> String {
        let minutes = Int((seconds / 60).rounded(.up))
        return String(localized: "Starts in \(minutes) min")
    }

    // MARK: Break

    static let breakTitle = String(localized: "Stop. Breathe. Look away.")

    static func breakBack(_ minutes: Int) -> String {
        minutes == 1 ? String(localized: "Back in one minute") : String(localized: "Back in \(minutes) minutes")
    }

    static func breakLeft(_ seconds: TimeInterval) -> String {
        let minutes = Int((seconds / 60).rounded(.up))
        return String(localized: "\(minutes) min of break left")
    }

    /// Skip and Later read alike; the names say what each does to the break (owner, 2026-10-07).
    static let breakSkip = String(localized: "Skip This Break")
    static let breakSkipHint = String(localized: "Ends the break. The next one comes after a full work period.")

    static let breakLater = String(localized: "Take It Later")
    static let breakLaterHint = String(localized: "Hides the break. It waits in the menu bar until you take it.")
    /// Beside the menu bar icon while a break waits (#19).
    static let breakDue = String(localized: "Break due")

    static let pauseMediaNow = String(localized: "Pause Music and Videos")
    static let pauseMediaNowHint = String(
        localized: "Pauses Music, Spotify, TV and the videos playing in Brave, Chrome and Safari.")

    static let breaks = String(localized: "Breaks")
    static let takeBreaks = String(localized: "Remind me to take breaks")
    static let takeBreaksNote = String(localized: "Stop, breathe and look away for a few minutes.")
    static let breakWork = String(localized: "Work for")
    static let breakLength = String(localized: "Break for")
    static let breakSound = String(localized: "Play a soft sound")
    static let breakFooter = String(
        localized:
            "Time away from the Mac counts as a break. Breaks wait during events and calls (any app using the microphone), then come right after."
    )
    static let openAutomationSettings = String(localized: "Open Automation Settings…")

    static func mediaAppName(_ app: MediaApp) -> String {
        switch app {
        case .music: String(localized: "Music")
        case .spotify: String(localized: "Spotify")
        case .tv: String(localized: "TV")
        case .brave: String(localized: "Brave")
        case .chrome: String(localized: "Google Chrome")
        case .safari: String(localized: "Safari")
        }
    }

    /// The notification posted after a break in which these apps kept playing (#12).
    static func mediaFixTitle(_ apps: [MediaApp]) -> String {
        let names = apps.map(mediaAppName).formatted(.list(type: .and))
        return String(localized: "Leve could not pause \(names)")
    }

    static let mediaFixBody = String(localized: "Click to see how to fix it.")

    /// The heading of the fix in Settings, Breaks, shown while a problem exists.
    static let mediaFixSection = String(localized: "Kept playing at the last break")

    /// The exact step for one app, in Settings, Breaks (#12).
    static func mediaFix(_ app: MediaApp, _ problem: MediaProblem) -> String {
        let name = mediaAppName(app)
        switch problem {
        case .notAllowed:
            return String(
                localized: "Allow Leve to control \(name) in System Settings › Privacy & Security › Automation.")
        case .javaScriptOff where app == .safari:
            return String(
                localized:
                    "In Safari, choose Develop › Allow JavaScript from Apple Events, or turn it on in Safari › Settings › Developer."
            )
        case .javaScriptOff:
            return String(localized: "In \(name), choose View › Developer › Allow JavaScript from Apple Events.")
        }
    }

    static let joinAction = String(localized: "Join")
    static let close = String(localized: "Close")
    static let noFullScreenForEvent = String(localized: "Don’t Show Full Screen for This Event")

    // MARK: Settings

    static let general = String(localized: "General")
    static let alerts = String(localized: "Alerts")
    static let calendars = String(localized: "Calendars")
    static let about = String(localized: "About")

    static let launchAtLogin = String(localized: "Open Leve at login")
    static let loginNeedsApproval = String(localized: "Allow Leve in System Settings to open it at login.")
    static let openLoginItems = String(localized: "Open Login Items…")
    static let loginUnavailable = String(localized: "Available only in the installed app.")
    static let loginFailed = String(localized: "macOS did not change the login item.")

    static let alertsSection = String(localized: "Before an event")
    static let notification = String(localized: "Notification")
    static let fullScreen = String(localized: "Full screen")
    static let urgentDelivery = String(localized: "Show notifications during Focus")
    static let alertsFooter = String(
        localized:
            "Full screen covers every display until you join or close it (Esc). When it comes at the time of the notification, it replaces it."
    )
    static let off = String(localized: "Off")
    static let atStart = String(localized: "When it starts")

    static func minutesBefore(_ minutes: Int) -> String {
        String(localized: "\(minutes) min before")
    }

    static let menuBarSection = String(localized: "Menu bar")
    static let countdown = String(localized: "Show countdown")
    static let showFreeUntil = String(localized: "Show \u{201C}Free until\u{201D}")
    static let showFreeUntilNote = String(localized: "When no event is close, the menu bar shows only the leaf.")
    static let showNothingElse = String(localized: "Show \u{201C}Nothing else today\u{201D}")
    static let showNothingElseNote = String(
        localized: "When today has no more events, the menu bar shows only the leaf.")
    static let showAllDay = String(localized: "Show all-day events")
    static let dismissAllDay = String(localized: "Dismiss")
    static let showAllDayNote = String(localized: "Listed in their own section, without alerts.")
    static let showAllDayCounter = String(localized: "Show all-day event counter")
    static let showAllDayCounterNote = String(
        localized: "Shows how many all-day events are left today, such as (2), beside the leaf.")

    static let showWorkHours = String(localized: "Show working hours")
    static let showWorkHoursNote = String(localized: "Outside them, the leaf becomes a moon.")
    static let workHours = String(localized: "Working hours")
    static let workHoursTo = String(localized: "to")
    static let workDays = String(localized: "Work days")

    /// "Mon" for 2, in English like the rest of the copy; `number` is a `Calendar` weekday, 1 for Sunday.
    static func weekday(_ number: Int) -> String {
        englishCalendar.shortWeekdaySymbols[(number - 1) % 7]
    }

    /// "Monday" for 2, for VoiceOver.
    static func weekdayName(_ number: Int) -> String {
        englishCalendar.weekdaySymbols[(number - 1) % 7]
    }

    private static let englishCalendar: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.locale = Locale(identifier: "en_US")
        return calendar
    }()

    static func allDayCounter(_ count: Int) -> String {
        String(localized: "(\(count))")
    }

    static func allDayCounterSpoken(_ count: Int) -> String {
        count == 1 ? String(localized: "One all-day event") : String(localized: "\(count) all-day events")
    }

    static func minutes(_ minutes: Int) -> String {
        String(localized: "\(minutes) min")
    }

    static let speechSection = String(localized: "Spoken time")
    static let speakTime = String(localized: "Say the time")
    static let voice = String(localized: "Voice")
    static let speechHours = String(localized: "Between")
    static let speechHoursTo = String(localized: "and")
    static let speechHoursFrom = String(localized: "From")
    static let speechHoursUntil = String(localized: "To")

    static func defaultVoice(_ name: String) -> String {
        String(localized: "\(name) (default)")
    }
    static let sayUpcoming = String(localized: "Say upcoming events")

    static func hour(_ hour: Int) -> String {
        let date = Calendar.current.date(bySettingHour: hour, minute: 0, second: 0, of: .now) ?? .now
        return time(date)
    }
    static let preview = String(localized: "Preview")
    static let speechFooter = String(
        localized: "Leve stays quiet during events and while alerts are paused. Upcoming events are said at any hour.")

    static func speechInterval(_ interval: SpeechInterval) -> String {
        switch interval {
        case .off: off
        case .quarterHour: String(localized: "Every 15 minutes")
        case .halfHour: String(localized: "Every 30 minutes")
        case .hour: String(localized: "Every hour")
        }
    }

    static func rule(_ rule: CalendarRule) -> String {
        switch rule {
        case .everything: String(localized: "All alerts")
        case .noFullScreen: String(localized: "No full screen")
        case .menuOnly: String(localized: "No alerts")
        case .ignore: String(localized: "Hidden")
        }
    }

    // MARK: Settings: permissions, restore and quit

    static let permissions = String(localized: "Permissions")
    static let calendarPermission = String(localized: "Calendar")
    static let calendarPermissionNote = String(localized: "Needed to read today’s events.")
    static let notificationPermission = String(localized: "Notifications")
    static let notificationPermissionNote = String(localized: "Needed to warn you before events.")
    static let allowed = String(localized: "Allowed")
    static let notAllowed = String(localized: "Not allowed")
    static let openSystemSettings = String(localized: "Open System Settings…")
    static let restoreDefaultsButton = String(localized: "Restore Defaults…")
    static let restoreDefaultsQuestion = String(localized: "Restore all Leve settings?")
    static let restoreDefaultsMessage = String(
        localized:
            "Alerts, the countdown, spoken time, breaks and calendar choices return to their original values. Permissions, launch at login and per-event choices are unchanged."
    )
    static let restoreDefaults = String(localized: "Restore Defaults")
    static let cancel = String(localized: "Cancel")
    static let quitButton = String(localized: "Quit Leve…")
    static let quitQuestion = String(localized: "Quit Leve?")
    static let quitMessage = String(localized: "Leve stops showing your events and alerts until you open it again.")
    static let debugEventsSection = String(localized: "Simulated events")
    static let debugAlertsSection = String(localized: "Try now")
    static let debugSimulated = String(localized: "Event in 2 minutes")
    static let debugSimulatedNote = String(
        localized: "Lasts 5 minutes, has a call link, and goes through every alert.")
    static let debugAdd = String(localized: "Add")
    static let debugClear = String(localized: "Clear")
    static let debugShow = String(localized: "Show")
    static let debugSend = String(localized: "Send")
    static let debugSay = String(localized: "Say")
    static let debugBreak = String(localized: "Break")
    static let debugFullScreenNote = String(localized: "Each time in the next calendar color.")
    static let debugBreakNote = String(localized: "For the break length set in Breaks.")
    static let debugNotificationNote = String(localized: "For an event in 5 minutes.")
    static let debugSpeechNote = String(localized: "The current time, in the chosen voice.")

    static func debugSimulatedCount(_ count: Int) -> String {
        switch count {
        case 0: String(localized: "None now")
        case 1: String(localized: "One now")
        default: String(localized: "\(count) now")
        }
    }

    static let debugPaneFooter = String(
        localized: "Simulated events live in memory only and never reach Calendar.")
    static let debugFooter = String(localized: "Adds a Debug tab to try the alerts without real events.")
    static let developer = String(localized: "Developer")

    static let updatesSection = String(localized: "Updates")
    static let automaticUpdates = String(localized: "Check for updates automatically")
    static let updatesUnavailable = String(localized: "Updates work in the installed app.")
    static let notCheckedYet = String(localized: "Not checked yet.")
    static let updatesFooter = String(
        localized: "Checking for updates is the only thing Leve sends over the network. Nothing else leaves this Mac.")

    /// "Last checked 2 hours ago."
    static func lastChecked(_ date: Date) -> String {
        let relative = date.formatted(.relative(presentation: .named))
        return String(localized: "Last checked \(relative).")
    }

    static let reportBug = String(localized: "Report a Bug…")
    static let reportBugFooter = String(
        localized:
            "Opens GitHub’s bug form in your browser with Leve’s version and the macOS version filled in. You read it before you send it."
    )

    static let noCalendars = String(localized: "No calendars found on this Mac.")
    static let aboutDescription = String(
        localized:
            "Know when your next event is, hear the time, and never miss a meeting while you focus.")

    static func version(_ version: String) -> String {
        String(localized: "Version \(version)")
    }

    static func version(_ version: String, build: String) -> String {
        String(localized: "Version \(version) (\(build))")
    }

    /// "Version 0.1.0 (100) · 3 October 2026".
    static func versionLine(_ version: String, released: String?) -> String {
        guard let released else { return version }
        return String(localized: "\(version) · \(released)")
    }

    /// The credit lines, stored once as `NSHumanReadableCopyright` in Info.plist (#1).
    static var copyright: String {
        Bundle.main.object(forInfoDictionaryKey: "NSHumanReadableCopyright") as? String ?? ""
    }

    // MARK: Formatting

    /// The menu bar has little room: a long title is cut to keep the countdown visible.
    static func short(_ title: String, limit: Int = 24) -> String {
        title.count <= limit ? title : String(title.prefix(limit - 1)).trimmingCharacters(in: .whitespaces) + "…"
    }

    static func time(_ date: Date) -> String {
        date.formatted(date: .omitted, time: .shortened)
    }
}
