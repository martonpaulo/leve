import AppKit
import LeveKit
import SwiftUI

/// The menu bar label: a small icon and one short line of text.
struct StatusLabel: View {
    let model: AppModel

    var body: some View {
        let text = Copy.menuBarStatus(model.status)
        let counter = model.allDayCounter
        // The status item draws the image and the text with no gap of its own and ignores the
        // stack's spacing, so an en space opens the room. The counter sits right after the icon.
        HStack {
            // The pause wins over off work: it is the state the owner set by hand (#17).
            Image(systemName: model.isPaused ? "bell.slash" : model.isOffWork ? "moon" : "leaf")
            if let counter {
                Text("\u{2002}" + Copy.allDayCounter(counter))
            }
            if model.status.showsPendingBreak(model.isBreakPending) {
                Text("\u{2002}" + Copy.breakDue)
            } else if model.status.showsText(
                freeUntil: model.preferences.showFreeUntil, nothingElse: model.preferences.showNothingElse)
            {
                Text("\u{2002}" + text)
            }
        }
        .accessibilityLabel(accessibilityText(text, counter: counter))
    }

    /// What is shown, in its order, then the pause, so the spoken label never hides what is shown.
    private func accessibilityText(_ text: String, counter: Int?) -> String {
        var parts = counter.map { [Copy.allDayCounterSpoken($0)] } ?? []
        parts.append(text)
        if model.isOffWork {
            parts.append(Copy.offWork)
        }
        if model.isBreakPending {
            parts.append(Copy.breakDue)
        }
        if model.isPaused, let until = model.preferences.pausedUntil {
            parts.append(Copy.pausedUntil(until))
        }
        return parts.joined(separator: ". ")
    }
}

/// The menu: what is happening, today's events, pause, then the closing group: Check for Updates…
/// (not in the App Store build, #55), Settings…, and Quit (skd-macos-app-shell, menu-architecture.md).
struct MenuContent: View {
    let model: AppModel

    var body: some View {
        // The events Section draws its own separators; a Divider beside it would double them.
        stateSection
        eventsSection
        allDaySection
        hiddenSection
        pauseSection
        Divider()
        #if !APP_STORE
            // An unbundled build has no updater: the command is absent rather than doing nothing.
            if model.updates.isAvailable {
                Button(Copy.checkForUpdates) { model.updates.checkForUpdates() }
                    .disabled(!model.updates.canCheckForUpdates)
            }
        #endif
        Button(Copy.settings) { model.openSettings() }
            .keyboardShortcut(",")
        Divider()
        Button(Copy.quit) { NSApp.terminate(nil) }
            .keyboardShortcut("q")
    }

    @ViewBuilder private var stateSection: some View {
        switch model.calendar.access {
        case .granted:
            // "Nothing else today" would repeat the empty Today section just below.
            if model.status != .clear {
                Text(Copy.status(model.status))
            }
        case .notDetermined:
            Text(Copy.calendarAccessNeeded)
            Button(Copy.allowCalendarAccess) {
                Task { await model.calendar.requestAccessIfNeeded() }
            }
        case .denied:
            Text(Copy.calendarAccessNeeded)
            Button(Copy.openPrivacySettings) { SystemSettings.openCalendarPrivacy() }
        }
        if model.preferences.showWorkHours {
            Text(Copy.workLine(isOffWork: model.isOffWork, change: model.workChange, now: model.now))
        }
        if model.isPaused, let until = model.preferences.pausedUntil {
            Text(Copy.pausedUntil(until))
        }
    }

    @ViewBuilder private var eventsSection: some View {
        Section(Copy.today) {
            let events = model.menuEvents
            if events.isEmpty {
                Text(Copy.noMoreEvents)
            }
            ForEach(events, id: \.event.id) { item in
                eventMenu(item.event)
            }
        }
    }

    /// The events hidden today, in their own section with one entry whose submenu lists each; a
    /// click shows that event again (#15). Absent when none is hidden.
    @ViewBuilder private var hiddenSection: some View {
        let hidden = model.hiddenEvents
        if !hidden.isEmpty {
            Section(Copy.hiddenEvents) {
                Menu(Copy.hiddenEventCount(hidden.count)) {
                    ForEach(hidden, id: \.id) { event in
                        Button {
                            model.unhide(event)
                        } label: {
                            CalendarDot.image(model.calendar.color(for: event.calendarID))
                            Text(Copy.eventRow(event, override: nil))
                        }
                    }
                }
            }
        }
    }

    /// All-day events below the timed ones: listed only, with no alert choices, since they never alert.
    @ViewBuilder private var allDaySection: some View {
        let events = model.allDayEvents
        if !events.isEmpty {
            Section(Copy.allDay) {
                ForEach(events, id: \.event.id) { item in
                    allDayMenu(item.event)
                }
            }
        }
    }

    private func allDayMenu(_ event: CalendarEvent) -> some View {
        Menu {
            Text(event.calendarTitle)
            if let link = event.link {
                Divider()
                Button(Copy.join(link.provider)) { model.join(event) }
            }
            Divider()
            // Dismiss hides it until the day ends, like Hide; the Hidden events section brings it back. One word that
            // fits a task, a holiday or a birthday alike.
            Button(Copy.dismissAllDay) { model.hide(event) }
            if event.isRecurring {
                Button(Copy.dismissSeries) { model.hideSeries(event) }
            }
        } label: {
            CalendarDot.image(model.calendar.color(for: event.calendarID))
            Text(event.title)
        }
    }

    private func eventMenu(_ event: CalendarEvent) -> some View {
        let override = model.overrides.override(for: event)
        let rule = model.preferences.rule(for: event.calendarID)
        return Menu {
            Text(Copy.timeRange(event))
            Text(event.calendarTitle)
            if let link = event.link {
                Divider()
                Button(Copy.join(link.provider)) { model.join(event) }
            }
            Divider()
            // A background event (out of office, four hours or more) never alerts: nothing to turn off.
            if !event.isBackground {
                Button(override == .silenced ? Copy.alertsBackOn : Copy.alertsOffForEvent) {
                    model.toggleAlerts(event)
                }
                // Offered only where a full screen would come: a calendar with All alerts.
                if rule == .everything && override != .silenced {
                    Button(override == .noFullScreen ? Copy.fullScreenBackOn : Copy.noFullScreenInMenu) {
                        model.toggleFullScreen(event)
                    }
                }
            }
            Button(Copy.hideEvent) { model.hide(event) }
            if event.isRecurring {
                Button(Copy.hideSeries) { model.hideSeries(event) }
            }
        } label: {
            CalendarDot.image(model.calendar.color(for: event.calendarID))
            Text(Copy.eventRow(event, override: override))
        }
    }

    @ViewBuilder private var pauseSection: some View {
        if model.isPaused {
            Button(Copy.resume) { model.preferences.resume() }
        } else {
            Menu(Copy.pause) {
                Button(Copy.pauseThirtyMinutes) { model.pause(minutes: 30) }
                Button(Copy.pauseOneHour) { model.pause(minutes: 60) }
                Button(Copy.pauseUntilTomorrow) { model.pauseUntilTomorrow() }
            }
        }
        if model.preferences.breaks {
            Button(Copy.takeBreakNow) { model.takeBreakNow() }
                .disabled(model.isBreakVisible)
        }
    }
}
