import Foundation
import LeveKit
import Testing

/// 2026-10-03, the fixture day, is a Saturday (weekday 7).
@Suite struct WorkHoursTests {
    private let weekdays = WorkHours(startHour: 9, endHour: 18, weekdays: [2, 3, 4, 5, 6])
    private let calendar = Fixture.calendar

    /// 2026-10-`day` at `hour`:`minute` UTC; the 5th is a Monday, the 9th a Friday.
    private func date(_ day: Int, _ hour: Int, _ minute: Int = 0, in calendar: Calendar = Fixture.calendar) -> Date {
        calendar.date(from: DateComponents(year: 2026, month: 10, day: day, hour: hour, minute: minute)) ?? .distantPast
    }

    @Test func theStartIsIncludedAndTheEndIsNot() {
        #expect(!weekdays.contains(date(5, 8, 59), calendar: calendar))
        #expect(weekdays.contains(date(5, 9), calendar: calendar))
        #expect(weekdays.contains(date(5, 17, 59), calendar: calendar))
        #expect(!weekdays.contains(date(5, 18), calendar: calendar))
    }

    @Test func aDayOutsideTheWeekdaysIsOffWork() {
        #expect(!weekdays.contains(Fixture.at(10), calendar: calendar))
    }

    @Test func aSpanPastMidnightBelongsToTheDayItStarted() {
        let nights = WorkHours(startHour: 22, endHour: 6, weekdays: [6])
        #expect(nights.contains(date(9, 23), calendar: calendar))
        #expect(nights.contains(date(10, 3), calendar: calendar))
        #expect(!nights.contains(date(10, 7), calendar: calendar))
        #expect(!nights.contains(date(10, 23), calendar: calendar))
        #expect(!nights.contains(date(9, 3), calendar: calendar))
    }

    @Test func aSaturdayNightSpanCarriesIntoSunday() {
        let nights = WorkHours(startHour: 22, endHour: 6, weekdays: [7])
        #expect(nights.contains(date(4, 2), calendar: calendar))
    }

    @Test(arguments: [
        WorkHours(startHour: 9, endHour: 9, weekdays: [2, 3, 4, 5, 6]),
        WorkHours(startHour: 9, endHour: 18, weekdays: []),
    ])
    func noWorkingHoursIsAlwaysOffAndNeverChanges(hours: WorkHours) {
        #expect(!hours.contains(date(5, 10), calendar: calendar))
        #expect(hours.nextChange(after: date(5, 10), calendar: calendar) == nil)
    }

    @Test func theNextChangeIsTodaysEndDuringWork() {
        #expect(weekdays.nextChange(after: date(5, 10, 30), calendar: calendar) == date(5, 18))
    }

    @Test func theNextChangeIsTodaysStartBeforeWork() {
        #expect(weekdays.nextChange(after: date(5, 7), calendar: calendar) == date(5, 9))
    }

    @Test func theNextChangeCrossesTheWeekend() {
        #expect(weekdays.nextChange(after: date(9, 18), calendar: calendar) == date(12, 9))
        #expect(weekdays.nextChange(after: Fixture.at(10), calendar: calendar) == date(5, 9))
    }

    @Test func aDaylightSavingChangeDayReadsTheWallClock() throws {
        // Europe/Berlin moves its clocks back at 3:00 on Sunday 2026-10-25; Monday the 26th reads as usual.
        var berlin = Calendar(identifier: .gregorian)
        berlin.timeZone = try #require(TimeZone(identifier: "Europe/Berlin"))
        #expect(!weekdays.contains(date(26, 8, 59, in: berlin), calendar: berlin))
        #expect(weekdays.contains(date(26, 9, in: berlin), calendar: berlin))
        #expect(weekdays.nextChange(after: date(25, 12, in: berlin), calendar: berlin) == date(26, 9, in: berlin))
    }
}
