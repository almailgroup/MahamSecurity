import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubProfileRepository: ProfileRepository, @unchecked Sendable {
    struct Verification: Sendable, Equatable {
        let code: String
        let token: String
        let step: CredentialCodeStep
        let kind: CredentialKind
    }

    let updates = Locked<[ProfileFields]>([])
    let requests = Locked<[ProfileFields]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let countries = Locked<[NationalityOption]>([
        NationalityOption(id: "c-kw", name: "Kuwait", nationality: "Kuwaiti"),
        NationalityOption(id: "c-in", name: "India", nationality: "Indian"),
    ])
    let sentCodes = Locked<[CredentialKind]>([])
    let verifications = Locked<[Verification]>([])
    let submitted = Locked<[String]>([])

    func nationalities() async throws -> [NationalityOption] { countries.get() }

    func updateOwnProfile(_ fields: ProfileFields) async throws {
        updates.update { $0.append(fields) }
        try saveOutcome.get().get()
    }

    func requestProfileChange(_ fields: ProfileFields) async throws {
        requests.update { $0.append(fields) }
        try saveOutcome.get().get()
    }

    func sendCodeToCurrentCredential(_ kind: CredentialKind) async throws -> String {
        sentCodes.update { $0.append(kind) }
        return "old-1"
    }

    func verifyCredentialCode(_ code: String, token: String, step: CredentialCodeStep, kind: CredentialKind) async throws -> String {
        verifications.update { $0.append(Verification(code: code, token: token, step: step, kind: kind)) }
        return step == .current ? "change-1" : "verified-1"
    }

    func resendCredentialCode(token: String, kind: CredentialKind) async throws -> String {
        "resent-1"
    }

    func submitNewCredential(_ value: String, kind: CredentialKind, token: String) async throws -> String {
        submitted.update { $0.append(value) }
        return "new-1"
    }
}

final class StubFaceDetector: FaceDetector, @unchecked Sendable {
    let hasFace = Locked(true)

    func containsFace(in imageData: Data) async -> Bool { hasFace.get() }
}

@MainActor
struct EditProfileHarness {
    let menu: MenuHarness
    let profiles = StubProfileRepository()
    let uploads = StubUploadRepository()
    let faces = StubFaceDetector()
    let time = TestTime()

    init(_ user: User, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
    }

    func model() -> EditProfileModel {
        EditProfileModel(
            session: menu.session,
            messages: menu.messages,
            profiles: profiles,
            uploads: uploads,
            faces: faces,
            timekeeper: time.running
        )
    }

    static func employee() -> User {
        var user = HomeSample.user(.guard)
        user.name = "Ali Hassan"
        user.email = "ali@example.com"
        user.mobile = "+965 55512345"
        user.guardDetails = GuardDetails(
            gender: .male,
            dateOfBirth: HomeSample.date("1990-05-01T21:00:00Z"),
            height: "175",
            weight: "70",
            nationalityID: "c-kw",
            civilID: "123456789012",
            civilIDExpiryDate: HomeSample.date("2030-01-01T21:00:00Z"),
            qualification: "Diploma",
            experience: 4
        )
        return user
    }
}

@Suite("The user's own profile: the form")
@MainActor
struct EditProfileTests {
    @Test("employees edit the whole profile; everyone else their account; a staff role needs the update permission")
    func layouts() async {
        #expect(await EditProfileHarness(EditProfileHarness.employee()).model().layout == .employee)
        #expect(await EditProfileHarness(HomeSample.user(.siteSupervisor)).model().layout == .account)
        let staff = await EditProfileHarness(HomeSample.user(.companyRole)).model()
        #expect(!staff.canUpdate && !staff.canSave)
        #expect(await EditProfileHarness(HomeSample.user(.companyRole), permissions: [.companyProfileUpdate]).model().canUpdate)
    }

    @Test("the form opens on the profile, with the number split from its country and the days in the company's zone")
    func populate() async {
        let harness = await EditProfileHarness(EditProfileHarness.employee())
        let model = harness.model()
        await model.start()

        #expect(model.name == "Ali Hassan")
        #expect(model.mobileCountry.dialCode == "965")
        #expect(model.mobileNumber == "55512345")
        #expect(model.dayText(model.dateOfBirth) == "1990-05-02")
        #expect(model.experience == "4")
        #expect(model.nationality?.nationality == "Kuwaiti")
        #expect(model.nationalityChoices.map(\.nationality) == ["Indian", "Kuwaiti"])
        #expect(EditProfileModel.splitMobile("96555512345").number == "55512345")
        #expect(EditProfileModel.splitMobile("").country == .kuwait)
    }

    @Test("an employee's save sends only what changed, an expiry with its changed number, as a request")
    func employeeRequest() async throws {
        let harness = await EditProfileHarness(EditProfileHarness.employee())
        let model = harness.model()
        await model.start()

        await model.save()
        #expect(harness.profiles.requests.get().isEmpty)
        #expect(harness.menu.successText == .key(.profileUpdatedSuccessfully))

        model.name = "Ali H. Hassan".replacingOccurrences(of: ".", with: "")
        model.civilID = "210987654321"
        model.height = "180.5cm"
        if let indian = model.nationalities.first(where: { $0.id == "c-in" }) {
            model.selectNationality(indian)
        }
        #expect(model.height == "180.5")
        await model.save()

        let fields = try #require(harness.profiles.requests.get().first)
        var expected = ProfileFields()
        expected.name = "Ali H Hassan"
        expected.height = "180.5"
        expected.nationalityID = "c-in"
        expected.civilID = "210987654321"
        expected.civilIDExpiryDate = "2030-01-02"
        #expect(fields == expected)
        #expect(harness.menu.successText == .key(.profileUpdateRequestSentSuccessfully))
    }

    @Test("rules checked while typing block Save; the others show after a save")
    func validation() async {
        let harness = await EditProfileHarness(EditProfileHarness.employee())
        let model = harness.model()

        model.civilID = "12345"
        #expect(model.error(for: .civilID) == .key(.civilIdFormat))
        #expect(!model.canSave)
        model.civilID = "123456789012"
        model.passportNumber = "AB12345"
        #expect(model.error(for: .passportExpiryDate) == .key(.passportExpiryRequired))
        #expect(!model.canSave)
        model.passportNumber = ""
        #expect(model.canSave)

        model.weight = "999"
        #expect(model.error(for: .weight) == nil)
        await model.save()
        #expect(model.error(for: .weight) == .key(.weightFormat))
        #expect(harness.menu.errorText == .key(.weightFormat))
        #expect(harness.profiles.requests.get().isEmpty)
        model.weight = "80"
        #expect(model.error(for: .weight) == nil)
    }

    @Test("Save stays tappable with a typed mistake: it marks the field, brings it into view and sends nothing")
    func saveShowsWhatIsWrong() async {
        let harness = await EditProfileHarness(EditProfileHarness.employee())
        let model = harness.model()
        model.civilID = "12345"
        #expect(!model.canSave)
        #expect(model.isSaveAvailable)

        await model.save()

        #expect(model.check.firstInvalidField == .civilID)
        #expect(model.error(for: .civilID) == .key(.civilIdFormat))
        #expect(harness.profiles.requests.get().isEmpty)
    }

    @Test("the account form sends the name, and a verified email address with its token")
    func accountSave() async throws {
        let harness = await EditProfileHarness(HomeSample.user(.company))
        let model = harness.model()

        await model.startCredentialChange(.email)
        let change = try #require(model.credentialChange)
        change.code = "1234"
        await change.verify()
        change.email = " new@example.com "
        await change.submitNew()
        change.code = "5678"
        await change.verify()
        model.finishCredentialChange()
        #expect(model.credentialChange == nil)
        #expect(model.email == "new@example.com")
        model.name = "Sara Ahmed"

        await model.save()

        var expected = ProfileFields()
        expected.name = "Sara Ahmed"
        expected.email = "new@example.com"
        expected.emailToken = "verified-1"
        #expect(harness.profiles.updates.get() == [expected])
        #expect(harness.profiles.sentCodes.get() == [.email])
        #expect(harness.profiles.verifications.get().map(\.step) == [.current, .new])
        #expect(harness.profiles.verifications.get().map(\.token) == ["old-1", "new-1"])
        #expect(harness.menu.successText == .key(.profileUpdatedSuccessfully))
    }

    @Test("a picture without a face is refused; one with a face is stored and saved at once")
    func photo() async throws {
        let harness = await EditProfileHarness(HomeSample.user(.siteSupervisor))
        harness.uploads.outcome.set(.success(UploadedFile(key: "profile/1_me.jpg")))
        let model = harness.model()

        harness.faces.hasFace.set(false)
        await model.choosePhoto(Data([1, 2, 3]))
        #expect(harness.menu.errorText == .key(.faceNotDetectedPleaseUploadAProfileWithYourFace))
        #expect(harness.uploads.requests.get().isEmpty)

        harness.faces.hasFace.set(true)
        await model.choosePhoto(Data([1, 2, 3]))
        #expect(harness.uploads.requests.get().map(\.folder) == ["profile"])
        #expect(harness.profiles.updates.get().first?.profileImage == "profile/1_me.jpg")
        #expect(harness.menu.successText == .key(.profileImageUpdatedSuccessfully))
        #expect(model.pickedPhoto != nil)
    }

    @Test("a picture checks the face first, then the form; a form error is shown and nothing is stored")
    func photoChecksFormFirst() async {
        let harness = await EditProfileHarness(EditProfileHarness.employee())
        harness.uploads.outcome.set(.success(UploadedFile(key: "profile/2.jpg")))
        let model = harness.model()
        model.weight = "999"

        harness.faces.hasFace.set(false)
        await model.choosePhoto(Data([9]))
        #expect(harness.menu.errorText == .key(.faceNotDetectedPleaseUploadAProfileWithYourFace))

        harness.faces.hasFace.set(true)
        await model.choosePhoto(Data([9]))
        #expect(harness.menu.errorText == .key(.weightFormat))
        #expect(model.error(for: .weight) == .key(.weightFormat))
        #expect(harness.uploads.requests.get().isEmpty)
        #expect(harness.profiles.requests.get().isEmpty)
        #expect(model.pickedPhoto == nil)
        #expect(!model.isProcessingPhoto)

        model.weight = "80"
        await model.choosePhoto(Data([9]))
        #expect(harness.uploads.requests.get().map(\.folder) == ["profile"])
    }

    @Test("an employee's picture goes with the request and the stored one is shown again")
    func employeePhoto() async {
        let harness = await EditProfileHarness(EditProfileHarness.employee())
        harness.uploads.outcome.set(.success(UploadedFile(key: "profile/2.jpg")))
        let model = harness.model()

        await model.choosePhoto(Data([9]))

        var expected = ProfileFields()
        expected.profileImage = "profile/2.jpg"
        #expect(harness.profiles.requests.get() == [expected])
        #expect(model.pickedPhoto == nil)
    }
}

@Suite("The user's own profile: changing a credential")
@MainActor
struct CredentialChangeTests {
    @Test("a number change goes through both codes and hands back the new number")
    func mobile() async {
        let harness = await EditProfileHarness(HomeSample.user(.siteSupervisor))
        let model = CredentialChangeModel(
            kind: .mobile,
            token: "old-1",
            profiles: harness.profiles,
            messages: harness.menu.messages,
            timekeeper: harness.time.frozen
        )

        #expect(!model.canVerify)
        model.code = "12a34"
        #expect(model.code == "1234")
        await model.verify()
        #expect(model.step == .enterNew)
        #expect(model.code.isEmpty)

        model.number = "5551"
        #expect(!model.canSubmitNew)
        model.number = "55512345"
        await model.submitNew()
        #expect(harness.profiles.submitted.get() == ["+965 55512345"])
        #expect(model.step == .verifyNew)
        #expect(!model.canResend)

        model.code = "9999"
        await model.verify()
        #expect(model.result == CredentialChange(kind: .mobile, token: "verified-1", value: "+965 55512345"))
        model.stop()
    }

    @Test("Verify and Continue stay tappable: an incomplete step says what is missing, and the next step starts clean")
    func incompleteSteps() async {
        let harness = await EditProfileHarness(HomeSample.user(.siteSupervisor))
        let model = CredentialChangeModel(
            kind: .mobile,
            token: "old-1",
            profiles: harness.profiles,
            messages: harness.menu.messages,
            timekeeper: harness.time.frozen
        )
        #expect(model.isVerifyAvailable && model.codeError == nil)

        await model.verify()
        #expect(model.codeError == .key(.pleaseEnterVerificationCode))
        #expect(model.check.firstInvalidField == .code)
        #expect(model.step == .verifyCurrent)

        model.code = "1234"
        await model.verify()
        #expect(model.step == .enterNew)
        #expect(model.newValueError == nil)
        #expect(model.isSubmitNewAvailable)

        model.number = "5551"
        await model.submitNew()
        #expect(model.newValueError == .key(.errorMobileInvalidFormat))
        #expect(model.check.firstInvalidField == .newValue)
        #expect(harness.profiles.submitted.get().isEmpty)
        model.stop()
    }

    @Test("an email address needs an at sign")
    func email() async {
        let harness = await EditProfileHarness(HomeSample.user(.company))
        let model = CredentialChangeModel(
            kind: .email,
            token: "old-1",
            profiles: harness.profiles,
            messages: harness.menu.messages,
            timekeeper: harness.time.frozen
        )
        model.code = "1234"
        await model.verify()

        model.email = "sara.example.com"
        #expect(!model.canSubmitNew)
        model.email = "sara@example.com"
        #expect(model.canSubmitNew)
        model.stop()
    }
}

@Suite("The user's own profile: rules")
struct ProfileRulesTests {
    @Test("a name is 2 to 50 letters of any alphabet, with spaces")
    func names() {
        #expect(ProfileRules.nameError("") == nil)
        #expect(ProfileRules.nameError("A") == .key(.nameMin))
        #expect(ProfileRules.nameError(String(repeating: "a", count: 51)) == .key(.nameMax))
        #expect(ProfileRules.nameError("Ali2") == .key(.nameLettersOnly))
        #expect(ProfileRules.nameError("علي حسن") == nil)
        #expect(ProfileRules.nameError("Gülşah") == nil)
    }

    @Test("an email address follows the Flutter pattern")
    func emails() {
        #expect(ProfileRules.emailError("ali@example.com") == nil)
        #expect(ProfileRules.emailError("ali.o'neil+x@mail.example.co") == nil)
        #expect(ProfileRules.emailError(".ali@example.com") == .key(.emailInvalid))
        #expect(ProfileRules.emailError("ali..b@example.com") == .key(.emailInvalid))
        #expect(ProfileRules.emailError("ali@example") == .key(.emailInvalid))
        #expect(ProfileRules.emailError("ali@-x.com") == .key(.emailInvalid))
    }

    @Test("measures, experience and documents")
    func others() {
        #expect(ProfileRules.measureIsValid("175.25", maximum: 300))
        #expect(!ProfileRules.measureIsValid("175.255", maximum: 300))
        #expect(!ProfileRules.measureIsValid("301", maximum: 300))
        #expect(ProfileRules.experienceError("61") == .key(.experienceRange))
        #expect(ProfileRules.passportError("AB12") == .key(.passportNumberMin))
        #expect(ProfileRules.drivingLicenceError("AB-123") == nil)
        #expect(ProfileRules.drivingLicenceError("AB_123") == .key(.drivingLicenceFormat))
    }
}
