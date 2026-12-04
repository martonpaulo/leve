import Foundation

/// The prefilled «Report a Bug…» link: GitHub's new-issue page with the shared bug form, its title
/// prefix and the fields the app knows (#40). It carries no personal data; the person reviews the
/// form before sending. The field ids are those of `.github/ISSUE_TEMPLATE/bug_report.yml`, the
/// shared form (martonpaulo/workbench#2406).
public enum BugReport {
    public static let newIssuePage = "https://github.com/martonpaulo/leve/issues/new"

    /// `version` and `system` fill the form's fields of those ids; an empty one is left out.
    public static func url(version: String, system: String) -> URL? {
        var components = URLComponents(string: newIssuePage)
        let fields = [("template", "bug_report.yml"), ("title", "Leve: "), ("version", version), ("system", system)]
        components?.queryItems = fields.filter { !$0.1.isEmpty }.map { URLQueryItem(name: $0.0, value: $0.1) }
        return components?.url
    }

    /// "0.2.1 (201), 2026-11-29": the build only when it differs from the version, the release
    /// date (`AppReleaseDate`, ISO 8601) only for a packaged build.
    public static func versionField(version: String, build: String, releaseDate: String?) -> String {
        let label = build.isEmpty || build == version ? version : "\(version) (\(build))"
        guard let releaseDate, !releaseDate.isEmpty else { return label }
        return "\(label), \(releaseDate)"
    }

    /// "macOS 27.1" or "macOS 27.1.2": the patch only when it is not zero.
    public static func systemField(_ os: OperatingSystemVersion) -> String {
        let patch = os.patchVersion == 0 ? "" : ".\(os.patchVersion)"
        return "macOS \(os.majorVersion).\(os.minorVersion)\(patch)"
    }
}
