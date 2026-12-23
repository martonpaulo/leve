import Foundation
import LeveKit
import Testing

/// The shared table of cases (#50): `Tests/SharedCases/cases.json` holds the GNOME extension's
/// JavaScript rules to the Kit. This suite checks every expected value there against the Kit, so the
/// table's answers are the Kit's own; `gnome/tests/cases.test.js` reads the same file.
@Suite struct SharedCaseTests {
    /// A group this suite does not read would pass unchecked.
    @Test func everyGroupIsRead() throws {
        let groups = try SharedCases.table().object.filter { $0.key != "about" && !$0.value.array.isEmpty }.keys
        let read: Set<String> = [
            "attention", "background", "minutesUntilStart", "identity", "choiceKeyFromOccurrenceID", "displayOrder",
            "menuBarStatus", "showsText", "showsPendingBreak", "pendingAllDayCount", "reminders", "dueFullScreen",
            "dueSpokenAlerts", "keepsFullScreen", "delivered", "isInAlertingEvent", "shouldSayTime", "spokenTime",
            "eventPhrase", "speechInterval", "speechHours", "breakTracker", "eventStartsSoon", "workHours",
            "meetingLink", "overlayDisplay", "entrance",
        ]
        #expect(Set(groups) == read)
    }

    @Test func attention() throws {
        for item in try SharedCases.group("attention") {
            let attention = EventAttention.resolve(
                rule: try item.rule("rule"), override: try item.override("override"))
            let expect = item["expect"]
            #expect(attention.isListed == expect["listed"].bool, "\(item.name)")
            #expect(attention.isAlerting == expect["alerting"].bool, "\(item.name)")
            #expect(attention.blocksScreen == expect["blocksScreen"].bool, "\(item.name)")
        }
    }

    @Test func eventProperties() throws {
        for item in try SharedCases.group("background") {
            #expect(try item.event("event").isBackground == item["expect"].bool, "\(item.name)")
        }
        for item in try SharedCases.group("minutesUntilStart") {
            let minutes = try item.event("event").minutesUntilStart(from: try item.date("now"))
            #expect(minutes == item["expect"].int, "\(item.name)")
        }
        for item in try SharedCases.group("identity") {
            let event = try item.event("event")
            #expect(event.id == item["expect"]["id"].string, "\(item.name)")
            #expect(event.seriesID == item["expect"]["seriesID"].string, "\(item.name)")
            #expect(event.choiceKey(calendar: item.calendar) == item["expect"]["choiceKey"].string, "\(item.name)")
        }
        for item in try SharedCases.group("choiceKeyFromOccurrenceID") {
            let key = CalendarEvent.choiceKey(fromOccurrenceID: item["id"].string ?? "", calendar: item.calendar)
            #expect(key == item["expect"].string, "\(item.name)")
        }
        for item in try SharedCases.group("displayOrder") {
            let titles = try item.events().map(\.event).sorted(by: CalendarEvent.displayOrder).map(\.title)
            #expect(titles == item["expect"].strings, "\(item.name)")
        }
    }

    @Test func menuBar() throws {
        for item in try SharedCases.group("menuBarStatus") {
            let status = MenuBarStatus.resolve(
                events: try item.events(), now: try item.date("now"),
                countdownMinutes: item["countdownMinutes"].int ?? 0)
            let expected = try item.status("expect")
            #expect(status == expected, "\(item.name)")
        }
        for item in try SharedCases.group("showsText") {
            let shows = try item.status("status").showsText(
                freeUntil: item["freeUntil"].bool ?? false, nothingElse: item["nothingElse"].bool ?? false)
            #expect(shows == item["expect"].bool, "\(item.name)")
        }
        for item in try SharedCases.group("showsPendingBreak") {
            let shows = try item.status("status").showsPendingBreak(item["pending"].bool ?? false)
            #expect(shows == item["expect"].bool, "\(item.name)")
        }
        for item in try SharedCases.group("pendingAllDayCount") {
            let count = MenuBarStatus.pendingAllDayCount(events: try item.events(), now: try item.date("now"))
            #expect(count == item["expect"].int, "\(item.name)")
        }
    }

    @Test func alerts() throws {
        for item in try SharedCases.group("reminders") {
            let events = try item.events()
            let planned = AlertPlanner.reminders(
                events: events, now: try item.date("now"), leadMinutes: item["leadMinutes"].int,
                delivered: try item.ids("delivered", in: events),
                fullScreenLeadMinutes: item["fullScreenLeadMinutes"].int)
            let expected = try item["expect"].array.map {
                (title: $0["title"].string, fireDate: try item.date($0["fireDate"]))
            }
            #expect(planned.map(\.event.title) == expected.map(\.title), "\(item.name)")
            #expect(planned.map(\.fireDate) == expected.map(\.fireDate), "\(item.name)")
        }
        for item in try SharedCases.group("dueFullScreen") {
            let events = try item.events()
            let due = AlertPlanner.dueFullScreen(
                events: events, now: try item.date("now"), leadMinutes: item["leadMinutes"].int,
                alreadyHandled: try item.ids("handled", in: events))
            #expect(due.map(\.title) == item["expect"].strings, "\(item.name)")
        }
        for item in try SharedCases.group("dueSpokenAlerts") {
            let events = try item.events()
            let due = AlertPlanner.dueSpokenAlerts(
                events: events, now: try item.date("now"), leadMinutes: item["leadMinutes"].int,
                alreadySpoken: try item.ids("spoken", in: events))
            #expect(due.map(\.title) == item["expect"].strings, "\(item.name)")
        }
        for item in try SharedCases.group("keepsFullScreen") {
            let events = try item.events()
            let id = events.first { $0.event.title == item["eventTitle"].string }?.event.id ?? "absent"
            let keeps = AlertPlanner.keepsFullScreen(
                eventID: id, events: events, now: try item.date("now"), paused: item["paused"].bool ?? false)
            #expect(keeps == item["expect"].bool, "\(item.name)")
        }
        for item in try SharedCases.group("delivered") {
            let fireDates = try item["fireDates"].object.mapValues { try item.date($0) }
            let delivered = AlertPlanner.delivered(fireDates: fireDates, now: try item.date("now"))
            #expect(delivered.sorted() == item["expect"].strings, "\(item.name)")
        }
        for item in try SharedCases.group("isInAlertingEvent") {
            let inEvent = AlertPlanner.isInAlertingEvent(events: try item.events(), now: try item.date("now"))
            #expect(inEvent == item["expect"].bool, "\(item.name)")
        }
    }

    @Test func speech() throws {
        for item in try SharedCases.group("shouldSayTime") {
            let say = AlertPlanner.shouldSayTime(
                now: try item.date("now"), interval: try item.interval("interval"), hours: try item.speechHours(),
                paused: item["paused"].bool ?? false, away: item["away"].bool ?? false, events: try item.events(),
                lastSpokenMinute: item["lastSpokenMinute"].isNull ? nil : try item.date("lastSpokenMinute"),
                calendar: item.calendar)
            #expect(say == item["expect"].bool, "\(item.name)")
        }
        for item in try SharedCases.group("spokenTime") {
            let phrase = SpokenTime.phrase(for: try item.date("now"), calendar: item.calendar)
            #expect(phrase == item["expect"].string, "\(item.name)")
        }
        for item in try SharedCases.group("eventPhrase") {
            let phrase = SpokenTime.eventPhrase(title: item["title"].string ?? "", minutes: item["minutes"].int ?? 0)
            #expect(phrase == item["expect"].string, "\(item.name)")
        }
        for item in try SharedCases.group("speechInterval") {
            let boundary = try item.interval("interval").isBoundary(try item.date("now"), calendar: item.calendar)
            #expect(boundary == item["expect"].bool, "\(item.name)")
        }
        for item in try SharedCases.group("speechHours") {
            let inside = try item.speechHours().contains(try item.date("now"), calendar: item.calendar)
            #expect(inside == item["expect"].bool, "\(item.name)")
        }
    }

    @Test func breaks() throws {
        for item in try SharedCases.group("breakTracker") {
            var tracker = BreakTracker(now: try item.date("start"))
            let schedule = BreakSchedule(workMinutes: item["work"].int ?? 0, breakMinutes: item["break"].int ?? 0)
            for step in item["steps"].array {
                try SharedCases.run(step, on: &tracker, schedule: schedule, in: item)
            }
        }
        for item in try SharedCases.group("eventStartsSoon") {
            let soon = BreakTracker.eventStartsSoon(
                events: try item.events(), now: try item.date("now"), minutes: item["minutes"].int ?? 0)
            #expect(soon == item["expect"].bool, "\(item.name)")
        }
    }

    @Test func workHours() throws {
        for item in try SharedCases.group("workHours") {
            let hours = WorkHours(
                startHour: item["hours"].array.first?.int ?? 0, endHour: item["hours"].array.last?.int ?? 0,
                weekdays: Set(item["weekdays"].array.compactMap(\.int)))
            let now = try item.date("now")
            #expect(hours.contains(now, calendar: item.calendar) == item["expect"]["contains"].bool, "\(item.name)")
            let change = item["expect"]["nextChange"]
            guard !change.isAbsent else { continue }
            let expected = change.isNull ? nil : try item.date(change)
            #expect(hours.nextChange(after: now, calendar: item.calendar) == expected, "\(item.name)")
        }
    }

    @Test func meetingLinks() throws {
        for item in try SharedCases.group("meetingLink") {
            let link = MeetingLink.resolve(
                url: item["url"].string.flatMap(URL.init(string:)), location: item["location"].string,
                notes: item["notes"].string)
            let expect = item["expect"]
            guard !expect.isNull else {
                #expect(link == nil, "\(item.name)")
                continue
            }
            #expect(link?.provider.rawValue == expect["provider"].string, "\(item.name)")
            // An address with no scheme gets one: https on Linux, http from NSDataDetector, so those
            // cases name the host and the path only.
            if let url = expect["url"].string {
                #expect(link?.url.absoluteString == url, "\(item.name)")
            } else {
                #expect(link?.url.host() == expect["host"].string, "\(item.name)")
                #expect(link?.url.path() == expect["path"].string, "\(item.name)")
            }
        }
    }

    @Test func overlays() throws {
        for item in try SharedCases.group("overlayDisplay") {
            let display = OverlayDisplay.content(
                connected: item["connected"].array.compactMap(\.int).map(UInt32.init),
                previous: item["previous"].int.map(UInt32.init), pointer: item["pointer"].int.map(UInt32.init))
            #expect(display.map(Int.init) == item["expect"].int, "\(item.name)")
        }
        for item in try SharedCases.group("entrance") {
            let entrance = OverlayDisplay.entrance(reduceMotion: item["reduceMotion"].bool ?? false)
            #expect(entrance.fade == item["expect"]["fade"].number, "\(item.name)")
            #expect(entrance.soundRise == item["expect"]["soundRise"].number, "\(item.name)")
        }
    }
}

/// One JSON value of the table, read without casts.
enum JSONValue: Decodable, Sendable {
    case absent
    case null
    case bool(Bool)
    case number(Double)
    case string(String)
    case array([JSONValue])
    case object([String: JSONValue])

    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if container.decodeNil() {
            self = .null
        } else if let value = try? container.decode(Bool.self) {
            self = .bool(value)
        } else if let value = try? container.decode(Double.self) {
            self = .number(value)
        } else if let value = try? container.decode(String.self) {
            self = .string(value)
        } else if let value = try? container.decode([JSONValue].self) {
            self = .array(value)
        } else {
            self = .object(try container.decode([String: JSONValue].self))
        }
    }

    subscript(key: String) -> JSONValue {
        if case .object(let fields) = self { return fields[key] ?? .absent }
        return .absent
    }

    var bool: Bool? {
        if case .bool(let value) = self { return value }
        return nil
    }

    var number: Double? {
        if case .number(let value) = self { return value }
        return nil
    }

    var int: Int? { number.map { Int($0) } }

    var string: String? {
        if case .string(let value) = self { return value }
        return nil
    }

    var array: [JSONValue] {
        if case .array(let values) = self { return values }
        return []
    }

    var object: [String: JSONValue] {
        if case .object(let fields) = self { return fields }
        return [:]
    }

    var strings: [String] { array.compactMap(\.string) }
    var isNull: Bool {
        switch self {
        case .null, .absent: true
        default: false
        }
    }

    var isAbsent: Bool {
        if case .absent = self { return true }
        return false
    }
}

struct SharedCaseError: Error, CustomStringConvertible {
    let description: String
}

/// One case of a group, with the readers every rule's inputs need.
struct SharedCase {
    let value: JSONValue
    let day: String

    var name: String { value["name"].string ?? "unnamed" }

    subscript(key: String) -> JSONValue { value[key] }

    /// The case's calendar: Gregorian, in its time zone (UTC unless it names another).
    var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = value["timeZone"].string.flatMap(TimeZone.init(identifier:)) ?? .gmt
        return calendar
    }

    func date(_ key: String) throws -> Date { try date(value[key]) }

    /// "10:00" on the fixture day, "2026-10-05T09:00" in the case's zone, or "…Z" in UTC.
    func date(_ field: JSONValue) throws -> Date {
        guard let text = field.string else { throw SharedCaseError(description: "\(name): no time in \(field)") }
        var zone = calendar
        var wall = text
        if text.hasSuffix("Z") {
            zone.timeZone = .gmt
            wall.removeLast()
        }
        if !wall.contains("T") { wall = "\(day)T\(wall)" }
        let parts = wall.split(whereSeparator: { "-T:".contains($0) }).compactMap { Int($0) }
        guard parts.count >= 5,
            let date = zone.date(
                from: DateComponents(
                    year: parts[0], month: parts[1], day: parts[2], hour: parts[3], minute: parts[4],
                    second: parts.count > 5 ? parts[5] : 0))
        else { throw SharedCaseError(description: "\(name): unreadable time \(text)") }
        return date
    }

    func rule(_ key: String) throws -> CalendarRule {
        guard let rule = CalendarRule(rawValue: value[key].string ?? "everything") else {
            throw SharedCaseError(description: "\(name): unknown rule")
        }
        return rule
    }

    func override(_ key: String) throws -> EventOverride? {
        guard let text = value[key].string else { return nil }
        guard let override = EventOverride(rawValue: text) else {
            throw SharedCaseError(description: "\(name): unknown override \(text)")
        }
        return override
    }

    func interval(_ key: String) throws -> SpeechInterval {
        guard let interval = SpeechInterval(rawValue: value[key].int ?? -1) else {
            throw SharedCaseError(description: "\(name): unknown interval")
        }
        return interval
    }

    func speechHours() throws -> SpeechHours {
        let hours = value["hours"].array.compactMap(\.int)
        guard hours.count == 2 else { throw SharedCaseError(description: "\(name): hours need two values") }
        return SpeechHours(startHour: hours[0], endHour: hours[1])
    }

    func event(_ key: String) throws -> CalendarEvent { try makeEvent(value[key]) }

    func makeEvent(_ field: JSONValue) throws -> CalendarEvent {
        let title = field["title"].string ?? ""
        let start = try date(field["start"])
        guard let availability = Availability(rawValue: field["availability"].string ?? "busy") else {
            throw SharedCaseError(description: "\(name): unknown availability")
        }
        return CalendarEvent(
            id: CalendarEvent.occurrenceID(eventIdentifier: title, start: start), title: title, start: start,
            end: start.addingTimeInterval(Double((field["minutes"].int ?? 30) * 60)),
            isAllDay: field["allDay"].bool ?? false, calendarID: "work", calendarTitle: "Work", link: nil,
            availability: availability)
    }

    /// The case's events, each with the attention its rule and override give.
    func events() throws -> [AttendedEvent] {
        try value["events"].array.map { field in
            let rule = try SharedCase(value: field, day: day).rule("rule")
            let override = try SharedCase(value: field, day: day).override("override")
            return AttendedEvent(event: try makeEvent(field), attention: .resolve(rule: rule, override: override))
        }
    }

    /// The ids of the events a list of titles names.
    func ids(_ key: String, in events: [AttendedEvent]) throws -> Set<String> {
        Set(
            try value[key].strings.map { title in
                guard let id = events.first(where: { $0.event.title == title })?.event.id else {
                    throw SharedCaseError(description: "\(name): no event \(title)")
                }
                return id
            })
    }

    func status(_ key: String) throws -> MenuBarStatus {
        let field = value[key]
        let title = field["title"].string ?? ""
        switch field["kind"].string {
        case "clear": return .clear
        case "freeUntil": return .freeUntil(try date(field["date"]))
        case "upcoming": return .upcoming(title: title, minutes: field["minutes"].int ?? 0)
        case "ongoing":
            return .ongoing(title: title, minutesLeft: field["minutesLeft"].int ?? 0, end: try date(field["end"]))
        default: throw SharedCaseError(description: "\(name): unknown status")
        }
    }
}

enum SharedCases {
    /// `Tests/SharedCases/cases.json`, found from this file's path, so no target declares it.
    static func table() throws -> JSONValue {
        let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .appendingPathComponent("SharedCases/cases.json")
        return try JSONDecoder().decode(JSONValue.self, from: try Data(contentsOf: file))
    }

    static func group(_ key: String) throws -> [SharedCase] {
        let table = try table()
        let cases = table[key].array
        guard !cases.isEmpty, let day = table["day"].string else {
            throw SharedCaseError(description: "cases.json has no group \(key)")
        }
        return cases.map { SharedCase(value: $0, day: day) }
    }

    /// One step of a break case: a tick or a run of minute ticks, Later, or a restart, then the
    /// tracker's state when the step names it.
    static func run(_ step: JSONValue, on tracker: inout BreakTracker, schedule: BreakSchedule, in item: SharedCase)
        throws
    {
        let context = BreakContext(
            idleSeconds: step["idle"].number ?? 0, isBusy: step["busy"].bool ?? false,
            eventStartsSoon: step["soon"].bool ?? false, isPaused: step["paused"].bool ?? false)
        var ticks: [Date] = []
        if !step["tick"].isAbsent {
            ticks = [try item.date(step["tick"])]
        } else if step["ticks"].array.count == 2 {
            var minute = try item.date(step["ticks"].array[0])
            let last = try item.date(step["ticks"].array[1])
            while minute <= last {
                ticks.append(minute)
                minute.addTimeInterval(60)
            }
        } else if step["defer"].bool == true {
            tracker.defer()
        } else if !step["restart"].isAbsent {
            tracker.restart(now: try item.date(step["restart"]))
        }
        for tick in ticks {
            let due = tracker.isDue(now: tick, context: context, schedule: schedule)
            #expect(due == step["due"].bool, "\(item.name) at \(tick)")
        }
        if let pending = step["pending"].bool {
            #expect(tracker.isPending == pending, "\(item.name)")
        }
        if !step["workStart"].isAbsent {
            #expect(tracker.workStart == (try item.date(step["workStart"])), "\(item.name)")
        }
    }
}
