import Foundation
import MahamCore
@testable import MahamFeatures

/// A clock the test moves by hand.
final class TestTime: Sendable {
    private let current = Locked(Date(timeIntervalSince1970: 1_700_000_000))

    var now: Date { current.get() }

    func advance(by seconds: TimeInterval) {
        current.update { $0 = $0.addingTimeInterval(seconds) }
    }

    /// Pauses never end by themselves: the test moves the clock and asks the model to read
    /// it again.
    var frozen: Timekeeper {
        Timekeeper(now: { self.now }, sleep: { _ in try await Task.sleep(for: .seconds(86_400)) })
    }

    /// Every pause passes at once and moves the clock by its length.
    var running: Timekeeper {
        Timekeeper(now: { self.now }, sleep: { duration in
            let parts = duration.components
            self.advance(by: Double(parts.seconds) + Double(parts.attoseconds) / 1e18)
            await Task.yield()
        })
    }
}

enum AuthSample {
    static let challenge = OTPChallenge(token: "otp-token-1", purpose: .forgotPassword, loginType: .email)
    static let resentChallenge = OTPChallenge(token: "otp-token-2", purpose: .forgotPassword, loginType: .email)
    static let strongPassword = "Dummy#Pass1"

    static func refusal(_ status: Int, _ message: String? = nil) -> APIError {
        .http(HTTPFailure(status: status, message: message))
    }
}

/// The signed-out flow with everything it talks to, on a device whose session has been
/// read and found empty.
@MainActor
struct AuthHarness {
    let base: SessionHarness
    let messages: MessageCenter
    let time = TestTime()
    let flow: AuthFlow

    init(
        signIn: Result<SignInResult, APIError> = .failure(.noConnection),
        profile: [Result<User, APIError>] = [.failure(.noConnection)],
        permissions: [Result<PermissionSet, APIError>] = [.failure(.noConnection)],
        countdownRuns: Bool = false
    ) async {
        base = SessionHarness(signIn: signIn, profile: profile, permissions: permissions)
        // A message stays until the test has read it.
        messages = MessageCenter(sleep: { _ in throw CancellationError() })
        flow = AuthFlow(
            session: base.session,
            auth: base.auth,
            messages: messages,
            timekeeper: countdownRuns ? time.running : time.frozen
        )
        await base.session.restore()
    }

    var session: SessionStore { base.session }
    var auth: StubAuthRepository { base.auth }

    var errorText: DisplayText? {
        messages.current?.kind == .error ? messages.current?.text : nil
    }

    var successText: DisplayText? {
        messages.current?.kind == .success ? messages.current?.text : nil
    }

    /// Opens forgot password, has the server send a code, and returns the code screen.
    func codeScreen(for input: String = "guard@example.com") async -> OneTimeCodeModel? {
        auth.resetRequestOutcome.set(.success(AuthSample.challenge))
        flow.openForgotPassword()
        flow.forgotPassword?.identifier.text = input
        await flow.requestPasswordReset()
        return flow.oneTimeCode
    }

    /// Goes on to the reset-password screen with a verified code.
    func resetScreen() async -> ResetPasswordModel? {
        guard let code = await codeScreen() else { return nil }
        auth.verificationOutcome.set(.success("verified-token"))
        code.code = "1234"
        await code.submit()
        flow.continueAfterVerification()
        return flow.resetPassword
    }
}
