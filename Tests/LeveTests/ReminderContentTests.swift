import AppKit
import Intents
import LeveKit
import Testing
import UserNotifications

@testable import Leve

/// The choice between the communication picture and the calendar dot (#29). The system's update is
/// stubbed: the test runner has neither the entitlement nor a provisioning profile.
@MainActor @Suite struct ReminderContentTests {
    private struct Refused: Error {}

    private func reminder() -> UNMutableNotificationContent {
        let content = UNMutableNotificationContent()
        content.title = "Standup (in 5 min)"
        content.body = "10:00 – 10:15"
        return content
    }

    /// Marks the content the fallback returns, so a test can tell which path ran.
    private func dot(_ content: UNMutableNotificationContent) -> UNNotificationContent {
        content.subtitle = "dot"
        return content
    }

    @Test func anAcceptedUpdateGivesTheCommunicationContent() {
        var refusals = 0
        let result = ReminderScheduler.decorated(
            reminder(),
            picture: Data([1]),
            update: { content, _ in
                content.subtitle = "communication"
                return content
            },
            fallback: dot,
            onRefusal: { _ in refusals += 1 }
        )
        #expect(result.subtitle == "communication")
        #expect(result.title == "Standup (in 5 min)")
        #expect(result.body == "10:00 – 10:15")
        #expect(refusals == 0)
    }

    @Test func aRefusedUpdateKeepsTheReminderWithTheDot() {
        var refusals = 0
        let result = ReminderScheduler.decorated(
            reminder(),
            picture: Data([1]),
            update: { _, _ in throw Refused() },
            fallback: dot,
            onRefusal: { _ in refusals += 1 }
        )
        #expect(result.subtitle == "dot")
        #expect(result.title == "Standup (in 5 min)")
        #expect(result.body == "10:00 – 10:15")
        #expect(refusals == 1)
    }

    @Test func noPictureSkipsTheUpdate() {
        var updates = 0
        let result = ReminderScheduler.decorated(
            reminder(),
            picture: nil,
            update: { content, _ in
                updates += 1
                return content
            },
            fallback: dot
        )
        #expect(result.subtitle == "dot")
        #expect(updates == 0)
    }

    /// macOS writes the sender's name where the reminder's title was.
    @Test func theSenderNameKeepsTheTimeLeft() {
        let start = Date(timeIntervalSinceReferenceDate: 0)
        let event = CalendarEvent(
            id: "standup", title: "Standup", start: start, end: start.addingTimeInterval(1800), isAllDay: false,
            calendarID: "work", calendarTitle: "Work", link: nil)
        let title = Copy.notificationTitle(event, now: start.addingTimeInterval(-300))
        let intent = ReminderScheduler.messageIntent(for: event, title: title, picture: Data([1]))
        #expect(intent.sender?.displayName == title)
        #expect(title != event.title)
    }

    @Test func aLightCalendarColorGetsADarkSymbol() {
        #expect(ReminderScheduler.symbolIsDark(on: .systemYellow))
        #expect(ReminderScheduler.symbolIsDark(on: .white))
        #expect(!ReminderScheduler.symbolIsDark(on: .systemBlue))
        #expect(!ReminderScheduler.symbolIsDark(on: .black))
    }
}
