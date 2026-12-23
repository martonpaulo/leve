// Draws Leve's own alert and break views into App Store pictures, off screen, with an invented event.
// scripts/store-screenshots.sh compiles it into one file with those views, so it can read their private
// types; read that script for what the pictures leave out. No window is ever ordered in.
import AppKit
import LeveKit
import SwiftUI

/// Never ordered in, but its controls draw as in the key window they have on screen.
private final class KeyLookingWindow: NSWindow {
    override var isKeyWindow: Bool { true }
    override var isMainWindow: Bool { true }
}

@main
enum StoreScreenshots {
    /// Points; at two pixels a point, 2880 x 1800, the largest size Apple accepts for a Mac app.
    private static let size = CGSize(width: 1440, height: 900)
    private static let scale = 2

    static func main() throws {
        NSApplication.shared.setActivationPolicy(.prohibited)
        let folder = URL(fileURLWithPath: CommandLine.arguments[1])
        let now = Date.now
        // The views count down from the real clock, so the event starts in 0:42 and the time zone moves
        // to make that 10:00 AM.
        let left: TimeInterval = 42
        let start = Int(now.addingTimeInterval(left).timeIntervalSince1970)
        let minutes = 10 * 60 - (start / 60) % (24 * 60)
        setenv("TZ", String(format: "GMT%@%02d%02d", minutes < 0 ? "-" : "+", abs(minutes) / 60, abs(minutes) % 60), 1)
        NSTimeZone.resetSystemTimeZone()
        let event = CalendarEvent(
            id: "invented", title: "Design review", start: now.addingTimeInterval(left),
            end: now.addingTimeInterval(left + 30 * 60), isAllDay: false, calendarID: "work",
            calendarTitle: "Work",
            link: URL(string: "https://meet.google.com").map { MeetingLink(url: $0, provider: .googleMeet) })
        let tint = Color(nsColor: .systemIndigo)
        try write(
            FullScreenAlertView(
                event: event, tint: tint, presentedAt: now.addingTimeInterval(left - 60), onJoin: {}, onClose: {},
                onNever: {}),
            tint: tint, to: folder.appendingPathComponent("1-alert.png"))
        try write(
            BreakView(end: now.addingTimeInterval(4 * 60 + 12), minutes: 5, onSkip: {}, onLater: {}),
            tint: BreakView.tint, to: folder.appendingPathComponent("2-break.png"))
    }

    private static func write(_ content: some View, tint: Color, to file: URL) throws {
        let frame = CGRect(origin: .zero, size: size)
        let hosting = NSHostingView(
            rootView: OverlayBackdrop(tint: tint) { content }
                .environment(\.appearsActive, true)
                .background(Color(nsColor: .windowBackgroundColor)))
        hosting.frame = frame
        let window = KeyLookingWindow(contentRect: frame, styleMask: .borderless, backing: .buffered, defer: true)
        window.appearance = NSAppearance(named: .aqua)
        window.contentView = hosting
        // The backdrop settles while the real window fades in; let it end.
        RunLoop.main.run(until: .now.addingTimeInterval(0.3))
        hosting.layoutSubtreeIfNeeded()
        guard
            let bitmap = NSBitmapImageRep(
                bitmapDataPlanes: nil, pixelsWide: Int(size.width) * scale, pixelsHigh: Int(size.height) * scale,
                bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
        else { fatalError("could not create the bitmap") }
        bitmap.size = size
        hosting.cacheDisplay(in: frame, to: bitmap)
        // Drawn once more without transparency: a picture for the store is opaque.
        guard let drawn = bitmap.cgImage, let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: drawn.width, height: drawn.height, bitsPerComponent: 8, bytesPerRow: 0,
                space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { fatalError("could not create the opaque picture") }
        context.draw(drawn, in: CGRect(x: 0, y: 0, width: drawn.width, height: drawn.height))
        guard let opaque = context.makeImage(),
            let png = NSBitmapImageRep(cgImage: opaque).representation(using: .png, properties: [:])
        else { fatalError("could not write a PNG") }
        try png.write(to: file)
    }
}
