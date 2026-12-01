import MahamFeatures
import SwiftUI

/// Everything a user sees without a session. `RootView` shows it while
/// `SessionStore.state` is `.signedOut` or `.twoFactorPending`.
///
/// Which screen is visible and what was typed into it is held by `AuthFlow`, one instance
/// in `AppEnvironment`; the views here only draw it. The intro comes first on a device
/// that has not ended it yet. After that the sign-in screen is the root of a navigation
/// stack, and the two-factor step and the forgot-password screens are pushed onto it.
/// When the session becomes `.signedIn`, `RootView` switches to the main shell by itself.
struct SignedOutView: View {
    @Environment(AppEnvironment.self) private var app

    var body: some View {
        let flow: AuthFlow = app.authFlow
        ZStack {
            if flow.showsIntro {
                IntroView(model: flow.intro)
                    .transition(.opacity)
            } else {
                AuthStack(flow: flow)
                    .transition(.opacity)
            }
        }
        .animation(.easeInOut(duration: 0.25), value: flow.showsIntro)
        .overlay {
            // A running request blocks the whole flow, the back button included, as the
            // Flutter app's loading dialog does.
            if flow.isBusy {
                BlockingLoaderView()
            }
        }
    }
}

/// The sign-in screen with whatever is pushed onto it.
private struct AuthStack: View {
    let flow: AuthFlow

    var body: some View {
        NavigationStack(path: path) {
            SignInScreen(flow: flow)
                .navigationDestination(for: AuthStep.self) { (step: AuthStep) in
                    AuthStepScreen(step: step, flow: flow)
                }
        }
    }

    private var path: Binding<[AuthStep]> {
        Binding(
            get: { flow.path },
            set: { (steps: [AuthStep]) in flow.setPath(steps) }
        )
    }
}

/// The screen of one pushed step. A step's model stays in the flow until the step is
/// entered again, so a screen that is sliding away still has its content.
private struct AuthStepScreen: View {
    let step: AuthStep
    let flow: AuthFlow

    var body: some View {
        content
            .navigationBarBackButtonHidden(flow.isBusy)
    }

    @ViewBuilder
    private var content: some View {
        switch step {
        case .twoFactor:
            if let model = flow.twoFactor {
                TwoFactorScreen(model: model)
            }
        case .forgotPassword:
            if let model = flow.forgotPassword {
                ForgotPasswordScreen(model: model) {
                    Task { await flow.requestPasswordReset() }
                }
            }
        case .oneTimeCode:
            if let model = flow.oneTimeCode {
                OneTimeCodeScreen(model: model) {
                    flow.continueAfterVerification()
                }
            }
        case .resetPassword:
            if let model = flow.resetPassword {
                ResetPasswordScreen(model: model) {
                    flow.finishPasswordReset()
                }
            }
        }
    }
}
