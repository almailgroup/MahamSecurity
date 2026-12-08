import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Two-factor step of sign-in")
struct TwoFactorModelTests {
    /// A flow whose sign-in was answered with "enter the authenticator code".
    private func pending(
        twoFactor: Result<SignInResult, APIError>,
        profile: [Result<User, APIError>] = [.failure(.noConnection)]
    ) async -> AuthHarness {
        let harness = await AuthHarness(signIn: .success(.twoFactorRequired), profile: profile)
        harness.auth.twoFactorOutcome.set(twoFactor)
        harness.flow.signIn.identifier.text = "55512345"
        harness.flow.signIn.password = "dummy-password"
        await harness.flow.signIn.submit()
        return harness
    }

    @Test("an account with two-factor on is asked for the code and nothing is stored")
    func opensTheStep() async {
        let harness = await pending(twoFactor: .failure(.noConnection))

        #expect(harness.session.state == .twoFactorPending)
        #expect(harness.flow.path == [.twoFactor])
        #expect(harness.flow.twoFactor != nil)
        #expect(harness.messages.current == nil)
        #expect(await harness.base.tokenStore.tokens() == nil)
    }

    @Test("the code takes digits only, six at most")
    func codeInput() async throws {
        let harness = await pending(twoFactor: .failure(.noConnection))
        let model = try #require(harness.flow.twoFactor)

        model.code = "12a 34-5678"
        #expect(model.code == "123456")
        model.code = "١٢٣"
        #expect(model.code == "123")
    }

    @Test("the message follows the code from the first edit and Verify needs six digits")
    func validation() async throws {
        let harness = await pending(twoFactor: .failure(.noConnection))
        let model = try #require(harness.flow.twoFactor)
        #expect(model.codeError == nil)
        #expect(!model.canSubmit)

        model.code = "12345"
        #expect(model.codeError == .key(.pleaseEnterValidVerificationCode))
        #expect(!model.canSubmit)
        model.code = ""
        #expect(model.codeError == .key(.pleaseEnterVerificationCode))
        model.code = "123456"
        #expect(model.codeError == nil)
        #expect(model.canSubmit)

        model.code = "12"
        #expect(await model.submit() == nil)
        #expect(harness.auth.calls.get().authenticatorCodes.isEmpty)
    }

    @Test("Verify before typing shows the code's message")
    func verifyShowsWhatIsMissing() async throws {
        let harness = await pending(twoFactor: .failure(.noConnection))
        let model = try #require(harness.flow.twoFactor)

        #expect(await model.submit() == nil)

        #expect(model.codeError == .key(.pleaseEnterVerificationCode))
        #expect(model.check.firstInvalidField == .code)
        #expect(harness.auth.calls.get().authenticatorCodes.isEmpty)
    }

    @Test("the right code signs in with the full profile")
    func verifies() async throws {
        let user = Sample.user(.guard)
        let harness = await pending(twoFactor: StubAuthRepository.accepted(user), profile: [.success(user)])
        let model = try #require(harness.flow.twoFactor)
        model.code = "654321"

        let outcome = await model.submit()

        #expect(outcome == .signedIn)
        #expect(harness.auth.calls.get().authenticatorCodes == ["654321"])
        #expect(harness.session.state == .signedIn)
        #expect(harness.flow.path.isEmpty)
        #expect(harness.flow.twoFactor == nil)
        #expect(harness.flow.signIn.password.isEmpty)
    }

    @Test("a wrong code shows the server's message and the step stays open")
    func wrongCode() async throws {
        let harness = await pending(twoFactor: .failure(AuthSample.refusal(400, "Invalid authenticator code.")))
        let model = try #require(harness.flow.twoFactor)
        model.code = "000000"

        let outcome = await model.submit()

        #expect(outcome == nil)
        #expect(harness.errorText == .verbatim("Invalid authenticator code."))
        #expect(harness.session.state == .twoFactorPending)
        #expect(harness.flow.path == [.twoFactor])
        #expect(model.code == "000000")
        #expect(!model.isSubmitting)
    }

    @Test("an account that turned inactive meanwhile reads as inactive")
    func inactiveAccount() async throws {
        let harness = await pending(twoFactor: .failure(AuthSample.refusal(403, "Inactive.")))
        let model = try #require(harness.flow.twoFactor)
        model.code = "123456"

        await model.submit()

        #expect(harness.errorText == .key(.yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate))
        #expect(harness.flow.path == [.twoFactor])
    }

    @Test("an account type that may not use the app is told so and returns to sign-in")
    func accountNotAllowed() async throws {
        let harness = await pending(twoFactor: .success(.accountNotAllowed(.admin)))
        let model = try #require(harness.flow.twoFactor)
        model.code = "123456"

        let outcome = await model.submit()

        #expect(outcome == .accountNotAllowed(.admin))
        #expect(harness.errorText == .key(.thisUserHasNotLoggedInThroughTheApp))
        #expect(harness.session.state == .signedOut)
        #expect(harness.flow.path.isEmpty)
    }

    @Test("going back cancels the attempt and keeps the sign-in form")
    func goingBackCancels() async {
        let harness = await pending(twoFactor: .failure(.noConnection))

        harness.flow.setPath([])

        #expect(harness.session.state == .signedOut)
        #expect(harness.flow.path.isEmpty)
        #expect(harness.flow.signIn.identifier.text == "55512345")
        #expect(harness.flow.signIn.password == "dummy-password")
    }

    @Test("a new attempt starts with an empty code")
    func freshCodeEachTime() async throws {
        let harness = await pending(twoFactor: .failure(.noConnection))
        let first = try #require(harness.flow.twoFactor)
        first.code = "111111"
        harness.flow.back()

        await harness.flow.signIn.submit()

        let second = try #require(harness.flow.twoFactor)
        #expect(second !== first)
        #expect(second.code.isEmpty)
        #expect(harness.flow.path == [.twoFactor])
    }

    @Test("the step cannot be left while the code is being checked")
    func busyBlocksGoingBack() async throws {
        let harness = await pending(twoFactor: .failure(.noConnection))
        let gate = Gate()
        harness.auth.requestGate.set(gate)
        let model = try #require(harness.flow.twoFactor)
        model.code = "123456"

        let running = Task { await model.submit() }
        #expect(await eventually { await gate.hasArrival })
        harness.flow.setPath([])
        #expect(harness.flow.path == [.twoFactor])
        #expect(harness.session.state == .twoFactorPending)
        await gate.open()
        _ = await running.value
    }
}
