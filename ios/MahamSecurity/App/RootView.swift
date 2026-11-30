import MahamFeatures
import SwiftUI

/// The top of the app: one screen family per session state.
///
/// This is where the sign-in step plugs in. `SignedOutView` (Features/Auth) is the entry
/// of everything shown without a session; replace its body with the intro, sign-in,
/// forgot-password and two-factor screens and nothing here needs to change.
struct RootView: View {
    @Environment(SessionStore.self) private var session

    var body: some View {
        ZStack {
            switch session.state {
            case .launching:
                LaunchView()
            case .signedOut:
                SignedOutView()
            case .twoFactorPending:
                // The password was accepted and the authenticator code is awaited. The
                // same entry view handles it, so the sign-in flow keeps its own state
                // across the two steps.
                SignedOutView()
            case .signedIn:
                MainTabView()
            }
        }
        .animation(.easeInOut(duration: 0.25), value: session.state)
        .overlay {
            if session.isSigningOut {
                BlockingLoaderView()
            }
        }
        .messageBanner()
    }
}

/// Shown for the moment it takes to read the stored session.
struct LaunchView: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.xLarge) {
            BrandMark()
            ProgressView()
                .controlSize(.large)
                .accessibilityLabel(localizer(.loading))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
    }
}

/// Shown instead of the app when the build has no usable server settings. A user can only
/// meet it in a broken build; it exists so that such a build says so instead of crashing.
struct ConfigurationErrorView: View {
    let developerNote: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.large) {
            StateSymbol(systemName: "exclamationmark.triangle.fill", tone: .danger)
            Text(localizer(.configurationErrorTitle))
                .font(MahamFont.title)
                .foregroundStyle(MahamColor.textPrimary)
            Text(localizer(.configurationErrorMessage))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
            #if DEBUG
            Text(developerNote)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .environment(\.layoutDirection, .leftToRight)
            #endif
        }
        .multilineTextAlignment(.center)
        .padding(MahamSpacing.xLarge)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
    }
}
