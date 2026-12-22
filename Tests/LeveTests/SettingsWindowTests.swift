import Foundation
import Testing

@testable import Leve

/// The Settings window on a small display, such as a 13-inch Mac's 1280 by 800 (#47).
@MainActor struct SettingsWindowTests {
    private let visible = CGRect(x: 0, y: 0, width: 1280, height: 770)

    @Test func aTallPaneMovesUpUntilItsBottomIsOnTheScreen() {
        let frame = CGRect(x: 390, y: -40, width: 520, height: 740)
        #expect(SettingsWindowController.frame(frame, keptIn: visible).minY == 0)
    }

    @Test func aPaneThatFitsStaysWhereItIs() {
        let frame = CGRect(x: 390, y: 200, width: 520, height: 300)
        #expect(SettingsWindowController.frame(frame, keptIn: visible) == frame)
    }

    @Test func aWindowTallerThanTheScreenKeepsItsTitleBarVisible() {
        let frame = CGRect(x: 390, y: -40, width: 520, height: 800)
        #expect(SettingsWindowController.frame(frame, keptIn: visible).maxY == visible.maxY)
    }
}
