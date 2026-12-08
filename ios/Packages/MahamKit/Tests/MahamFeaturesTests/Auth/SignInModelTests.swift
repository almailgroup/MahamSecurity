import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Sign-in screen")
struct SignInModelTests {
    @Test("the field shows what the typed text is taken for")
    func identifierKind() {
        let field = IdentifierField()
        #expect(field.kind == .empty)
        field.text = "5551"
        #expect(field.kind == .mobile)
        field.text = "5551a"
        #expect(field.kind == .email)
        field.text = ""
        #expect(field.kind == .empty)
    }

    @Test("no error is shown until the field has been edited, then the first failing rule")
    func identifierErrors() {
        let field = IdentifierField()
        #expect(field.error == nil)
        #expect(!field.isValid)

        field.text = "guard"
        #expect(field.error == .key(.errorEmailAddressInvalidFormat))
        field.text = "123"
        #expect(field.error == .key(.errorMobileInvalidFormat))
        field.text = ""
        #expect(field.error == .key(.errorEmailMobileRequired))
        field.text = "55512345"
        #expect(field.error == nil)
        #expect(field.isValid)
        field.text = "guard@example.com"
        #expect(field.error == nil)
        #expect(field.isValid)
    }

    @Test("setting the same text again is not an edit")
    func unchangedTextIsNotAnEdit() {
        let field = IdentifierField()
        field.text = ""
        #expect(field.error == nil)
    }

    @Test("Kuwait is the starting country and a chosen country sets the number's rule")
    func country() throws {
        let field = IdentifierField()
        #expect(field.country.iso3Code == "KWT")
        field.text = "9876543210"
        #expect(field.error == .key(.errorMobileInvalidFormat))

        field.select(try #require(Country.country(isoCode: "IN")))
        #expect(field.error == nil)
        #expect(field.identifier == .mobile("+91 9876543210"))
        #expect(field.dialCodeText == "\u{2066}+91\u{2069}")
    }

    @Test("choosing a country counts as an edit")
    func countryChoiceIsAnEdit() {
        let field = IdentifierField()
        field.select(.kuwait)
        #expect(field.error == .key(.errorEmailMobileRequired))
    }

    @Test("Continue needs an acceptable identifier and any password")
    func canSubmit() async {
        let harness = await AuthHarness()
        let model = harness.flow.signIn
        #expect(!model.canSubmit)
        #expect(model.passwordError == nil)

        model.identifier.text = "guard@example.com"
        #expect(!model.canSubmit)
        model.password = "x"
        #expect(model.canSubmit)
        model.password = ""
        #expect(!model.canSubmit)
        #expect(model.passwordError == .key(.errorPasswordRequired))
        model.password = "weak"
        model.identifier.text = "guard@example"
        #expect(!model.canSubmit)
    }

    @Test("nothing is sent while the form is not acceptable")
    func invalidFormSendsNothing() async {
        let harness = await AuthHarness()
        harness.flow.signIn.identifier.text = "guard@example.com"

        let outcome = await harness.flow.signIn.submit()

        #expect(outcome == nil)
        #expect(harness.auth.calls.get().signIns == 0)
        #expect(harness.messages.current == nil)
    }

    @Test("Continue on an empty form shows both messages and points at the first field")
    func continueShowsWhatIsMissing() async {
        let harness = await AuthHarness()
        let model = harness.flow.signIn
        #expect(model.identifierError == nil)
        #expect(model.check.firstInvalidField == nil)

        #expect(await model.submit() == nil)

        #expect(model.identifierError == .key(.errorEmailMobileRequired))
        #expect(model.passwordError == .key(.errorPasswordRequired))
        #expect(model.check.firstInvalidField == .identifier)
        #expect(harness.auth.calls.get().signIns == 0)

        model.identifier.text = "guard@example.com"
        #expect(model.identifierError == nil)
        #expect(await model.submit() == nil)
        #expect(model.check.firstInvalidField == .password)
        #expect(model.check.incompleteTap?.number == 2)
    }

    @Test("an email address is sent trimmed, with the password as typed")
    func sendsEmail() async {
        let user = Sample.user(.guard)
        let harness = await AuthHarness(signIn: StubAuthRepository.accepted(user), profile: [.success(user)])
        harness.flow.signIn.identifier.text = "  guard@example.com "
        harness.flow.signIn.password = " dummy pass "

        let outcome = await harness.flow.signIn.submit()

        #expect(outcome == .signedIn)
        #expect(harness.auth.calls.get().credentials == [
            SignInCredentials(identifier: .email("guard@example.com"), password: " dummy pass "),
        ])
        #expect(harness.session.state == .signedIn)
        #expect(harness.messages.current == nil)
    }

    @Test("a mobile number is sent with the dialling code of the chosen country")
    func sendsMobile() async {
        let user = Sample.user(.siteSupervisor)
        let harness = await AuthHarness(signIn: StubAuthRepository.accepted(user), profile: [.success(user)])
        harness.flow.signIn.identifier.text = "55512345"
        harness.flow.signIn.password = "dummy-password"

        await harness.flow.signIn.submit()

        #expect(harness.auth.calls.get().credentials.first?.identifier == .mobile("+965 55512345"))
        #expect(harness.auth.calls.get().credentials.first?.identifier.loginType == .mobile)
    }

    @Test("the form is busy while the request runs and a second tap sends nothing")
    func busyWhileSubmitting() async {
        let harness = await AuthHarness(signIn: .failure(.noConnection))
        let gate = Gate()
        harness.auth.requestGate.set(gate)
        let model = harness.flow.signIn
        model.identifier.text = "guard@example.com"
        model.password = "dummy-password"

        let first = Task { await model.submit() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSubmitting)
        #expect(harness.flow.isBusy)
        #expect(await model.submit() == nil)
        await gate.open()
        _ = await first.value

        #expect(!model.isSubmitting)
        #expect(!harness.flow.isBusy)
        #expect(harness.auth.calls.get().signIns == 1)
    }

    @Test("an account type that may not use the app is told so and stays on sign-in")
    func accountNotAllowed() async {
        let harness = await AuthHarness(signIn: .success(.accountNotAllowed(.siteManagement)))
        harness.flow.signIn.identifier.text = "manager@example.com"
        harness.flow.signIn.password = "dummy-password"

        let outcome = await harness.flow.signIn.submit()

        #expect(outcome == .accountNotAllowed(.siteManagement))
        #expect(harness.errorText == .key(.thisUserHasNotLoggedInThroughTheApp))
        #expect(harness.session.state == .signedOut)
        #expect(harness.flow.path.isEmpty)
        #expect(harness.flow.signIn.identifier.text == "manager@example.com")
    }

    @Test(
        "a refused sign-in shows the Flutter app's text for the answer",
        arguments: [
            (AuthSample.refusal(404, "User not found."), DisplayText.verbatim("User not found.")),
            (AuthSample.refusal(404, "Password does not match."), .verbatim("Password does not match.")),
            (AuthSample.refusal(403, "Your account is inactive."),
             .key(.yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate)),
            (AuthSample.refusal(403, "Your package has expired."),
             .key(.yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate)),
            (AuthSample.refusal(429, "Too many requests. Try again later."),
             .verbatim("Too many requests. Try again later.")),
            (AuthSample.refusal(500), .key(.serverErrorDescription)),
            (APIError.noConnection, .key(.internetErrorDescription)),
            (APIError.timeout, .key(.timeoutErrorMessage)),
        ]
    )
    func refusals(error: APIError, text: DisplayText) async {
        let harness = await AuthHarness(signIn: .failure(error))
        harness.flow.signIn.identifier.text = "guard@example.com"
        harness.flow.signIn.password = "dummy-password"

        let outcome = await harness.flow.signIn.submit()

        #expect(outcome == nil)
        #expect(harness.errorText == text)
        #expect(harness.session.state == .signedOut)
        #expect(harness.flow.signIn.password == "dummy-password")
    }

    @Test("a sign-in that cannot load the profile fails as a whole")
    func profileFailure() async {
        let harness = await AuthHarness(
            signIn: StubAuthRepository.accepted(Sample.user(.guard)),
            profile: [.failure(.timeout)]
        )
        harness.flow.signIn.identifier.text = "guard@example.com"
        harness.flow.signIn.password = "dummy-password"

        await harness.flow.signIn.submit()

        #expect(harness.errorText == .key(.timeoutErrorMessage))
        #expect(harness.session.state == .signedOut)
        #expect(await harness.base.tokenStore.tokens() == nil)
    }

    @Test("a Company role enters the app with the permissions of its role")
    func companyRole() async {
        let user = Sample.user(.companyRole)
        let harness = await AuthHarness(
            signIn: StubAuthRepository.accepted(user),
            profile: [.success(user)],
            permissions: [.success(Sample.staffPermissions)]
        )
        harness.flow.signIn.identifier.text = "staff@example.com"
        harness.flow.signIn.password = "dummy-password"

        await harness.flow.signIn.submit()

        #expect(harness.session.state == .signedIn)
        #expect(harness.session.permissions == Sample.staffPermissions)
    }

    @Test("a completed sign-in forgets what was typed")
    func signedInClearsTheForm() async {
        let user = Sample.user(.guard)
        let harness = await AuthHarness(signIn: StubAuthRepository.accepted(user), profile: [.success(user)])
        let filled = harness.flow.signIn
        filled.identifier.text = "guard@example.com"
        filled.password = "dummy-password"

        await filled.submit()

        #expect(harness.flow.signIn !== filled)
        #expect(harness.flow.signIn.password.isEmpty)
        #expect(harness.flow.signIn.identifier.text.isEmpty)
        #expect(harness.flow.path.isEmpty)
    }
}
