import Foundation

/// The weekly working hours, such as 9:00 to 18:00 from Monday to Friday (#17). The start hour is
/// included and the end hour is not, so 18:00 is already off work; `SpeechHours` includes its end
/// hour instead. A start after the end spans midnight, and the span belongs to the weekday it
/// started on: Friday 22 to 6 covers Saturday 3:00. A start equal to the end, or no weekday, means
/// no working hours at all.
public struct WorkHours: Sendable, Equatable {
    public let startHour: Int
    public let endHour: Int
    /// `Calendar` weekday numbers: 1 is Sunday, 7 is Saturday.
    public let weekdays: Set<Int>

    public init(startHour: Int, endHour: Int, weekdays: Set<Int>) {
        self.startHour = startHour
        self.endHour = endHour
        self.weekdays = weekdays
    }

    public func contains(_ date: Date, calendar: Calendar) -> Bool {
        guard startHour != endHour else { return false }
        let parts = calendar.dateComponents([.hour, .minute, .weekday], from: date)
        let minute = (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
        let weekday = parts.weekday ?? 0
        let start = startHour * 60
        let end = endHour * 60
        if start < end {
            return weekdays.contains(weekday) && start <= minute && minute < end
        }
        // 1 (Sunday) follows 7 (Saturday).
        let previousWeekday = (weekday + 5) % 7 + 1
        return (minute >= start && weekdays.contains(weekday)) || (minute < end && weekdays.contains(previousWeekday))
    }

    /// The next moment after `date` when `contains` changes, for "Working until 18:00" and "Off
    /// work until Mon 9:00". nil when it never changes, as with no weekday or equal hours.
    public func nextChange(after date: Date, calendar: Calendar) -> Date? {
        let current = contains(date, calendar: calendar)
        let today = calendar.startOfDay(for: date)
        // A week and a day reach the next start from any moment, even across a whole weekend.
        for offset in 0...8 {
            guard let day = calendar.date(byAdding: .day, value: offset, to: today) else { continue }
            let boundaries = [startHour, endHour].sorted().compactMap {
                calendar.date(bySettingHour: $0, minute: 0, second: 0, of: day)
            }
            for boundary in boundaries where boundary > date && contains(boundary, calendar: calendar) != current {
                return boundary
            }
        }
        return nil
    }
}
