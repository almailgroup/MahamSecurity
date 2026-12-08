import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Forgot password")
struct ForgotPasswordTests {
    @Test("the screen opens empty each time and Continue needs an acceptable identifier")
    func opens() async throws {
        let harness = await AuthHarness()

        harness.flow.openForgotPassword()
        let model = try #require(harness.flow.forgotPassword)
        #expect(harness.flow.path == [.forgotPassword])
        #expect(!model.canSubmit)
        #expect(model.identifier.error == nil)
        model.identifier.text = "guard@example"
        #expect(!model.canSubmit)
        #expect(model.identifier.error == .key(.errorEmailAddressInvalidFormat))
        model.identifier.text = "guard@example.com"
        #expect(model.canSubmit)

        harness.flow.back()
        harness.flow.openForgotPassword()
        #expect(harness.flow.forgotPassword !== model)
        #expect(harness.flow.forgotPassword?.identifier.text.isEmpty == true)
    }

    @Test("nothing is sent for an identifier that is not acceptable")
    func invalidSendsNothing() async {
        let harness = await AuthHarness()
        harness.flow.openForgotPassword()
        harness.flow.forgotPassword?.identifier.text = "123"

        await harness.flow.requestPasswordReset()

        #expect(harness.auth.calls.get().resetRequests.isEmpty)
        #expect(harness.flow.path == [.forgotPassword])
    }

    @Test("Continue before anything is typed shows the field's message")
    func continueShowsWhatIsMissing() async throws {
        let harness = await AuthHarness()
        harness.flow.openForgotPassword()
        let model = try #require(harness.flow.forgotPassword)
        #expect(model.identifierError == nil)

        await harness.flow.requestPasswordReset()

        #expect(model.identifierError == .key(.errorEmailMobileRequired))
        #expect(model.check.firstInvalidField == .identifier)
        #expect(harness.auth.calls.get().resetRequests.isEmpty)
    }

    @Test("an email address asks for a code by email and opens the code screen")
    func byEmail() async throws {
        let harness = await AuthHarness()

        let code = try #require(await harness.codeScreen(for: " guard@example.com "))

        #expect(harness.auth.calls.get().resetRequests == [.email("guard@example.com")])
        #expect(harness.flow.path == [.forgotPassword, .oneTimeCode])
        #expect(!code.isSentToMobile)
        #expect(code.destination == "\u{2066}guard@example.com\u{2069}")
        #expect(harness.messages.current == nil)
    }

    @Test("a mobile number asks for a code by SMS, with the dialling code")
    func byMobile() async throws {
        let harness = await AuthHarness()

        let code = try #require(await harness.codeScreen(for: "55512345"))

        #expect(harness.auth.calls.get().resetRequests == [.mobile("+965 55512345")])
        #expect(code.isSentToMobile)
        #expect(code.destination == "\u{2066}+965 55512345\u{2069}")
    }

    @Test(
        "a refused request shows its reason and stays on the screen",
        arguments: [
            (AuthSample.refusal(404, "User not found."), DisplayText.verbatim("User not found.")),
            (AuthSample.refusal(429, "Too many requests. Try again later."),
             .verbatim("Too many requests. Try again later.")),
            (AuthSample.refusal(403, "Inactive."),
             .key(.yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate)),
            (APIError.noConnection, .key(.internetErrorDescription)),
        ]
    )
    func refused(error: APIError, text: DisplayText) async {
        let harness = await AuthHarness()
        harness.auth.resetRequestOutcome.set(.failure(error))
        harness.flow.openForgotPassword()
        harness.flow.forgotPassword?.identifier.text = "guard@example.com"

        await harness.flow.requestPasswordReset()

        #expect(harness.errorText == text)
        #expect(harness.flow.path == [.forgotPassword])
        #expect(harness.flow.oneTimeCode == nil)
        #expect(harness.flow.forgotPassword?.identifier.text == "guard@example.com")
    }

    @Test("forgot password cannot be opened while a sign-in is running")
    func blockedWhileBusy() async {
        let harness = await AuthHarness()
        let gate = Gate()
        harness.auth.requestGate.set(gate)
        harness.flow.signIn.identifier.text = "guard@example.com"
        harness.flow.signIn.password = "dummy-password"

        let running = Task { await harness.flow.signIn.submit() }
        #expect(await eventually { await gate.hasArrival })
        harness.flow.openForgotPassword()
        #expect(harness.flow.path.isEmpty)
        await gate.open()
        _ = await running.value
    }
}

@MainActor
@Suite("One-time code")
struct OneTimeCodeTests {
    @Test("the code takes four digits and Continue needs all four")
    func codeInput() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        #expect(!model.canSubmit)

        model.code = "12"
        #expect(!model.canSubmit)
        model.code = "1a2b3c4d5"
        #expect(model.code == "1234")
        #expect(model.canSubmit)

        model.code = "123"
        await model.submit()
        #expect(harness.auth.calls.get().verifications.isEmpty)
    }

    @Test("Continue on a short code says what is missing instead of doing nothing")
    func continueShowsWhatIsMissing() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        #expect(model.codeError == nil)

        await model.submit()
        #expect(model.codeError == .key(.pleaseEnterVerificationCode))
        #expect(model.check.firstInvalidField == .code)

        model.code = "12"
        #expect(model.codeError == .key(.pleaseEnterValidVerificationCode))
        model.code = "1234"
        #expect(model.codeError == nil)
        #expect(harness.auth.calls.get().verifications.isEmpty)
    }

    @Test("a new code can be asked for after sixty seconds, counted by the clock")
    func countdown() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        #expect(model.remainingSeconds == 60)
        #expect(model.remainingSecondsText == "60")
        #expect(!model.canResend)

        harness.time.advance(by: 1)
        #expect(model.refreshCountdown() == 59)
        harness.time.advance(by: 50.5)
        model.refreshCountdown()
        #expect(model.remainingSeconds == 9)
        #expect(model.remainingSecondsText == "09")
        #expect(!model.canResend)

        // Time spent in the background counts: the clock is read, not the ticks.
        harness.time.advance(by: 300)
        model.refreshCountdown()
        #expect(model.remainingSeconds == 0)
        #expect(model.remainingSecondsText == "00")
        #expect(model.canResend)
    }

    @Test("the countdown runs down by itself, second by second")
    func countdownRuns() async throws {
        let harness = await AuthHarness(countdownRuns: true)
        let model = try #require(await harness.codeScreen())

        #expect(await eventually { model.canResend })
        #expect(harness.time.now.timeIntervalSince1970 == 1_700_000_060)
    }

    @Test("resending is refused while the countdown runs")
    func resendTooEarly() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        harness.time.advance(by: 59)
        model.refreshCountdown()

        await model.resend()

        #expect(harness.auth.calls.get().resends.isEmpty)
    }

    @Test("a resent code replaces the old one, says so, and starts the minute again")
    func resend() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        harness.auth.resendOutcome.set(.success(AuthSample.resentChallenge))
        harness.auth.verificationOutcome.set(.success("verified-token"))
        harness.time.advance(by: 60)
        model.refreshCountdown()
        model.code = "12"

        await model.resend()

        #expect(harness.auth.calls.get().resends == [AuthSample.challenge])
        #expect(harness.successText == .key(.successfullyResentCode))
        #expect(model.remainingSeconds == 60)
        #expect(!model.canResend)
        #expect(model.code == "12")

        model.code = "4321"
        await model.submit()
        #expect(harness.auth.calls.get().verifications == [
            StubAuthRepository.Verification(code: "4321", challenge: AuthSample.resentChallenge),
        ])
    }

    @Test("a refused resend shows its reason, keeps the old code valid and still waits a minute")
    func resendRefused() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        harness.auth.resendOutcome.set(.failure(AuthSample.refusal(429, "Too many requests. Try again later.")))
        harness.auth.verificationOutcome.set(.success("verified-token"))
        harness.time.advance(by: 61)
        model.refreshCountdown()

        await model.resend()

        #expect(harness.errorText == .verbatim("Too many requests. Try again later."))
        #expect(model.remainingSeconds == 60)
        #expect(!model.isBusy)

        model.code = "1234"
        await model.submit()
        #expect(harness.auth.calls.get().verifications.first?.challenge == AuthSample.challenge)
    }

    @Test("a wrong or expired code shows the server's message and stays")
    func wrongCode() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        harness.auth.verificationOutcome.set(.failure(AuthSample.refusal(422, "OTP has expired.")))
        model.code = "0000"

        await model.submit()

        #expect(harness.auth.calls.get().verifications == [
            StubAuthRepository.Verification(code: "0000", challenge: AuthSample.challenge),
        ])
        #expect(harness.errorText == .verbatim("OTP has expired."))
        #expect(model.grant == nil)
        #expect(!model.showsVerified)
        #expect(model.code == "0000")
        #expect(harness.flow.path == [.forgotPassword, .oneTimeCode])
    }

    @Test("the right code is confirmed first, and Continue then opens the new password")
    func verified() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.codeScreen())
        harness.auth.verificationOutcome.set(.success("verified-token"))
        model.code = "1234"

        await model.submit()

        #expect(model.grant == PasswordResetGrant(token: "verified-token", loginType: .email))
        #expect(model.showsVerified)
        #expect(harness.flow.path == [.forgotPassword, .oneTimeCode])

        // An accepted code is not sent or asked for again.
        await model.submit()
        harness.time.advance(by: 120)
        model.refreshCountdown()
        await model.resend()
        #expect(harness.auth.calls.get().verifications.count == 1)
        #expect(harness.auth.calls.get().resends.isEmpty)

        harness.flow.continueAfterVerification()

        #expect(!model.showsVerified)
        #expect(harness.flow.path == [.forgotPassword, .resetPassword])
        #expect(harness.flow.resetPassword != nil)
    }

    @Test("the new password cannot be reached without a verified code")
    func noShortcut() async throws {
        let harness = await AuthHarness()
        _ = try #require(await harness.codeScreen())

        harness.flow.continueAfterVerification()

        #expect(harness.flow.path == [.forgotPassword, .oneTimeCode])
        #expect(harness.flow.resetPassword == nil)
    }

    @Test("going back returns to forgot password with what was typed, and a new request starts a new code screen")
    func goingBack() async throws {
        let harness = await AuthHarness()
        let first = try #require(await harness.codeScreen(for: "55512345"))
        first.code = "12"

        harness.flow.setPath([.forgotPassword])
        #expect(harness.flow.path == [.forgotPassword])
        #expect(harness.flow.forgotPassword?.identifier.text == "55512345")

        await harness.flow.requestPasswordReset()
        let second = try #require(harness.flow.oneTimeCode)
        #expect(second !== first)
        #expect(second.code.isEmpty)
        #expect(second.remainingSeconds == 60)
        #expect(harness.auth.calls.get().resetRequests.count == 2)
    }

    @Test("the navigation stack can only go back")
    func pathOnlyShrinks() async throws {
        let harness = await AuthHarness()
        _ = try #require(await harness.codeScreen())

        harness.flow.setPath([.forgotPassword, .oneTimeCode, .resetPassword])
        #expect(harness.flow.path == [.forgotPassword, .oneTimeCode])
        harness.flow.setPath([.twoFactor])
        #expect(harness.flow.path == [.forgotPassword, .oneTimeCode])
        harness.flow.setPath([])
        #expect(harness.flow.path.isEmpty)
    }
}

@MainActor
@Suite("Reset password")
struct ResetPasswordTests {
    @Test("the rules of a new password, shown from the first edit of each field")
    func validation() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.resetScreen())
        #expect(model.passwordError == nil)
        #expect(model.confirmationError == nil)
        #expect(!model.canSubmit)

        model.password = "weak"
        #expect(model.passwordError == .key(.errorPasswordInvalidPattern))
        #expect(model.confirmationError == nil)
        model.password = ""
        #expect(model.passwordError == .key(.errorPasswordRequired))

        model.password = AuthSample.strongPassword
        #expect(model.passwordError == nil)
        #expect(!model.canSubmit)

        model.confirmation = "Dummy#Pass"
        #expect(model.confirmationError == .key(.errorConfirmPasswordNotMatch))
        #expect(!model.canSubmit)
        model.confirmation = ""
        #expect(model.confirmationError == .key(.errorConfirmPasswordRequired))
        model.confirmation = AuthSample.strongPassword
        #expect(model.confirmationError == nil)
        #expect(model.canSubmit)

        // Changing the first field makes the second one wrong again.
        model.password = AuthSample.strongPassword + "2"
        #expect(model.confirmationError == .key(.errorConfirmPasswordNotMatch))
        #expect(!model.canSubmit)
    }

    @Test("Continue on an empty form shows both messages and points at the new password")
    func continueShowsWhatIsMissing() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.resetScreen())

        await model.submit()

        #expect(model.passwordError == .key(.errorPasswordRequired))
        #expect(model.confirmationError == .key(.errorConfirmPasswordRequired))
        #expect(model.check.firstInvalidField == .password)
        #expect(!model.isCompleted)
    }

    @Test("nothing is sent while the passwords are not acceptable")
    func invalidSendsNothing() async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.resetScreen())
        model.password = AuthSample.strongPassword
        model.confirmation = "other"

        await model.submit()

        #expect(harness.auth.calls.get().resets.isEmpty)
    }

    @Test("the new password is sent with the verified token, then confirmed, then back to sign-in")
    func resets() async throws {
        let harness = await AuthHarness()
        harness.flow.signIn.identifier.text = "guard@example.com"
        let model = try #require(await harness.resetScreen())
        harness.auth.resetFailure.set(nil)
        model.password = AuthSample.strongPassword
        model.confirmation = AuthSample.strongPassword

        await model.submit()

        #expect(harness.auth.calls.get().resets == [
            StubAuthRepository.Reset(
                token: "verified-token",
                loginType: .email,
                newPassword: AuthSample.strongPassword,
                confirmPassword: AuthSample.strongPassword
            ),
        ])
        #expect(model.isCompleted)
        #expect(model.showsCompleted)
        #expect(harness.flow.path == [.forgotPassword, .resetPassword])

        await model.submit()
        #expect(harness.auth.calls.get().resets.count == 1)

        harness.flow.finishPasswordReset()

        #expect(!model.showsCompleted)
        #expect(harness.flow.path.isEmpty)
        #expect(harness.session.state == .signedOut)
        #expect(harness.flow.signIn.identifier.text == "guard@example.com")
    }

    @Test(
        "a refused reset shows its reason and stays",
        arguments: [
            (AuthSample.refusal(409, "New password must differ from the old one."),
             DisplayText.verbatim("New password must differ from the old one.")),
            (AuthSample.refusal(404, "Token not found."), .verbatim("Token not found.")),
            (APIError.timeout, .key(.timeoutErrorMessage)),
        ]
    )
    func refused(error: APIError, text: DisplayText) async throws {
        let harness = await AuthHarness()
        let model = try #require(await harness.resetScreen())
        harness.auth.resetFailure.set(error)
        model.password = AuthSample.strongPassword
        model.confirmation = AuthSample.strongPassword

        await model.submit()

        #expect(harness.errorText == text)
        #expect(!model.isCompleted)
        #expect(!model.showsCompleted)
        #expect(harness.flow.path == [.forgotPassword, .resetPassword])

        harness.flow.finishPasswordReset()
        #expect(harness.flow.path == [.forgotPassword, .resetPassword])
    }

    @Test("going back from the new password leads to forgot password, not to the code")
    func goingBack() async throws {
        let harness = await AuthHarness()
        _ = try #require(await harness.resetScreen())

        harness.flow.back()

        #expect(harness.flow.path == [.forgotPassword])
    }

    @Test("a mobile number's reset is sent as a mobile reset")
    func mobileReset() async throws {
        let harness = await AuthHarness()
        let mobileChallenge = OTPChallenge(token: "otp-sms", purpose: .forgotPassword, loginType: .mobile)
        harness.auth.resetRequestOutcome.set(.success(mobileChallenge))
        harness.auth.verificationOutcome.set(.success("verified-sms"))
        harness.auth.resetFailure.set(nil)
        harness.flow.openForgotPassword()
        harness.flow.forgotPassword?.identifier.text = "55512345"
        await harness.flow.requestPasswordReset()
        let code = try #require(harness.flow.oneTimeCode)
        code.code = "1234"
        await code.submit()
        harness.flow.continueAfterVerification()
        let model = try #require(harness.flow.resetPassword)
        model.password = AuthSample.strongPassword
        model.confirmation = AuthSample.strongPassword

        await model.submit()

        #expect(harness.auth.calls.get().resets.first?.loginType == .mobile)
        #expect(harness.auth.calls.get().resets.first?.token == "verified-sms")
    }
}

@Suite("Signed-out screens: shared texts")
struct AuthTextTests {
    @Test("code fields keep digits only, whatever number pad typed them")
    func digits() {
        #expect(DigitInput.normalized("12 34", maxLength: 6) == "1234")
        #expect(DigitInput.normalized("1234567", maxLength: 6) == "123456")
        #expect(DigitInput.normalized("٠١٢٣٤٥٦٧٨٩", maxLength: 10) == "0123456789")
        #expect(DigitInput.normalized("۰۱۲۳۴۵۶۷۸۹", maxLength: 10) == "0123456789")
        #expect(DigitInput.normalized("abc-", maxLength: 4).isEmpty)
    }

    @Test("numbers keep their order inside right-to-left text")
    func isolates() {
        #expect(DirectionalText.leftToRight("+965 55512345") == "\u{2066}+965 55512345\u{2069}")
        #expect(DirectionalText.leftToRight("").isEmpty)
        #expect(Country.kuwait.dialCodeText == "\u{2066}+965\u{2069}")
    }

    @Test("every HTTP 403 of these screens reads as an inactive account")
    func forbidden() {
        let key = DisplayText.key(.yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate)
        #expect(AuthSample.refusal(403, "Package expired.").signInDisplayText == key)
        #expect(AuthSample.refusal(403).signInDisplayText == key)
        #expect(AuthSample.refusal(404, "Not found.").signInDisplayText == .verbatim("Not found."))
        #expect(APIError.noConnection.signInDisplayText == .key(.internetErrorDescription))
    }

    @Test("the end of a session and a cancelled request show nothing")
    @MainActor
    func silentFailures() {
        let messages = MessageCenter(sleep: { _ in throw CancellationError() })
        messages.showSignInError(APIError.cancelled)
        messages.showSignInError(APIError.sessionEnded)
        #expect(messages.current == nil)
        messages.showSignInError(CancellationError())
        #expect(messages.current?.text == .key(.unknownErrorDescription))
    }

    @Test("a refused form shows its field messages: one alone, several as a list")
    func fieldMessages() {
        let one = APIError.http(HTTPFailure(status: 422, fieldErrors: ["otp": " OTP must be 4 digits. "]))
        #expect(one.displayText == .verbatim("OTP must be 4 digits."))
        let two = APIError.http(HTTPFailure(status: 422, fieldErrors: ["password": "Too short.", "email": "Invalid."]))
        #expect(two.displayText == .verbatim("\u{2022} Invalid.\n\u{2022} Too short."))
        let blank = APIError.http(HTTPFailure(status: 422, fieldErrors: ["otp": "  "]))
        #expect(blank.displayText == .key(.unknownErrorDescription))
    }
}
