#if !APP_STORE
    import SwiftUI

    /// Sparkle's own toggle and check in the About pane, as WindowHop's; Sparkle's windows do the rest.
    struct UpdatesSection: View {
        @Bindable var updates: UpdateManager

        var body: some View {
            Section {
                Toggle(Copy.automaticUpdates, isOn: $updates.automaticallyChecks)
                    .disabled(!updates.isAvailable)
                LabeledContent {
                    Button(Copy.checkForUpdates) { updates.checkForUpdates() }
                        .disabled(!updates.canCheckForUpdates)
                } label: {
                    Text(status).foregroundStyle(.secondary)
                }
            } header: {
                Text(Copy.updatesSection)
            } footer: {
                Text(Copy.updatesFooter).settingsNote()
            }
        }

        private var status: String {
            guard updates.isAvailable else { return Copy.updatesUnavailable }
            guard let date = updates.lastCheckDate else { return Copy.notCheckedYet }
            return Copy.lastChecked(date)
        }
    }
#endif
