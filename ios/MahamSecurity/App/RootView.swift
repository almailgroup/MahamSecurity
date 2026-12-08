import MahamFeatures
import SwiftUI

/// The top of the app: one screen family per session state.
///
/// `SignedOutView` (Features/Auth) is the entry of everything shown without a session:
/// the intro, sign-in, the two-factor step and forgot password.
struct RootView: View {
    @Environment(SessionStore.self) private var session

    var body: some View {
        ZStack {
            switch session.state {
            case .launching:
                LaunchView()
            case .signedOut, .twoFactorPending:
                // One case for both, so the view stays the same one while the password
                // has been accepted and the authenticator code is awaited, and the code
                // screen is pushed onto the sign-in screen instead of replacing it.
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
        .messageBanner(givesHaptics: true)
    }
}

/// Shown for the moment it takes to read the stored session: the brand and its tagline,
/// as on the Flutter app's splash screen, without that screen's fixed three seconds.
struct LaunchView: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.xLarge) {
            VStack(spacing: MahamSpacing.xSmall) {
                BrandMark()
                Text(localizer(.securingTheWorldDigitally))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.center)
            }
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
