import MahamFeatures
import SwiftUI

@main
@MainActor
struct MahamSecurityApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    private let launch: AppLaunch

    init() {
        launch = AppLaunch.start()
    }

    var body: some Scene {
        WindowGroup {
            switch launch {
            case .ready(let app):
                SettingsScope(app.settings) {
                    RootView()
                }
                .environment(app)
                .environment(app.session)
                .environment(app.navigation)
                .environment(app.messages)
                .task {
                    // Decides the first screen from what is stored, then refreshes the
                    // profile. Safe to call again: only the first call does anything.
                    await app.session.restore()
                }
            case .misconfigured(let settings, let reason):
                SettingsScope(settings) {
                    ConfigurationErrorView(developerNote: reason)
                }
            }
        }
    }
}
