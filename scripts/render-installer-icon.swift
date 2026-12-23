#!/usr/bin/env swift
// Renders Leve's disk-image and volume icon, Support/AppInstallerIcon.icns, at every icns size:
// the app icon on a light drive body, so the installer reads as an installer and not as a second
// app. Adapted from WindowHop's scripts/render-installer-icon.swift (#7).
// `make icon` runs it after exporting the app icon to artifacts/icon/AppIcon-1024.png.
import AppKit

/// AppKit returns nil here only when it cannot allocate the object; stop with its name.
func required<T>(_ value: T?, _ what: String) -> T {
    guard let value else { fatalError("could not create \(what)") }
    return value
}

let sourcePath = "artifacts/icon/AppIcon-1024.png"
let iconsetPath = "artifacts/AppInstallerIcon.iconset"
let outputPath = "Support/AppInstallerIcon.icns"
let fileManager = FileManager.default
guard let appIcon = NSImage(contentsOfFile: sourcePath) else {
    fatalError("Missing \(sourcePath); run `make icon`")
}
try? fileManager.removeItem(atPath: iconsetPath)
try fileManager.createDirectory(atPath: iconsetPath, withIntermediateDirectories: true)

func render(pixels: Int) throws -> Data {
    let logicalSize = NSSize(width: 1024, height: 1024)
    let rep = required(
        NSBitmapImageRep(
            bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8,
            samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
            bytesPerRow: 0, bitsPerPixel: 0),
        "a \(pixels) px bitmap")
    rep.size = logicalSize
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    NSColor.clear.setFill()
    NSRect(origin: .zero, size: logicalSize).fill()

    let bodyRect = NSRect(x: 122, y: 82, width: 780, height: 860)
    let body = NSBezierPath(roundedRect: bodyRect, xRadius: 142, yRadius: 142)
    NSGraphicsContext.current?.saveGraphicsState()
    let shadow = NSShadow()
    shadow.shadowColor = NSColor.black.withAlphaComponent(0.22)
    shadow.shadowBlurRadius = 34
    shadow.shadowOffset = NSSize(width: 0, height: -18)
    shadow.set()
    NSColor(calibratedWhite: 0.9, alpha: 1).setFill()
    body.fill()
    NSGraphicsContext.current?.restoreGraphicsState()

    required(
        NSGradient(colors: [NSColor(calibratedWhite: 0.99, alpha: 1), NSColor(calibratedWhite: 0.84, alpha: 1)]),
        "the body gradient"
    ).draw(in: body, angle: -90)

    let lipRect = NSRect(x: bodyRect.minX, y: bodyRect.minY, width: bodyRect.width, height: 190)
    let lip = NSBezierPath(roundedRect: lipRect, xRadius: 92, yRadius: 92)
    required(
        NSGradient(colors: [NSColor(calibratedWhite: 0.78, alpha: 1), NSColor(calibratedWhite: 0.9, alpha: 1)]),
        "the lip gradient"
    ).draw(in: lip, angle: -90)
    NSColor(calibratedWhite: 0.55, alpha: 0.6).setStroke()
    lip.lineWidth = 3
    lip.stroke()

    appIcon.draw(
        in: NSRect(x: 244, y: 300, width: 536, height: 536), from: .zero, operation: .sourceOver,
        fraction: 1, respectFlipped: true, hints: [.interpolation: NSImageInterpolation.high])

    // The drive's light, in the app icon's teal.
    NSColor(srgbRed: 0.04314, green: 0.43529, blue: 0.47843, alpha: 1).setFill()
    NSBezierPath(ovalIn: NSRect(x: 814, y: 126, width: 46, height: 46)).fill()
    NSGraphicsContext.restoreGraphicsState()
    return required(rep.representation(using: .png, properties: [:]), "PNG data")
}

let variants: [(String, Int)] = [
    ("icon_16x16.png", 16), ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32), ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128), ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256), ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512), ("icon_512x512@2x.png", 1024),
]
for (name, pixels) in variants {
    try render(pixels: pixels).write(to: URL(fileURLWithPath: iconsetPath).appendingPathComponent(name))
}

let process = Process()
process.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
process.arguments = ["-c", "icns", iconsetPath, "-o", outputPath]
try process.run()
process.waitUntilExit()
guard process.terminationStatus == 0 else { fatalError("iconutil failed") }
print("wrote \(outputPath) with \(variants.count) icon representations")
