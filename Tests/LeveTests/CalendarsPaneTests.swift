import Testing

@testable import Leve

@MainActor struct CalendarsPaneTests {
    @Test func anEmptyListSaysThatAccessIsMissing() {
        #expect(Copy.emptyCalendars(.denied) == Copy.calendarAccessNeeded)
        #expect(Copy.emptyCalendars(.notDetermined) == Copy.calendarAccessNeeded)
        #expect(Copy.emptyCalendars(.granted) == Copy.noCalendars)
    }
}
