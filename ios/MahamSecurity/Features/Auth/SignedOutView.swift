import MahamFeatures
import SwiftUI

// THE SIGN-IN SEAM
//
// `RootView` shows this view whenever there is no session: `SessionStore.state` is
// `.signedOut` or `.twoFactorPending`. It is a stand-in. The sign-in step replaces the
// body below with the real flow and keeps the type's name, so nothing else changes:
//
//   - while `session.showsIntro` is true: the intro, ending in `session.completeIntro()`
//   - sign-in: `session.signIn(_:)`, whose outcome is `.signedIn`, `.twoFactorRequired`
//     or `.accountNotAllowed`
//   - the authenticator code while the state is `.twoFactorPending`:
//     `session.verifyTwoFactor(code:)` or `session.cancelTwoFactor()`
//   - forgot password, through `AppEnvironment.authRepository`
//
// When the session becomes `.signedIn`, `RootView` switches to the main shell by itself.
// `LanguageMenuButton` is meant to stay on the sign-in screen: it is the only way to
// change the language before signing in.

/// What a signed-out user sees until the sign-in screens are built: the brand, the note
/// that this part is not available yet, and the language and appearance choice.
struct SignedOutView: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(spacing: MahamSpacing.xxLarge) {
                BrandMark()
                    .padding(.top, MahamSpacing.xxxLarge)
                MahamCard(padding: MahamSpacing.small) {
                    StateMessageView(
                        systemImage: "hammer.fill",
                        tone: .info,
                        title: localizer(.featureUnavailableTitle),
                        message: localizer(.featureUnavailableMessage)
                    )
                }
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .background { MahamBackground() }
        .safeAreaInset(edge: .bottom) {
            LanguageMenuButton()
                .padding(.bottom, MahamSpacing.normal)
        }
    }
}
