import Foundation
import Testing

/// A `UserDefaults` store one test uses, kept in a temporary folder and removed with it (#39).
/// A named suite (`UserDefaults(suiteName: "x")`) lives in `~/Library/Preferences`, and
/// `removePersistentDomain` leaves its empty plist there; deleting that file races with the
/// preferences daemon, which writes it again. A suite named by an absolute path is stored at that
/// path instead, so nothing reaches the owner's preferences (as martonpaulo/workbench#2272 found).
final class ScratchDefaults {
    let folder: URL
    let suite: String
    let defaults: UserDefaults

    init() throws {
        folder = FileManager.default.temporaryDirectory.appending(path: "leve-defaults-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        suite = folder.appending(path: "store").path
        guard let defaults = UserDefaults(suiteName: suite) else { throw CocoaError(.fileWriteUnknown) }
        self.defaults = defaults
    }

    /// Empties the store and removes its folder.
    func remove() {
        defaults.removePersistentDomain(forName: suite)
        CFPreferencesAppSynchronize(suite as CFString)
        try? FileManager.default.removeItem(at: folder)
    }
}

/// A test run leaves nothing in `~/Library/Preferences` (#23, #39).
@Suite struct ScratchDefaultsTests {
    private static var preferences: Set<String> {
        let folder = URL(fileURLWithPath: NSHomeDirectory()).appending(path: "Library/Preferences")
        return Set((try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? [])
    }

    @Test func aScratchStoreWritesOutsideThePreferencesAndIsRemoved() throws {
        let before = Self.preferences
        let scratch = try ScratchDefaults()
        scratch.defaults.set(5, forKey: "reminderLeadMinutes")
        CFPreferencesAppSynchronize(scratch.suite as CFString)
        #expect(
            FileManager.default.fileExists(atPath: scratch.suite + ".plist"), "the store is the file in its own folder")
        scratch.remove()
        #expect(!FileManager.default.fileExists(atPath: scratch.folder.path))
        #expect(Self.preferences.subtracting(before).filter { $0.contains("leve") }.isEmpty)
    }

    /// Any other named suite would write `~/Library/Preferences` again: a test's store goes
    /// through `ScratchDefaults`.
    @Test func noOtherTestMakesANamedSuite() {
        let tests = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        var found: [String] = []
        let walker = FileManager.default.enumerator(at: tests, includingPropertiesForKeys: nil)
        while let file = walker?.nextObject() as? URL {
            guard file.pathExtension == "swift", file.lastPathComponent != "ScratchDefaults.swift",
                let text = try? String(contentsOf: file, encoding: .utf8), text.contains("UserDefaults(suiteName:")
            else { continue }
            found.append(file.lastPathComponent)
        }
        #expect(found.isEmpty, "use ScratchDefaults instead in \(found)")
    }
}
