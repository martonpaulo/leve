#if !APP_STORE
    import Foundation

    /// Every text about updates, and nothing else: scripts/store_build.py reads this file to keep them out of
    /// the App Store build and its String Catalog (#55).
    extension Copy {
        static let checkForUpdates = String(localized: "Check for Updates…")
        static let updatesSection = String(localized: "Updates")
        static let automaticUpdates = String(localized: "Check for updates automatically")
        static let updatesUnavailable = String(localized: "Updates work in the installed app.")

        /// "Last checked 2 hours ago."
        static func lastChecked(_ date: Date) -> String {
            let relative = date.formatted(.relative(presentation: .named))
            return String(localized: "Last checked \(relative).")
        }

        static let notCheckedYet = String(localized: "Not checked yet.")
        static let updatesFooter = String(
            localized:
                "Checking for updates is the only thing Leve sends over the network. Nothing else leaves this Mac.")
    }
#endif
