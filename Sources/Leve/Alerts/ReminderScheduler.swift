import AppKit
import Intents
import LeveKit
import OSLog
import Observation
import UserNotifications

/// Keeps the pending notifications equal to the planned reminders. It removes only its own
/// requests, identified by a prefix, and adds a Join button when the event has a call link.
@Observable
final class ReminderScheduler: NSObject, UNUserNotificationCenterDelegate {
    nonisolated private static let prefix = "leve.reminder."
    nonisolated private static let category = "leve.event"
    nonisolated private static let joinAction = "leve.join"
    nonisolated private static let linkKey = "link"
    /// One identifier, so a new notification about media replaces the previous one (#12).
    nonisolated private static let mediaFixID = "leve.media-fix"

    @ObservationIgnored private let center = UNUserNotificationCenter.current()
    @ObservationIgnored private let logger = Logger(subsystem: "com.martonpaulo.leve", category: "reminders")
    /// True when this Mac lets Leve break through Focus; nil until the settings are read.
    private(set) var supportsUrgentDelivery: Bool?
    /// False when notifications for Leve are off in System Settings; nil until read.
    private(set) var notificationsAllowed: Bool?
    /// The event's calendar color. A communication notification shows it as a calendar picture,
    /// with Leve's icon as the small badge; a build without the communication entitlement and its
    /// provisioning profile shows it as a dot beside the text instead (#29).
    @ObservationIgnored var calendarColor: (String) -> NSColor = { _ in .secondaryLabelColor }
    /// Opens the fix in Settings, Breaks, when the media notification is clicked (#12).
    @ObservationIgnored var onOpenMediaFix: () -> Void = {}
    /// True once the refusal of the communication path is logged, so each launch logs it once.
    @ObservationIgnored private var loggedRefusal = false

    override init() {
        super.init()
        center.delegate = self
        let join = UNNotificationAction(identifier: Self.joinAction, title: Copy.joinAction, options: [.foreground])
        center.setNotificationCategories([
            UNNotificationCategory(identifier: Self.category, actions: [join], intentIdentifiers: [])
        ])
    }

    func requestAuthorization() async {
        do {
            _ = try await center.requestAuthorization(options: [.alert, .sound])
        } catch {
            logger.error("Notification authorization failed: \(error.localizedDescription, privacy: .public)")
        }
        await refreshSettings()
    }

    /// Reads the current permission; Settings calls it when it appears and when Leve becomes active.
    func refreshSettings() async {
        let settings = await center.notificationSettings()
        supportsUrgentDelivery = settings.timeSensitiveSetting != .notSupported
        notificationsAllowed = settings.authorizationStatus == .authorized
        logger.notice(
            "Notification status \(settings.authorizationStatus.rawValue, privacy: .public), alerts \(settings.alertSetting.rawValue, privacy: .public), time-sensitive \(settings.timeSensitiveSetting.rawValue, privacy: .public)"
        )
    }

    func replace(with reminders: [PlannedReminder], urgent: Bool, now: Date) async {
        let pending = await center.pendingNotificationRequests()
        let ours = pending.map(\.identifier).filter { $0.hasPrefix(Self.prefix) }
        center.removePendingNotificationRequests(withIdentifiers: ours)
        // Already on screen or in Notification Center: never deliver the same reminder twice.
        let delivered = Set(await center.deliveredNotifications().map(\.request.identifier))

        for reminder in reminders where !delivered.contains(Self.prefix + reminder.event.id) {
            let content = await content(for: reminder.event, at: reminder.fireDate, urgent: urgent)
            let delay = max(1, reminder.fireDate.timeIntervalSince(now))
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
            let request = UNNotificationRequest(
                identifier: Self.prefix + reminder.event.id,
                content: content,
                trigger: trigger
            )
            do {
                try await center.add(request)
            } catch {
                logger.error("Could not schedule a reminder: \(error.localizedDescription, privacy: .public)")
            }
        }
    }

    /// Delivers one notification for `event` now, outside the plan; the Debug menu uses it.
    func sendNow(_ event: CalendarEvent) async {
        let content = await content(for: event, at: .now, urgent: false)
        let request = UNNotificationRequest(identifier: "leve.debug." + event.id, content: content, trigger: nil)
        do {
            try await center.add(request)
        } catch {
            logger.error("Could not send a test notification: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// Says, after a break, which apps kept playing. It never asks for permission: when
    /// notifications are off it posts nothing and returns false, and the fix waits in Settings.
    func postMediaFix(_ apps: [MediaApp]) async -> Bool {
        let status = await center.notificationSettings().authorizationStatus
        guard status == .authorized || status == .provisional else { return false }
        let content = UNMutableNotificationContent()
        content.title = Copy.mediaFixTitle(apps)
        content.body = Copy.mediaFixBody
        content.sound = .default
        let request = UNNotificationRequest(identifier: Self.mediaFixID, content: content, trigger: nil)
        do {
            try await center.add(request)
            return true
        } catch {
            logger.error("Could not post the media fix: \(error.localizedDescription, privacy: .public)")
            return false
        }
    }

    /// One notification's content in two lines, "Standup (in 5 min)" over its time; the calendar's
    /// color as a calendar picture, or as a dot when the system refuses it; a Join button for a
    /// call link.
    private func content(for event: CalendarEvent, at date: Date, urgent: Bool) async -> UNNotificationContent {
        let content = UNMutableNotificationContent()
        content.title = Copy.notificationTitle(event, now: date)
        content.body = Copy.timeRange(event)
        content.sound = .default
        content.interruptionLevel = urgent ? .timeSensitive : .active
        if let link = event.link {
            content.categoryIdentifier = Self.category
            content.userInfo = [Self.linkKey: link.url.absoluteString]
        }
        let color = calendarColor(event.calendarID)
        let picture = Self.calendarPicture(color)
        if let picture {
            // The donation and the update each get their own intent: one value sent to the
            // nonisolated donate() and used again afterwards would cross isolation regions.
            let donation = INInteraction(intent: Self.messageIntent(for: event, picture: picture), response: nil)
            donation.direction = .incoming
            do {
                try await donation.donate()
            } catch {
                logRefusal(error)
            }
        }
        return Self.decorated(
            content,
            picture: picture,
            update: { try $0.updating(from: Self.messageIntent(for: event, picture: $1)) },
            fallback: { plain in
                if let dot = self.colorDot(color) {
                    plain.attachments = [dot]
                }
                return plain
            },
            onRefusal: logRefusal
        )
    }

    /// The one place that chooses between the communication picture and the dot (#29). A missing
    /// picture or a refused update gives the fallback, so a build without the entitlement or the
    /// provisioning profile still posts the reminder, as before.
    static func decorated(
        _ content: UNMutableNotificationContent,
        picture: Data?,
        update: (UNMutableNotificationContent, Data) throws -> UNNotificationContent,
        fallback: (UNMutableNotificationContent) -> UNNotificationContent,
        onRefusal: (any Error) -> Void = { _ in }
    ) -> UNNotificationContent {
        guard let picture else { return fallback(content) }
        do {
            return try update(content, picture)
        } catch {
            onRefusal(error)
            return fallback(content)
        }
    }

    /// An incoming message from a sender named after the event, whose picture is the calendar
    /// picture; macOS then heads the notification with it and badges it with Leve's icon, as
    /// Panoram does. It carries no message words.
    private static func messageIntent(for event: CalendarEvent, picture: Data) -> INSendMessageIntent {
        let sender = INPerson(
            personHandle: INPersonHandle(value: event.id, type: .unknown),
            nameComponents: nil,
            displayName: event.title,
            image: INImage(imageData: picture),
            contactIdentifier: nil,
            customIdentifier: event.id
        )
        return INSendMessageIntent(
            recipients: nil,
            outgoingMessageType: .outgoingMessageText,
            content: nil,
            speakableGroupName: nil,
            conversationIdentifier: event.id,
            serviceName: nil,
            sender: sender,
            attachments: nil
        )
    }

    /// A PNG of the SF Symbol `calendar` on a rounded square filled with `color`; the symbol is
    /// black on a light color, such as yellow, and white otherwise.
    private static func calendarPicture(_ color: NSColor) -> Data? {
        let side = 128.0
        let ink: NSColor = symbolIsDark(on: color) ? .black : .white
        guard
            let symbol = NSImage(systemSymbolName: "calendar", accessibilityDescription: nil)?
                .withSymbolConfiguration(
                    NSImage.SymbolConfiguration(pointSize: 64, weight: .medium)
                        .applying(NSImage.SymbolConfiguration(paletteColors: [ink]))
                )
        else { return nil }
        let image = NSImage(size: NSSize(width: side, height: side), flipped: false) { rect in
            color.setFill()
            NSBezierPath(roundedRect: rect, xRadius: side * 0.22, yRadius: side * 0.22).fill()
            let size = symbol.size
            let origin = NSPoint(x: rect.midX - size.width / 2, y: rect.midY - size.height / 2)
            symbol.draw(in: NSRect(origin: origin, size: size))
            return true
        }
        guard
            let tiff = image.tiffRepresentation,
            let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
        else { return nil }
        return png
    }

    /// True when `color` is light enough that a white symbol on it would be hard to read: its
    /// relative luminance (WCAG) is above 0.6.
    static func symbolIsDark(on color: NSColor) -> Bool {
        guard let rgb = color.usingColorSpace(.sRGB) else { return false }
        func linear(_ channel: CGFloat) -> CGFloat {
            channel <= 0.04045 ? channel / 12.92 : pow((channel + 0.055) / 1.055, 2.4)
        }
        let luminance =
            0.2126 * linear(rgb.redComponent) + 0.7152 * linear(rgb.greenComponent)
            + 0.0722 * linear(rgb.blueComponent)
        return luminance > 0.6
    }

    private func logRefusal(_ error: any Error) {
        guard !loggedRefusal else { return }
        loggedRefusal = true
        logger.notice(
            "Reminders show the calendar dot; the communication picture was refused: \(error.localizedDescription, privacy: .public)"
        )
    }

    /// A PNG of a dot in `color`. The system moves the file into its own store when the request is
    /// added, so each notification writes a new one.
    private func colorDot(_ color: NSColor) -> UNNotificationAttachment? {
        let side = 64.0
        let image = NSImage(size: NSSize(width: side, height: side), flipped: false) { rect in
            color.setFill()
            NSBezierPath(ovalIn: rect.insetBy(dx: 14, dy: 14)).fill()
            return true
        }
        guard
            let tiff = image.tiffRepresentation,
            let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
        else { return nil }
        let url = FileManager.default.temporaryDirectory.appending(path: "leve-dot-\(UUID().uuidString).png")
        do {
            try png.write(to: url)
            return try UNNotificationAttachment(identifier: "dot", url: url)
        } catch {
            logger.error("Could not attach the calendar color: \(error.localizedDescription, privacy: .public)")
            return nil
        }
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions {
        [.banner, .sound]
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse
    ) async {
        let content = response.notification.request.content
        if response.notification.request.identifier == Self.mediaFixID {
            guard response.actionIdentifier == UNNotificationDefaultActionIdentifier else { return }
            await MainActor.run { onOpenMediaFix() }
            return
        }
        guard
            response.actionIdentifier == Self.joinAction
                || response.actionIdentifier == UNNotificationDefaultActionIdentifier,
            let link = content.userInfo[Self.linkKey] as? String,
            let url = URL(string: link)
        else { return }
        await MainActor.run { _ = NSWorkspace.shared.open(url) }
    }
}
