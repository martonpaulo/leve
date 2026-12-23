import Foundation
import LeveKit
import Testing

@testable import Leve

/// A throwaway defaults store per test, removed afterwards, so no test touches real preferences.
@MainActor
private func withDefaults(_ body: (UserDefaults) throws -> Void) rethrows {
    guard let scratch = try? ScratchDefaults() else {
        Issue.record("could not make a scratch defaults store")
        return
    }
    defer { scratch.remove() }
    try body(scratch.defaults)
}

private var utc: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC") ?? .gmt
    return calendar
}

private func event(at start: Date) -> CalendarEvent {
    CalendarEvent(
        id: CalendarEvent.occurrenceID(eventIdentifier: "standup", start: start), title: "Standup", start: start,
        end: start.addingTimeInterval(1800), isAllDay: false, calendarID: "work", calendarTitle: "Work", link: nil)
}

@MainActor @Suite struct PreferencesTests {
    @Test func aFreshInstallStartsWithTheDefaults() {
        withDefaults { defaults in
            let preferences = Preferences(defaults: defaults)
            #expect(preferences.reminderLeadMinutes == 5)
            #expect(preferences.fullScreenLeadMinutes == 1)
            #expect(preferences.countdownMinutes == 30)
            #expect(preferences.speechInterval == .halfHour)
            #expect(preferences.spokenAlertMinutes == 2)
        }
    }

    @Test func nothingElseTodayIsOffUntilTurnedOnAndSurvivesARelaunch() {
        withDefaults { defaults in
            #expect(!Preferences(defaults: defaults).showNothingElse)
            Preferences(defaults: defaults).showNothingElse = true
            #expect(Preferences(defaults: defaults).showNothingElse)
        }
    }

    @Test func theAllDayCounterIsOffUntilTurnedOnAndSurvivesARelaunch() {
        withDefaults { defaults in
            #expect(!Preferences(defaults: defaults).showAllDayCounter)
            Preferences(defaults: defaults).showAllDayCounter = true
            #expect(Preferences(defaults: defaults).showAllDayCounter)
        }
    }

    /// The value a Mac kept from the setting #20 removed goes at launch, and nothing else changes (#53).
    @Test func theRetiredMediaPauseValueIsRemovedAtLaunch() {
        withDefaults { defaults in
            defaults.set(true, forKey: "leve.pauseMediaOnBreak.v1")
            defaults.set(false, forKey: "leve.breakSound.v1")
            let preferences = Preferences(defaults: defaults)
            #expect(defaults.object(forKey: "leve.pauseMediaOnBreak.v1") == nil)
            #expect(!preferences.breakSound)
            #expect(defaults.object(forKey: "leve.breakSound.v1") as? Bool == false)
        }
    }

    @Test func offSurvivesARelaunch() {
        withDefaults { defaults in
            Preferences(defaults: defaults).reminderLeadMinutes = nil
            #expect(Preferences(defaults: defaults).reminderLeadMinutes == nil)
        }
    }

    @Test func aStoredValueOutsideTheOptionsFallsBack() {
        withDefaults { defaults in
            defaults.set(7, forKey: "leve.reminderLeadMinutes.v1")
            defaults.set(99, forKey: "leve.spokenAlertMinutes.v1")
            defaults.set(45, forKey: "leve.speechIntervalMinutes.v1")
            let preferences = Preferences(defaults: defaults)
            #expect(preferences.reminderLeadMinutes == 5)
            #expect(preferences.spokenAlertMinutes == 2)
            #expect(preferences.speechInterval == .halfHour)
        }
    }

    @Test func restoreDefaultsKeepsThePauseAndTheDebugMenu() {
        withDefaults { defaults in
            let preferences = Preferences(defaults: defaults)
            preferences.countdownMinutes = 60
            preferences.showFreeUntil = false
            preferences.showNothingElse = true
            preferences.showAllDayCounter = true
            preferences.setRule(.ignore, for: "work")
            preferences.debugMenu = true
            let until = Date.now.addingTimeInterval(600)
            preferences.pause(until: until)
            preferences.restoreDefaults()
            #expect(preferences.countdownMinutes == 30)
            #expect(preferences.showFreeUntil)
            #expect(!preferences.showNothingElse)
            #expect(!preferences.showAllDayCounter)
            #expect(preferences.rule(for: "work") == .everything)
            #expect(preferences.debugMenu)
            #expect(preferences.pausedUntil == until)
        }
    }

    @Test func workingHoursStartAtNineToSixOnWeekdaysAndSurviveARelaunch() {
        withDefaults { defaults in
            let fresh = Preferences(defaults: defaults).workHours
            #expect(fresh == WorkHours(startHour: 9, endHour: 18, weekdays: [2, 3, 4, 5, 6]))
            #expect(Preferences(defaults: defaults).showWorkHours)
            let preferences = Preferences(defaults: defaults)
            preferences.showWorkHours = false
            preferences.workHours = WorkHours(startHour: 22, endHour: 6, weekdays: [1, 7])
            let relaunched = Preferences(defaults: defaults)
            #expect(!relaunched.showWorkHours)
            #expect(relaunched.workHours == WorkHours(startHour: 22, endHour: 6, weekdays: [1, 7]))
        }
    }

    @Test func storedWorkingHoursOutsideTheirRangeFallBackOrAreDropped() {
        withDefaults { defaults in
            defaults.set(24, forKey: "leve.workStartHour.v1")
            defaults.set(-1, forKey: "leve.workEndHour.v1")
            defaults.set([0, 2, 8], forKey: "leve.workDays.v1")
            let preferences = Preferences(defaults: defaults)
            #expect(preferences.workHours == WorkHours(startHour: 9, endHour: 18, weekdays: [2]))
        }
    }

    @Test func noWorkDayStaysChosen() {
        withDefaults { defaults in
            Preferences(defaults: defaults).workHours.weekdays = []
            #expect(Preferences(defaults: defaults).workHours.weekdays.isEmpty)
        }
    }

    @Test func restoreDefaultsResetsTheWorkingHours() {
        withDefaults { defaults in
            let preferences = Preferences(defaults: defaults)
            preferences.showWorkHours = false
            preferences.workHours = WorkHours(startHour: 7, endHour: 15, weekdays: [1])
            preferences.restoreDefaults()
            #expect(preferences.showWorkHours)
            #expect(preferences.workHours == WorkHours(startHour: 9, endHour: 18, weekdays: [2, 3, 4, 5, 6]))
        }
    }
}

@MainActor @Suite struct OverrideStoreTests {
    @Test func aChoiceSurvivesTheEventMovingThatDay() {
        withDefaults { defaults in
            let store = OverrideStore(defaults: defaults, calendar: utc, now: .distantPast)
            let start = Date(timeIntervalSince1970: 1_790_000_000)
            store.set(.silenced, for: event(at: start))
            #expect(store.override(for: event(at: start.addingTimeInterval(900))) == .silenced)
        }
    }

    @Test func choicesOfEndedEventsAreDropped() {
        withDefaults { defaults in
            let start = Date(timeIntervalSince1970: 1_790_000_000)
            OverrideStore(defaults: defaults, calendar: utc, now: .distantPast).set(.hidden, for: event(at: start))
            let later = OverrideStore(defaults: defaults, calendar: utc, now: start.addingTimeInterval(3600))
            #expect(later.override(for: event(at: start)) == nil)
        }
    }

    /// Dismissing a holiday that spans several days hides it for the day it was dismissed only.
    @Test func aDismissedMultiDayAllDayEventReturnsTheNextDay() {
        withDefaults { defaults in
            let monday = Date(timeIntervalSince1970: 1_790_640_000)  // 2026-09-29 00:00 UTC
            let tuesdayNoon = monday.addingTimeInterval(36 * 3600)
            let vacation = CalendarEvent(
                id: CalendarEvent.occurrenceID(eventIdentifier: "vacation", start: monday), title: "Vacation",
                start: monday, end: monday.addingTimeInterval(5 * 86400), isAllDay: true, calendarID: "home",
                calendarTitle: "Home", link: nil)
            OverrideStore(defaults: defaults, calendar: utc, now: tuesdayNoon).set(
                .hidden, for: vacation, now: tuesdayNoon)
            // Tuesday first: opening a store prunes, so Wednesday's would drop the choice.
            let laterTuesday = OverrideStore(
                defaults: defaults, calendar: utc, now: tuesdayNoon.addingTimeInterval(3600))
            #expect(laterTuesday.override(for: vacation) == .hidden)
            let wednesday = OverrideStore(
                defaults: defaults, calendar: utc, now: monday.addingTimeInterval(2 * 86400 + 60))
            #expect(wednesday.override(for: vacation) == nil)
        }
    }

    @Test func aHiddenSeriesHidesEveryRepeatUntilShown() {
        withDefaults { defaults in
            let store = OverrideStore(defaults: defaults, calendar: utc, now: .distantPast)
            let today = event(at: Date(timeIntervalSince1970: 1_790_000_000))
            let nextWeek = event(at: today.start.addingTimeInterval(7 * 86400))
            store.hideSeries(of: today)
            let reopened = OverrideStore(defaults: defaults, calendar: utc, now: nextWeek.start)
            #expect(reopened.override(for: nextWeek) == .hidden)
            // Shown again from Settings, not from the menu's Hidden events section.
            #expect(reopened.hiddenEvents(among: [nextWeek]).isEmpty)
            reopened.showSeries(nextWeek.seriesID)
            #expect(reopened.override(for: nextWeek) == nil)
        }
    }

    /// Only events hidden one by one are listed, and showing one again leaves the others (#15).
    @Test func showingOneHiddenEventKeepsTheOtherChoices() {
        withDefaults { defaults in
            let store = OverrideStore(defaults: defaults, calendar: utc, now: .distantPast)
            let first = event(at: Date(timeIntervalSince1970: 1_790_000_000))
            let second = CalendarEvent(
                id: CalendarEvent.occurrenceID(eventIdentifier: "review", start: first.start), title: "Review",
                start: first.start, end: first.end, isAllDay: false, calendarID: "work", calendarTitle: "Work",
                link: nil)
            let third = CalendarEvent(
                id: CalendarEvent.occurrenceID(eventIdentifier: "retro", start: first.start), title: "Retro",
                start: first.start, end: first.end, isAllDay: false, calendarID: "work", calendarTitle: "Work",
                link: nil)
            store.set(.hidden, for: first)
            store.set(.silenced, for: second)
            store.set(.hidden, for: third)
            #expect(store.hiddenEvents(among: [first, second, third]) == [first, third])
            store.set(nil, for: first)
            #expect(store.hiddenEvents(among: [first, second, third]) == [third])
            #expect(store.override(for: second) == .silenced)
        }
    }

    /// v1 stored choices by occurrence id; they move to the event-and-day key once.
    @Test func versionOneChoicesMigrate() throws {
        try withDefaults { defaults in
            let start = Date(timeIntervalSince1970: 1_790_000_000)
            let legacy = [
                event(at: start).id: [
                    "override": "silenced", "eventEnd": start.addingTimeInterval(1800).timeIntervalSinceReferenceDate,
                ]
            ]
            defaults.set(try JSONSerialization.data(withJSONObject: legacy), forKey: "leve.eventOverrides.v1")
            let store = OverrideStore(defaults: defaults, calendar: utc, now: .distantPast)
            #expect(store.override(for: event(at: start)) == .silenced)
            #expect(defaults.data(forKey: "leve.eventOverrides.v1") == nil)
        }
    }
}

@MainActor @Suite struct TimeLeftTests {
    private let now = Date(timeIntervalSince1970: 1_790_683_200)  // Tuesday 2026-09-29 12:00 UTC

    @Test func minutesWithinTheHour() {
        #expect(Copy.timeLeft(40, end: now.addingTimeInterval(40 * 60), now: now, calendar: utc) == "40 min left")
    }

    @Test func theEndTimeForALongEvent() {
        let text = Copy.timeLeft(180, end: now.addingTimeInterval(3 * 3600), now: now, calendar: utc)
        #expect(text.hasPrefix("until ") && !text.contains("min"))
    }

    @Test func theDayForAnEventThatEndsAnotherDay() {
        let end = now.addingTimeInterval(3 * 86400)
        #expect(Copy.timeLeft(4320, end: end, now: now, calendar: utc) == "until Fri")
    }
}

/// The menu bar never names the event; the menu's own status line still does (#4).
@MainActor @Suite struct MenuBarTextTests {
    private let end = Date.now.addingTimeInterval(20 * 60)

    @Test func anUpcomingEventShowsOnlyTheCountdown() {
        #expect(Copy.menuBarStatus(.upcoming(title: "Standup", minutes: 12)) == "in 12 min")
    }

    @Test func anOngoingEventShowsOnlyTheTimeLeft() {
        #expect(Copy.menuBarStatus(.ongoing(title: "Standup", minutesLeft: 20, end: end)) == "20 min left")
        let long = Copy.menuBarStatus(
            .ongoing(title: "Workshop", minutesLeft: 180, end: Date.now.addingTimeInterval(3 * 3600)))
        #expect(long.hasPrefix("until ") && !long.contains("Workshop"))
    }

    @Test func theMenuStillNamesTheEvent() {
        #expect(Copy.status(.upcoming(title: "Standup", minutes: 12)) == "Standup in 12 min")
    }
}
