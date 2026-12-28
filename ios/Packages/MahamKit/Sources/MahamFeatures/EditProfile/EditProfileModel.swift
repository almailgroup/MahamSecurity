import Foundation
import Observation
import MahamCore

/// "User Profile": the signed-in user's own profile (Flutter `EditProfileView`).
///
/// The owner, the company's staff and site supervisors change their name directly, and
/// their email address and mobile number through a verified change. An employee edits the
/// whole profile, and saving sends only what changed as a request that waits for approval.
/// A new picture must show a face; it is saved at once, the same way.
@MainActor
@Observable
public final class EditProfileModel {
    public enum Layout: Sendable, Hashable {
        /// Name, email address and mobile number.
        case account
        /// The employee's personal, professional and identification details.
        case employee
    }

    /// The genders of the form, in the Flutter app's order.
    public nonisolated static let genders: [Gender] = [.male, .female, .other]

    public let layout: Layout

    public private(set) var mobileCountry: Country = .kuwait
    public var gender: Gender = .male
    public var civilIDExpiry: Date?
    public var passportExpiry: Date?
    public var drivingLicenceExpiry: Date?
    public private(set) var nationalities: [NationalityOption] = []
    public private(set) var nationality: NationalityOption?
    public private(set) var isSaving = false
    /// Counts the saves that found a mistake, so that the first marked field comes into
    /// view and the tap is felt.
    public private(set) var check = FormCheck<ProfileField>()
    public private(set) var isProcessingPhoto = false
    /// The picture chosen just now, shown until the profile has the stored one.
    public private(set) var pickedPhoto: Data?
    /// The verified change of a credential that is under way.
    public private(set) var credentialChange: CredentialChangeModel?

    private var storedName = ""
    private var storedEmail = ""
    private var storedBirth: Date?
    private var storedHeight = ""
    private var storedWeight = ""
    private var storedQualification = ""
    private var storedMobileNumber = ""
    private var storedExperience = ""
    private var storedCivilID = ""
    private var storedPassport = ""
    private var storedLicence = ""
    private var saveErrors: [ProfileField: DisplayText] = [:]
    private var emailToken: String?
    private var mobileToken: String?

    @ObservationIgnored private var original = ProfileFields()
    @ObservationIgnored private var originalNationalityText: String?
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let profiles: any ProfileRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let faces: any FaceDetector
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        messages: MessageCenter,
        profiles: any ProfileRepository,
        uploads: any UploadRepository,
        faces: any FaceDetector,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.messages = messages
        self.profiles = profiles
        self.uploads = uploads
        self.faces = faces
        self.timekeeper = timekeeper
        switch session.accountType {
        case .guard:
            layout = .employee
        case .admin, .subAdmin, .company, .companyRole, .siteManagement, .siteSupervisor, .unknown:
            layout = .account
        }
        populate()
    }

    // MARK: Who may do what

    /// A Company role needs `company_profile_update` to change anything.
    public var canUpdate: Bool { session.access.allows(.companyProfileUpdate) }

    public var header: ProfileHeader { ProfileHeader(user: session.user, access: session.access) }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Loading

    /// Fills the form from the signed-in user, and for an employee loads the countries
    /// of the nationality field.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        guard layout == .employee else { return }
        // Without the countries the nationality cannot be chosen, as in the Flutter form.
        nationalities = (try? await profiles.nationalities()) ?? []
        if let id = original.nationalityID {
            nationality = nationalities.first { $0.id == id }
            originalNationalityText = nationality?.nationality
        }
    }

    private func populate() {
        let user = session.user
        let details = user?.guardDetails
        storedName = user?.name ?? ""
        storedEmail = user?.email ?? ""
        let mobile = Self.splitMobile(user?.mobile ?? "")
        mobileCountry = mobile.country
        storedMobileNumber = mobile.number
        gender = details.map { Self.genders.contains($0.gender) ? $0.gender : .male } ?? .male
        storedBirth = details?.dateOfBirth
        storedHeight = details?.height ?? ""
        storedWeight = details?.weight ?? ""
        storedQualification = details?.qualification ?? ""
        storedExperience = details?.experience.map(Self.wholeText) ?? ""
        storedCivilID = details?.civilID ?? ""
        civilIDExpiry = details?.civilIDExpiryDate
        storedPassport = details?.passportNumber ?? ""
        passportExpiry = details?.passportExpiryDate
        storedLicence = details?.drivingLicence ?? ""
        drivingLicenceExpiry = details?.drivingLicenceExpiryDate
        saveErrors = [:]
        var fields = ProfileFields()
        fields.name = user?.name
        fields.email = user?.email
        fields.mobile = user?.mobile
        fields.gender = details.map { $0.gender.rawValue }
        fields.dateOfBirth = details?.dateOfBirth.map(clock.dayText)
        fields.height = details?.height
        fields.weight = details?.weight
        fields.nationalityID = details?.nationalityID
        fields.experience = details?.experience.map { Int($0) }
        fields.qualification = details?.qualification
        fields.civilID = details?.civilID
        fields.civilIDExpiryDate = details?.civilIDExpiryDate.map(clock.dayText)
        fields.passportNumber = details?.passportNumber
        fields.passportExpiryDate = details?.passportExpiryDate.map(clock.dayText)
        fields.drivingLicence = details?.drivingLicence
        fields.drivingLicenceExpiryDate = details?.drivingLicenceExpiryDate.map(clock.dayText)
        original = fields
    }

    /// `+965 55512345`, `+96555512345` or `96555512345` split into its country and its
    /// number; a number without a known code is read as a Kuwaiti one.
    static func splitMobile(_ text: String) -> (country: Country, number: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return (.kuwait, "") }
        if let space = trimmed.firstIndex(of: " ") {
            let code = trimmed[..<space].replacingOccurrences(of: "+", with: "")
            let number = String(trimmed[trimmed.index(after: space)...]).filter(\.isASCIIDigit)
            return (Country.country(dialCode: code) ?? .kuwait, number)
        }
        let digits = trimmed.filter(\.isASCIIDigit)
        for length in stride(from: 4, through: 1, by: -1) where digits.count > length {
            if let country = Country.country(dialCode: String(digits.prefix(length))) {
                return (country, String(digits.dropFirst(length)))
            }
        }
        return (.kuwait, digits)
    }

    static func wholeText(_ value: Double) -> String {
        if let whole = Int(exactly: value) { return String(whole) }
        return String(value)
    }

    // MARK: Fields

    /// A change of a field takes away what the last save said about it.
    public var name: String {
        get { storedName }
        set {
            storedName = newValue
            saveErrors[.name] = nil
        }
    }

    public var email: String {
        get { storedEmail }
        set {
            storedEmail = newValue
            saveErrors[.email] = nil
        }
    }

    public var dateOfBirth: Date? {
        get { storedBirth }
        set {
            storedBirth = newValue
            saveErrors[.dateOfBirth] = nil
        }
    }

    public var height: String {
        get { storedHeight }
        set {
            storedHeight = Self.measureInput(newValue)
            saveErrors[.height] = nil
        }
    }

    public var weight: String {
        get { storedWeight }
        set {
            storedWeight = Self.measureInput(newValue)
            saveErrors[.weight] = nil
        }
    }

    public var qualification: String {
        get { storedQualification }
        set {
            storedQualification = newValue
            saveErrors[.qualification] = nil
        }
    }

    /// Digits only.
    public var mobileNumber: String {
        get { storedMobileNumber }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: 15)
            guard digits != storedMobileNumber else { return }
            storedMobileNumber = digits
            saveErrors[.mobile] = nil
        }
    }

    public func selectMobileCountry(_ country: Country) {
        mobileCountry = country
        saveErrors[.mobile] = nil
    }

    /// Digits only, at most two.
    public var experience: String {
        get { storedExperience }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: 2)
            guard digits != storedExperience else { return }
            storedExperience = digits
            saveErrors[.experience] = nil
        }
    }

    /// Digits only, at most twelve.
    public var civilID: String {
        get { storedCivilID }
        set { storedCivilID = DigitInput.normalized(newValue, maxLength: 12) }
    }

    /// Letters and digits only, at most twenty.
    public var passportNumber: String {
        get { storedPassport }
        set { storedPassport = String(newValue.filter { $0.isASCII && ($0.isLetter || $0.isNumber) }.prefix(20)) }
    }

    /// Letters, digits and hyphens only, at most thirty.
    public var drivingLicence: String {
        get { storedLicence }
        set { storedLicence = String(newValue.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }.prefix(30)) }
    }

    /// Height and weight take digits and a point, at most six characters.
    public static func measureInput(_ text: String) -> String {
        String(text.filter { $0.isASCIIDigit || $0 == "." }.prefix(6))
    }

    public func selectNationality(_ option: NationalityOption) {
        nationality = option
    }

    /// The nationalities to choose from: each name once, in alphabetical order.
    public var nationalityChoices: [NationalityOption] {
        var seen: Set<String> = []
        return nationalities.filter { option in
            guard let name = option.nationality?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty else {
                return false
            }
            return seen.insert(name.lowercased()).inserted
        }
        .sorted { ($0.nationality ?? "") < ($1.nationality ?? "") }
    }

    // MARK: Days

    /// A birthday from 1900 to today; an expiry from today to twenty years ahead.
    public var birthRange: ClosedRange<Date> {
        let calendar = clock.calendar
        let first = calendar.date(from: DateComponents(year: 1900, month: 1, day: 1)) ?? clock.now()
        return first...max(first, clock.now())
    }

    public var expiryRange: ClosedRange<Date> {
        let calendar = clock.calendar
        let today = calendar.startOfDay(for: clock.now())
        let last = calendar.date(byAdding: .year, value: 20, to: today) ?? today
        return today...last
    }

    public func dayText(_ date: Date?) -> String? {
        date.map(clock.dayText)
    }

    public var calendar: Calendar { clock.calendar }

    // MARK: Messages

    /// The message under a field: the live rules of the name, the email address and the
    /// documents, and what the last save found in the others.
    public func error(for field: ProfileField) -> DisplayText? {
        if let live = liveError(for: field) { return live }
        return saveErrors[field]
    }

    private func liveError(for field: ProfileField) -> DisplayText? {
        let today = clock.now()
        switch field {
        case .name:
            return ProfileRules.nameError(name)
        case .email:
            return ProfileRules.emailError(email)
        case .mobile:
            // The account form's number is changed in its own flow.
            return layout == .employee && isEnteredMobileInvalid ? .key(.errorMobileInvalidFormat) : nil
        case .civilID:
            return layout == .employee ? ProfileRules.civilIDError(civilID) : nil
        case .civilIDExpiryDate:
            guard layout == .employee else { return nil }
            return ProfileRules.expiryError(number: civilID, expiry: civilIDExpiry, required: .civilIdExpiryRequired, today: today, calendar: calendar)
        case .passportNumber:
            return layout == .employee ? ProfileRules.passportError(passportNumber) : nil
        case .passportExpiryDate:
            guard layout == .employee else { return nil }
            return ProfileRules.expiryError(number: passportNumber, expiry: passportExpiry, required: .passportExpiryRequired, today: today, calendar: calendar)
        case .drivingLicence:
            return layout == .employee ? ProfileRules.drivingLicenceError(drivingLicence) : nil
        case .drivingLicenceExpiryDate:
            guard layout == .employee else { return nil }
            return ProfileRules.expiryError(number: drivingLicence, expiry: drivingLicenceExpiry, required: .drivingLicenceExpiryRequired, today: today, calendar: calendar)
        case .dateOfBirth, .height, .weight, .qualification, .experience:
            return nil
        }
    }

    /// A number was typed and does not have the country's length.
    private var isEnteredMobileInvalid: Bool {
        !storedMobileNumber.isEmpty && InputValidator.mobile(storedMobileNumber, phoneRule: mobileCountry.phoneRule) != nil
    }

    /// Every rule of the form, as a save checks them.
    private func validate() -> [ProfileField: DisplayText] {
        var errors: [ProfileField: DisplayText] = [:]
        for field in ProfileField.allCases {
            if let live = liveError(for: field) { errors[field] = live }
        }
        if isEnteredMobileInvalid { errors[.mobile] = .key(.errorMobileInvalidFormat) }
        guard layout == .employee else { return errors }
        if let birth = dateOfBirth, calendar.startOfDay(for: birth) > calendar.startOfDay(for: clock.now()) {
            errors[.dateOfBirth] = .key(.dateOfBirthPast)
        }
        if !ProfileRules.measureIsValid(height, maximum: 300) { errors[.height] = .key(.heightFormat) }
        if !ProfileRules.measureIsValid(weight, maximum: 500) { errors[.weight] = .key(.weightFormat) }
        if let failure = ProfileRules.qualificationError(qualification) { errors[.qualification] = failure }
        if let failure = ProfileRules.experienceError(experience) { errors[.experience] = failure }
        return errors
    }

    // MARK: Saving

    /// No rule that is checked as the user types fails, and the form may be sent now.
    public var canSave: Bool {
        guard isSaveAvailable else { return false }
        let blocking: [ProfileField] = layout == .employee
            ? [.name, .email, .mobile, .civilID, .civilIDExpiryDate, .passportNumber, .passportExpiryDate,
               .drivingLicence, .drivingLicenceExpiryDate]
            : [.name, .email]
        return blocking.allSatisfy { liveError(for: $0) == nil } && !isEnteredMobileInvalid
    }

    /// "Save" is tappable while nothing is being stored. A mistake does not grey it: a tap
    /// marks every field that is wrong and brings the first into view.
    public var isSaveAvailable: Bool {
        canUpdate && !isSaving && !isProcessingPhoto
    }

    public func save() async {
        guard isSaveAvailable else { return }
        _ = await save(photoPath: nil)
    }

    /// Checks every rule; on a failure marks the fields and shows the first message.
    private func passesValidation() -> Bool {
        let errors = validate()
        guard check.attempt(ProfileField.allCases.filter { (field: ProfileField) in errors[field] != nil }) else {
            saveErrors = errors
            if let first = ProfileField.allCases.compactMap({ errors[$0] }).first {
                messages.show(first, kind: .error)
            }
            return false
        }
        return true
    }

    /// Checks the form and sends it, with a new picture when one was stored. Returns
    /// whether it was saved.
    private func save(photoPath: String?) async -> Bool {
        guard passesValidation() else { return false }
        isSaving = true
        defer { isSaving = false }
        do {
            switch layout {
            case .employee:
                let changes = employeeChanges(photoPath: photoPath)
                if changes.isEmpty {
                    messages.showSuccess(.key(.profileUpdatedSuccessfully))
                    return true
                }
                try await profiles.requestProfileChange(changes)
                messages.showSuccess(.key(.profileUpdateRequestSentSuccessfully))
            case .account:
                try await profiles.updateOwnProfile(accountFields(photoPath: photoPath))
                emailToken = nil
                mobileToken = nil
                messages.showSuccess(.key(photoPath == nil ? .profileUpdatedSuccessfully : .profileImageUpdatedSuccessfully))
                // The menu and this screen show the stored profile; a failed reload keeps
                // what is shown.
                if (try? await session.refreshProfile()) != nil {
                    populate()
                }
            }
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }

    private var fullMobile: String? {
        storedMobileNumber.isEmpty ? nil : "+\(mobileCountry.dialCode) \(storedMobileNumber)"
    }

    /// The owner, staff and site supervisors send their name, a verified email address or
    /// number with its token, and a new picture.
    func accountFields(photoPath: String?) -> ProfileFields {
        var fields = ProfileFields()
        fields.profileImage = photoPath
        fields.name = name.isEmpty ? nil : name
        if let emailToken, !emailToken.isEmpty {
            fields.email = email
            fields.emailToken = emailToken
        }
        if let mobileToken, !mobileToken.isEmpty {
            fields.mobile = fullMobile
            fields.mobileToken = mobileToken
        }
        return fields
    }

    /// An employee sends only what differs from the profile (Flutter `updateProfile`); an
    /// expiry goes with a changed number.
    func employeeChanges(photoPath: String?) -> ProfileFields {
        var fields = ProfileFields()
        fields.profileImage = photoPath
        if !name.isEmpty, name != original.name { fields.name = name }
        if !email.isEmpty, email != original.email { fields.email = email }
        if let mobile = fullMobile, mobile != original.mobile { fields.mobile = mobile }
        if gender.rawValue != original.gender { fields.gender = gender.rawValue }
        let birth = dayText(dateOfBirth)
        if let birth, birth != original.dateOfBirth { fields.dateOfBirth = birth }
        if !height.isEmpty, height != original.height { fields.height = height }
        if !weight.isEmpty, weight != original.weight { fields.weight = weight }
        if let chosen = nationality, chosen.id != original.nationalityID { fields.nationalityID = chosen.id }
        if !experience.isEmpty, experience != original.experience.map(String.init) { fields.experience = Int(experience) }
        if !qualification.isEmpty, qualification != original.qualification { fields.qualification = qualification }
        apply(number: civilID, expiry: civilIDExpiry, originalNumber: original.civilID, originalExpiry: original.civilIDExpiryDate) {
            fields.civilID = $0
            fields.civilIDExpiryDate = $1
        }
        apply(number: passportNumber, expiry: passportExpiry, originalNumber: original.passportNumber, originalExpiry: original.passportExpiryDate) {
            fields.passportNumber = $0
            fields.passportExpiryDate = $1
        }
        apply(number: drivingLicence, expiry: drivingLicenceExpiry, originalNumber: original.drivingLicence, originalExpiry: original.drivingLicenceExpiryDate) {
            fields.drivingLicence = $0
            fields.drivingLicenceExpiryDate = $1
        }
        return fields
    }

    private func apply(
        number: String,
        expiry: Date?,
        originalNumber: String?,
        originalExpiry: String?,
        set: (String?, String?) -> Void
    ) {
        let expiryText = dayText(expiry)
        let numberChanged = !number.isEmpty && number != originalNumber
        let expiryChanged = expiryText != nil && expiryText != originalExpiry
        set(numberChanged ? number : nil, expiryChanged || (numberChanged && expiryText != nil) ? expiryText : nil)
    }

    // MARK: Picture

    /// A picture taken or chosen: it must show a face, and the form must pass its checks
    /// before the picture is stored, so a refused save leaves no stored file behind; then
    /// it is saved with the form at once.
    public func choosePhoto(_ data: Data) async {
        guard canUpdate, !isProcessingPhoto, !isSaving else { return }
        isProcessingPhoto = true
        defer { isProcessingPhoto = false }
        guard await faces.containsFace(in: data) else {
            messages.show(.key(.faceNotDetectedPleaseUploadAProfileWithYourFace), kind: .error)
            return
        }
        guard passesValidation() else { return }
        pickedPhoto = data
        let path: String
        do {
            path = try await uploads.upload(data, fileName: "profile.jpg", contentType: "image/jpeg", folder: "profile").key
        } catch {
            pickedPhoto = nil
            TaskErrors.report(error, to: messages)
            return
        }
        let saved = await save(photoPath: path)
        // An employee's picture waits for approval, like a failed one, so the stored
        // picture is shown again.
        if !saved || layout == .employee {
            pickedPhoto = nil
        }
    }

    // MARK: Email address and mobile number

    /// Sends a code to the current email address or number and opens the change.
    public func startCredentialChange(_ kind: CredentialKind) async {
        guard canUpdate, layout == .account, credentialChange == nil, !isSaving else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            let token = try await profiles.sendCodeToCurrentCredential(kind)
            credentialChange = CredentialChangeModel(
                kind: kind,
                token: token,
                profiles: profiles,
                messages: messages,
                timekeeper: timekeeper
            ) { [weak self] (change: CredentialChange) in
                self?.applyVerified(change)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The verified change was confirmed: the sheet closes.
    public func finishCredentialChange() {
        guard credentialChange?.result != nil else { return }
        credentialChange?.stop()
        credentialChange = nil
    }

    /// The sheet was closed. A change verified before it keeps what `applyVerified` did,
    /// as the server already stored the new value.
    public func cancelCredentialChange() {
        credentialChange?.stop()
        credentialChange = nil
    }

    /// The server stored the new value when its code was accepted, so the form, the menu
    /// and every screen that reads the signed-in user show it at once; the next save
    /// sends it again with its token, which the server takes for the same value.
    private func applyVerified(_ change: CredentialChange) {
        var user = session.user
        switch change.kind {
        case .email:
            email = change.value
            emailToken = change.token
            // What the server stores: the trimmed address in lower case.
            user?.email = change.value.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        case .mobile:
            let mobile = Self.splitMobile(change.value)
            mobileCountry = mobile.country
            storedMobileNumber = mobile.number
            mobileToken = change.token
            user?.mobile = change.value.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        if let user {
            session.replaceUser(user)
        }
    }

    /// "Add" when there is no email address yet, else "Change".
    public var emailActionTitle: LKey { email.isEmpty ? .add : .change }

    public var mobileText: String {
        storedMobileNumber.isEmpty ? "" : "+\(mobileCountry.dialCode) \(storedMobileNumber)"
    }
}
