#!/usr/bin/env swift
// Renders the site's icons as flat pictures: the leaf layer of Support/AppIcon.icon on a tile in the
// app icon's teal, on Apple's grid (an 824 tile in 1024), with none of the glass that macOS adds.
// `make icon` runs it, then joins the small sizes in artifacts/icon/ into site/favicon.ico.
import AppKit

/// AppKit returns nil here only when it cannot load or allocate the object; stop with its name.
func required<T>(_ value: T?, _ what: String) -> T {
    guard let value else { fatalError("could not create \(what)") }
    return value
}

let leaf = required(NSImage(contentsOfFile: "Support/AppIcon.icon/Assets/leaf.png"), "the leaf layer")
let canvas = NSRect(x: 0, y: 0, width: 1024, height: 1024)
let tile = NSBezierPath(roundedRect: canvas.insetBy(dx: 100, dy: 100), xRadius: 185, yRadius: 185)
// The app icon's fill, #0b6f7a in Support/AppIcon.icon.
let teal = NSColor(srgbRed: 0.04314, green: 0.43529, blue: 0.47843, alpha: 1)

func render(pixels: Int) -> Data {
    let rep = required(
        NSBitmapImageRep(
            bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8,
            samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .calibratedRGB,
            bytesPerRow: 0, bitsPerPixel: 0)?.retagging(with: .sRGB),
        "a \(pixels) px bitmap")
    rep.size = canvas.size
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    NSGraphicsContext.current?.imageInterpolation = .high
    // A shadow is measured in pixels, not in the canvas's units.
    let scale = CGFloat(pixels) / canvas.width
    NSGraphicsContext.saveGraphicsState()
    let shadow = NSShadow()
    shadow.shadowColor = NSColor.black.withAlphaComponent(0.3)
    shadow.shadowBlurRadius = 24 * scale
    shadow.shadowOffset = NSSize(width: 0, height: -10 * scale)
    shadow.set()
    teal.setFill()
    tile.fill()
    NSGraphicsContext.restoreGraphicsState()
    leaf.draw(in: canvas)
    NSGraphicsContext.restoreGraphicsState()
    return required(rep.representation(using: .png, properties: [:]), "PNG data")
}

let outputs = [
    ("site/assets/app-icon.png", 512), ("site/favicon-192.png", 192), ("site/apple-touch-icon.png", 180),
    ("artifacts/icon/favicon-48.png", 48), ("artifacts/icon/favicon-32.png", 32),
    ("artifacts/icon/favicon-16.png", 16),
]
for (path, pixels) in outputs {
    try render(pixels: pixels).write(to: URL(fileURLWithPath: path))
    print("wrote \(path)")
}
