// swift-tools-version:6.2
import PackageDescription

let swiftSettings: [SwiftSetting] = [
    .swiftLanguageMode(.v6),
    .treatAllWarnings(as: .error),
]

// The Mac App Store build (#55): `LEVE_STORE=1` leaves Sparkle out and defines APP_STORE, under which the
// code that uses it is not compiled. scripts/package-store.sh sets it, in a copy of the sources.
let isStoreBuild = Context.environment["LEVE_STORE"] == "1"

var dependencies: [Package.Dependency] = []
// Pure logic and its tests, for macOS and Linux (#46). The Kit imports only Foundation, which
// scripts/validate.sh checks. It keeps the nonisolated default, so its callers decide isolation.
var targets: [Target] = [
    .target(
        name: "LeveKit",
        path: "Sources/LeveKit",
        swiftSettings: swiftSettings
    ),
    .testTarget(
        name: "LeveKitTests",
        dependencies: ["LeveKit"],
        path: "Tests/LeveKitTests",
        swiftSettings: swiftSettings
    ),
]

// The app, its tests and Sparkle need macOS, so Linux sees a package without them. There SwiftPM would
// delete the pins it does not use from Package.resolved; `make kit-test` keeps the file.
#if os(macOS)
    let appSettings: [SwiftSetting] = swiftSettings + (isStoreBuild ? [.define("APP_STORE")] : [])
    var appDependencies: [Target.Dependency] = ["LeveKit"]
    var appLinkerSettings: [LinkerSetting] = []
    if !isStoreBuild {
        dependencies.append(
            // The one runtime dependency: automatic updates, the same version as WindowHop (#7).
            .package(url: "https://github.com/sparkle-project/Sparkle", from: "2.10.0"))
        appDependencies.append(.product(name: "Sparkle", package: "Sparkle"))
        // scripts/package-app.sh embeds Sparkle.framework in Contents/Frameworks.
        appLinkerSettings.append(
            .unsafeFlags(["-Xlinker", "-rpath", "-Xlinker", "@executable_path/../Frameworks"]))
    }
    targets += [
        .executableTarget(
            name: "Leve",
            dependencies: appDependencies,
            path: "Sources/Leve",
            swiftSettings: appSettings + [.defaultIsolation(MainActor.self)],
            linkerSettings: appLinkerSettings
        ),
        // The settings owners in the app target, through `@testable import Leve`.
        .testTarget(
            name: "LeveTests",
            dependencies: ["Leve", "LeveKit"],
            path: "Tests/LeveTests",
            swiftSettings: appSettings
        ),
    ]
#endif

let package = Package(
    name: "Leve",
    platforms: [
        .macOS(.v26)
    ],
    dependencies: dependencies,
    targets: targets
)
