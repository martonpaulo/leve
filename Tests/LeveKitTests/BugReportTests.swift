import Foundation
import LeveKit
import Testing

@Suite struct BugReportTests {
    private func query(_ url: URL?) throws -> [String: String] {
        let components = try #require(url.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false) })
        #expect(components.host == "github.com")
        #expect(components.path == "/martonpaulo/leve/issues/new")
        return Dictionary(uniqueKeysWithValues: (components.queryItems ?? []).map { ($0.name, $0.value ?? "") })
    }

    @Test func theLinkPrefillsTheSharedForm() throws {
        let items = try query(BugReport.url(version: "0.2.1 (201), 2026-11-29", system: "macOS 27.1"))
        #expect(
            items == [
                "template": "bug_report.yml", "title": "Leve: ",
                "version": "0.2.1 (201), 2026-11-29", "system": "macOS 27.1",
            ])
    }

    @Test func anEmptyFieldIsLeftOut() throws {
        let items = try query(BugReport.url(version: "", system: "macOS 27.1"))
        #expect(items["version"] == nil)
        #expect(items["system"] == "macOS 27.1")
    }

    @Test func theSpacesAreEncoded() throws {
        let url = try #require(BugReport.url(version: "0.2.1", system: "macOS 27.1"))
        #expect(url.absoluteString.contains("title=Leve:%20"))
        #expect(!url.absoluteString.contains(" "))
    }

    @Test(
        arguments: [
            ("0.2.1", "201", "2026-11-29", "0.2.1 (201), 2026-11-29"),
            ("0.2.1", "0.2.1", nil, "0.2.1"),
            ("0.2.1", "", nil, "0.2.1"),
            ("0.2.1", "201", "", "0.2.1 (201)"),
        ] as [(String, String, String?, String)])
    func theVersionField(version: String, build: String, date: String?, expected: String) {
        #expect(BugReport.versionField(version: version, build: build, releaseDate: date) == expected)
    }

    @Test func theSystemField() {
        let release = OperatingSystemVersion(majorVersion: 27, minorVersion: 1, patchVersion: 0)
        let patch = OperatingSystemVersion(majorVersion: 27, minorVersion: 1, patchVersion: 2)
        #expect(BugReport.systemField(release) == "macOS 27.1")
        #expect(BugReport.systemField(patch) == "macOS 27.1.2")
    }
}
