import Foundation
import Observation
import MahamCore

/// A screen pushed on top of the sign-in screen.
public enum AuthStep: Sendable, Hashable {
    /// The authenticator code of a sign-in whose password was accepted.
    case twoFactor
    case forgotPassword
    /// The one-time code sent by the forgot-password request.
    case oneTimeCode
    case resetPassword
}

/// Everything shown without a session: which screen is visible, and the state of each.
///
/// The app creates one instance at launch and keeps it, so that what the user typed and
/// where they are survive a rebuild of the views, which a change to a language of the
/// other reading direction causes.
///
/// The flow follows `SessionStore`: the two-factor step opens and closes with the
/// session's `twoFactorPending` state, and a completed sign-in clears everything typed.
/// The screen of each step keeps its model until the step is entered again, so a screen
/// that is sliding away still has something to draw.
@MainActor
@Observable
public final class AuthFlow {
    public let intro: IntroModel
    public private(set) var signIn: SignInModel
    public private(set) var twoFactor: TwoFactorModel?
    public private(set) var forgotPassword: ForgotPasswordModel?
    public private(set) var oneTimeCode: OneTimeCodeModel?
    public private(set) var resetPassword: ResetPasswordModel?

    /// The steps on top of the sign-in screen, first pushed first.
    public private(set) var path: [AuthStep] = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let auth: any AuthRepository
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        session: SessionStore,
        auth: any AuthRepository,
        messages: MessageCenter,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.auth = auth
        self.messages = messages
        self.timekeeper = timekeeper
        self.intro = IntroModel(session: session)
        self.signIn = SignInModel(session: session, messages: messages)

        session.onStateChange { [weak self] state in
            self?.follow(state)
        }
    }

    /// The intro comes before the sign-in screen until it has been ended once.
    public var showsIntro: Bool { session.showsIntro }

    /// True while a request of one of the screens is running. The screens block input
    /// then, as the Flutter app does with its loading dialog.
    public var isBusy: Bool {
        signIn.isSubmitting
            || (twoFactor?.isSubmitting ?? false)
            || (forgotPassword?.isSubmitting ?? false)
            || (oneTimeCode?.isBusy ?? false)
            || (resetPassword?.isSubmitting ?? false)
    }

    // MARK: Navigation

    /// For the navigation stack's binding, which reports the back button and the back
    /// swipe. Only going back is accepted; steps are opened by the methods below.
    public func setPath(_ newPath: [AuthStep]) {
        guard newPath.count < path.count, Array(path.prefix(newPath.count)) == newPath, !isBusy else { return }
        let left = path[newPath.count...]
        path = newPath
        if left.contains(.oneTimeCode) {
            oneTimeCode?.stop()
        }
        if left.contains(.twoFactor) {
            session.cancelTwoFactor()
        }
    }

    /// Goes back one step.
    public func back() {
        setPath(Array(path.dropLast()))
    }

    /// "Forgot password?" on the sign-in screen. The screen starts empty each time.
    public func openForgotPassword() {
        guard path.isEmpty, !isBusy else { return }
        forgotPassword = ForgotPasswordModel(auth: auth, messages: messages)
        path = [.forgotPassword]
    }

    /// "Continue" on the forgot-password screen: asks for the code and opens the code
    /// screen when the server has sent it.
    public func requestPasswordReset() async {
        guard let model = forgotPassword, path == [.forgotPassword] else { return }
        guard let delivery = await model.submit() else { return }
        // The answer of a screen that was left meanwhile is dropped.
        guard forgotPassword === model, path == [.forgotPassword] else { return }
        oneTimeCode?.stop()
        oneTimeCode = OneTimeCodeModel(delivery: delivery, auth: auth, messages: messages, timekeeper: timekeeper)
        path = [.forgotPassword, .oneTimeCode]
    }

    /// "Continue" on the confirmation that the code was right. The code screen is replaced
    /// by the reset-password screen, so going back from there leads to forgot password.
    public func continueAfterVerification() {
        guard let model = oneTimeCode, let grant = model.grant,
              path == [.forgotPassword, .oneTimeCode] else { return }
        model.acknowledgeVerified()
        resetPassword = ResetPasswordModel(grant: grant, auth: auth, messages: messages)
        path = [.forgotPassword, .resetPassword]
    }

    /// Closes the confirmation that the password was reset and returns to sign-in.
    public func finishPasswordReset() {
        guard let model = resetPassword, model.isCompleted else { return }
        model.acknowledgeCompleted()
        path = []
    }

    // MARK: Session

    private func follow(_ state: SessionState) {
        switch state {
        case .twoFactorPending:
            twoFactor = TwoFactorModel(session: session, messages: messages)
            path = [.twoFactor]
        case .signedOut:
            // The step was cancelled, or the account turned out not to be allowed.
            path.removeAll { $0 == .twoFactor }
        case .signedIn:
            reset()
        case .launching:
            break
        }
    }

    /// Forgets everything typed, including the password, once it has served its purpose.
    private func reset() {
        oneTimeCode?.stop()
        path = []
        signIn = SignInModel(session: session, messages: messages)
        twoFactor = nil
        forgotPassword = nil
        oneTimeCode = nil
        resetPassword = nil
    }
}
