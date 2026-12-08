import Foundation
import Observation
import MahamCore

/// "Add Employee" and "Edit Employee" (Flutter `GuardEntryScreen` and `GuardEntryForm`).
///
/// The form loads the countries, the active employee types, the sites and the leave
/// policies, and for a change the employee again. It cannot be saved while the company
/// lacks an employee type, a leave policy or an active site, or while a changed employee's
/// site is inactive. Field rules are the server's; a field shows its message once the user
/// has changed it, and a tap on "Create" or "Update" before every rule passes shows every
/// message at once (`FormCheck`). A new employee joins today and lives in Kuwait until the
/// form says otherwise.
@MainActor
@Observable
public final class EmployeeFormModel {
    /// The fields that can show a message, in the order of the screen, so that the first
    /// missing one is the one the form scrolls to.
    public enum Field: String, Sendable, Hashable, CaseIterable {
        case name
        case email
        case mobile
        case password
        case employeeType
        case gender
        case dateOfBirth
        case address
        /// The permanent address's country, state and city.
        case places
        case nationality
        case site
        case leavePolicy
        case employeeNumber
        case joinDate
        case passportNumber
        case passportExpiry
        case civilID
        case civilIDExpiry
        // Folded under "Optional".
        case height
        case weight
        case drivingLicence
        case qualification
        case experience
        case notes
    }

    /// The fields the server does not need, which the screen folds under "Optional" with
    /// the present address, the licence's expiry, the days off, asset returns and files.
    public nonisolated static let optionalFields: Set<Field> = [.height, .weight, .drivingLicence, .qualification, .experience, .notes]

    /// The genders to choose from, in the Flutter order.
    public nonisolated static let genders: [Gender] = [.male, .female, .other]

    public let arguments: EmployeeFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    public private(set) var isProcessingPhoto = false
    public private(set) var isCheckingPolicy = false
    /// The lists the prerequisites are judged on have been read.
    public private(set) var hasLoadedOptions = false
    /// The change of leave policy waiting for its confirmation.
    public private(set) var policyChange: EmployeeLeavePolicyChangeModel?

    public private(set) var countries: [NationalityOption] = []
    public private(set) var employeeTypes: [EmployeeType] = []
    public private(set) var sites: [EmployeeSiteOption] = []
    public private(set) var leavePolicies: [LeavePolicyOption] = []
    public private(set) var permanent = EmployeeAddressState()
    private var storedPresent = EmployeeAddressState()
    public private(set) var sameAsPermanent = false

    public private(set) var mobileCountry: Country = .kuwait
    public private(set) var gender: Gender?
    public private(set) var dateOfBirth: Date?
    public private(set) var joinDate: Date?
    public private(set) var civilIDExpiry: Date?
    public private(set) var passportExpiry: Date?
    public private(set) var drivingLicenceExpiry: Date?
    public private(set) var employeeTypeID: String?
    public private(set) var employeeTypeTitle: String?
    public private(set) var nationalityID: String?
    public private(set) var siteID: String?
    public private(set) var leavePolicyID: String?
    public private(set) var weekOffDays: Set<Int> = []
    public var assetReturnEnabled = false
    public private(set) var storedDocuments: [TaskDocument] = []
    public private(set) var newFiles: [PickedFile] = []
    /// The picture chosen now; it is stored when the form is saved.
    public private(set) var pickedPhoto: Data?
    /// The stored picture of the employee being changed.
    public private(set) var photoPath: String?

    private var storedName = ""
    private var storedEmail = ""
    private var storedMobile = ""
    private var storedPassword = ""
    private var storedHeight = ""
    private var storedWeight = ""
    private var storedEmployeeNumber = ""
    private var storedNotes = ""
    private var storedCivilID = ""
    private var storedPassport = ""
    private var storedLicence = ""
    private var storedQualification = ""
    private var storedExperience = ""
    private var edited: Set<Field> = []
    public private(set) var check = FormCheck<Field>()
    /// Whether the person opened "Optional". A change starts open, so that what the
    /// employee already has is in view.
    public private(set) var isOptionalOpen = false

    @ObservationIgnored var removedDocumentIDs: [String] = []
    @ObservationIgnored var baseline: EmployeeFormSnapshot?
    /// Whether the employee had a site when the change was opened; one without may choose.
    @ObservationIgnored private var recordHadSite = false
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var permanentGeneration = 0
    @ObservationIgnored private var presentGeneration = 0
    @ObservationIgnored let session: SessionStore
    @ObservationIgnored let navigation: NavigationState
    @ObservationIgnored let messages: MessageCenter
    @ObservationIgnored let employees: any EmployeeRepository
    @ObservationIgnored private let profiles: any ProfileRepository
    @ObservationIgnored let uploads: any UploadRepository
    @ObservationIgnored private let faces: any FaceDetector
    @ObservationIgnored let changes: EmployeeChangeLog
    @ObservationIgnored let timekeeper: Timekeeper

    public init(
        arguments: EmployeeFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        employees: any EmployeeRepository,
        profiles: any ProfileRepository,
        uploads: any UploadRepository,
        faces: any FaceDetector,
        changes: EmployeeChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.employees = employees
        self.profiles = profiles
        self.uploads = uploads
        self.faces = faces
        self.changes = changes
        self.timekeeper = timekeeper
        isOptionalOpen = arguments.isEditing
        if !arguments.isEditing {
            joinDate = Prefill.today(session.companyClock(now: timekeeper.now))
        }
    }

    // MARK: The optional fields

    /// "Optional" is shown open when the person opened it, and stays open while one of its
    /// fields shows a message, so that a tap on "Create" can point at it.
    public var showsOptional: Bool {
        isOptionalOpen || Self.optionalFields.contains { (field: Field) in error(for: field) != nil }
    }

    /// Opens or closes "Optional". A field in it with a message keeps it open.
    public func toggleOptional() {
        isOptionalOpen = !showsOptional
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    public var employeeID: String? {
        if case .edit(let id) = arguments { return id }
        return nil
    }

    public var canUse: Bool {
        session.access.allows(isEditing ? EmployeeRules.update : EmployeeRules.addForm)
    }

    public var title: LKey { isEditing ? .editEmployee : .addEmployee }

    public var saveTitle: LKey { isEditing ? .update : .create }

    /// A change keeps the gender, the height, the weight and the join date as they are, as
    /// the Flutter form does.
    public var locksPersonalDetails: Bool { isEditing }

    /// The site is chosen for a new employee, and for one who has none yet.
    public var showsSiteField: Bool { !isEditing || !recordHadSite }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var calendar: Calendar { clock.calendar }

    // MARK: Date ranges

    /// Born in 1950 or later and eighteen by today, as the Flutter picker allows.
    public var birthRange: ClosedRange<Date> {
        let today = calendar.startOfDay(for: clock.now())
        let youngest = calendar.date(byAdding: .year, value: -18, to: today) ?? today
        return Self.range(from: firstPickableDay, to: youngest, including: dateOfBirth)
    }

    /// From 1950 to the last day of the fifth year from now: a join date may lie ahead.
    public var joinRange: ClosedRange<Date> {
        let year = calendar.component(.year, from: clock.now())
        let last = calendar.date(from: DateComponents(year: year + 5, month: 12, day: 31)) ?? clock.now()
        return Self.range(from: firstPickableDay, to: last, including: joinDate)
    }

    /// From today to twenty years ahead. A stored date that has passed stays in the range,
    /// so the field shows it as it is.
    public func expiryRange(including date: Date?) -> ClosedRange<Date> {
        let today = calendar.startOfDay(for: clock.now())
        let last = calendar.date(byAdding: .year, value: 20, to: today) ?? today
        return Self.range(from: today, to: last, including: date)
    }

    /// Where an empty date field starts: the latest birthday allowed, today otherwise.
    public func suggestedDate(in range: ClosedRange<Date>, isBirthday: Bool) -> Date {
        if isBirthday { return range.upperBound }
        return min(max(clock.now(), range.lowerBound), range.upperBound)
    }

    private var firstPickableDay: Date {
        calendar.date(from: DateComponents(year: 1950, month: 1, day: 1)) ?? clock.now()
    }

    static func range(from first: Date, to last: Date, including date: Date?) -> ClosedRange<Date> {
        var lower = min(first, last)
        var upper = max(first, last)
        if let date {
            lower = min(lower, date)
            upper = max(upper, date)
        }
        return lower...upper
    }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// The first load, and the retry of a change whose employee could not be read.
    public func load() async {
        guard canUse else { return }
        phase = .loading
        countries = (try? await profiles.nationalities()) ?? []
        if let employeeID {
            do {
                populate(from: try await employees.employee(id: employeeID))
            } catch {
                if error is CancellationError || (error as? APIError) == .cancelled {
                    phase = .idle
                    hasStarted = false
                    return
                }
                phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
                return
            }
        }
        phase = .loaded
        await loadOptions()
        if !isEditing, let defaults = try? await employees.formDefaults() {
            // Without the setting the switch starts off; the Flutter form does the same.
            assetReturnEnabled = defaults.assetReturnEnabled
        }
        await resolveAddressLists()
        await presetHomeCountry()
    }

    /// A new employee's address starts in Kuwait; a country already chosen stays.
    private func presetHomeCountry() async {
        guard !isEditing, !permanent.hasCountry, let home = Prefill.homeCountry(in: countryChoices) else { return }
        await selectCountry(id: home.id, for: .permanent)
    }

    /// Pull to refresh: the lists the form chooses from are read again.
    public func refreshOptions() async {
        guard canUse, phase == .loaded else { return }
        if let found = try? await profiles.nationalities() {
            countries = found
        }
        await loadOptions()
    }

    private func loadOptions() async {
        do {
            // Only active types can be given to an employee.
            employeeTypes = try await employees.allEmployeeTypes(activeStatus: 1)
            sites = try await employees.sites()
            leavePolicies = try await employees.leavePolicies()
            hasLoadedOptions = true
            chooseOnlyOptions()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// A new employee takes the type, the site and the leave policy when each has one
    /// option. A change keeps the employee's own values.
    private func chooseOnlyOptions() {
        guard !isEditing else { return }
        if employeeTypeID == nil, let only = OnlyChoice.pick(typeChoices, current: nil) {
            selectEmployeeType(id: only.id)
        }
        if showsSiteField, siteID == nil, let only = OnlyChoice.pick(activeSites, current: nil) {
            siteID = only.id
        }
        if leavePolicyID == nil, let only = OnlyChoice.pick(leavePolicies, current: nil) {
            leavePolicyID = only.id
        }
    }

    /// Fields with one option, chosen, read as fixed text.
    public var isEmployeeTypeFixed: Bool {
        OnlyChoice.isFixed(typeChoices.map(\.id), chosen: employeeTypeID)
    }

    public var isSiteFixed: Bool {
        OnlyChoice.isFixed(activeSites.map(\.id), chosen: siteID)
    }

    public var isLeavePolicyFixed: Bool {
        OnlyChoice.isFixed(leavePolicies.map(\.id), chosen: leavePolicyID)
    }

    /// Fills the form from the employee being changed (Flutter `setData`).
    private func populate(from employee: Employee) {
        let details = employee.details
        let clock = self.clock
        storedName = employee.name ?? ""
        storedEmail = employee.email ?? ""
        let mobile = EditProfileModel.splitMobile(employee.mobile ?? "")
        mobileCountry = mobile.country
        storedMobile = mobile.number
        gender = details.flatMap { Self.genders.contains($0.gender) ? $0.gender : nil }
        dateOfBirth = details?.dateOfBirth.map { clock.calendar.startOfDay(for: $0) }
        joinDate = details?.joinDate
        storedHeight = details?.height ?? ""
        storedWeight = details?.weight ?? ""
        storedEmployeeNumber = details?.guardNumber ?? ""
        storedNotes = details?.notes ?? ""
        employeeTypeID = employee.employeeType?.id ?? details?.guardTypeID
        employeeTypeTitle = EmployeeText.filled(employee.employeeType?.title)
        nationalityID = details?.nationalityID
        siteID = employee.siteID
        recordHadSite = employee.siteID != nil
        leavePolicyID = employee.leavePolicyID
        weekOffDays = Set((details?.weekOffDays ?? []).map { $0 == 7 ? 0 : $0 }.filter { (0...6).contains($0) })
        assetReturnEnabled = details?.assetReturnEnabled ?? false
        storedCivilID = details?.civilID ?? ""
        civilIDExpiry = details?.civilIDExpiryDate
        storedPassport = (details?.passportNumber ?? "").uppercased()
        passportExpiry = details?.passportExpiryDate
        storedLicence = (details?.drivingLicence ?? "").uppercased()
        drivingLicenceExpiry = details?.drivingLicenceExpiryDate
        storedQualification = details?.qualification ?? ""
        storedExperience = details?.experience.map(EditProfileModel.wholeText) ?? ""
        storedDocuments = employee.documents
        photoPath = EmployeeText.filled(employee.profileImage)

        var permanent = EmployeeAddressState()
        permanent.line = employee.address?.fullAddress ?? ""
        permanent.countryName = employee.address?.country ?? ""
        permanent.countryID = employee.countryID
        permanent.stateName = employee.address?.state ?? ""
        permanent.stateID = employee.stateID
        permanent.cityName = employee.address?.city ?? ""
        permanent.cityID = employee.cityID
        self.permanent = permanent

        var present = EmployeeAddressState()
        present.line = details?.presentAddress?.fullAddress ?? ""
        present.countryName = details?.presentAddress?.country ?? ""
        present.countryID = details?.presentAddressCountryID
        present.stateName = details?.presentAddress?.state ?? ""
        present.stateID = details?.presentAddressStateID
        present.cityName = details?.presentAddress?.city ?? ""
        present.cityID = details?.presentAddressCityID
        storedPresent = present
        sameAsPermanent = permanent.isSameAddress(as: present)
        baseline = snapshot()
    }

    /// Reads the states and cities of the addresses a change opened with.
    private func resolveAddressLists() async {
        for kind in [EmployeeAddressKind.permanent, .present] {
            var block = kind == .permanent ? permanent : storedPresent
            guard block.hasCountry else { continue }
            if block.countryID == nil {
                let wanted = block.countryName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                block.countryID = countries.first { ($0.name ?? "").lowercased() == wanted }?.id
                setBlock(block, kind)
            }
            guard let countryID = block.countryID else { continue }
            await loadStates(countryID: countryID, kind: kind, keepingSelection: true)
        }
    }

    // MARK: Text fields

    public var name: String {
        get { storedName }
        set { storedName = newValue; edited.insert(.name) }
    }

    public var email: String {
        get { storedEmail }
        set { storedEmail = newValue; edited.insert(.email) }
    }

    /// Digits only.
    public var mobileNumber: String {
        get { storedMobile }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: 15)
            guard digits != storedMobile else { return }
            storedMobile = digits
            edited.insert(.mobile)
        }
    }

    public func selectMobileCountry(_ country: Country) {
        mobileCountry = country
        if !storedMobile.isEmpty { edited.insert(.mobile) }
    }

    /// At most twenty characters, the server's limit.
    public var password: String {
        get { storedPassword }
        set { storedPassword = String(newValue.prefix(InputLimits.passwordMaxLength)); edited.insert(.password) }
    }

    /// Digits and a point.
    public var height: String {
        get { storedHeight }
        set { storedHeight = EditProfileModel.measureInput(newValue); edited.insert(.height) }
    }

    public var weight: String {
        get { storedWeight }
        set { storedWeight = EditProfileModel.measureInput(newValue); edited.insert(.weight) }
    }

    public var addressLine: String {
        get { permanent.line }
        set { permanent.line = String(newValue.prefix(EmployeeRules.addressLimit)); edited.insert(.address) }
    }

    public var presentAddressLine: String {
        get { present.line }
        set {
            guard !sameAsPermanent else { return }
            storedPresent.line = String(newValue.prefix(EmployeeRules.addressLimit))
        }
    }

    public var employeeNumber: String {
        get { storedEmployeeNumber }
        set { storedEmployeeNumber = EmployeeRules.employeeNumberInput(newValue); edited.insert(.employeeNumber) }
    }

    public var notes: String {
        get { storedNotes }
        set { storedNotes = String(newValue.prefix(EmployeeRules.notesLimit)); edited.insert(.notes) }
    }

    /// Digits only, at most twelve.
    public var civilID: String {
        get { storedCivilID }
        set { storedCivilID = DigitInput.normalized(newValue, maxLength: 12); edited.insert(.civilID) }
    }

    public var passportNumber: String {
        get { storedPassport }
        set { storedPassport = EmployeeRules.passportInput(newValue); edited.insert(.passportNumber) }
    }

    public var drivingLicence: String {
        get { storedLicence }
        set { storedLicence = EmployeeRules.drivingLicenceInput(newValue); edited.insert(.drivingLicence) }
    }

    public var qualification: String {
        get { storedQualification }
        set { storedQualification = String(newValue.prefix(100)); edited.insert(.qualification) }
    }

    /// Whole years, digits only.
    public var experience: String {
        get { storedExperience }
        set { storedExperience = DigitInput.normalized(newValue, maxLength: 2); edited.insert(.experience) }
    }

    // MARK: Choices

    public func selectGender(_ gender: Gender) {
        guard !locksPersonalDetails, Self.genders.contains(gender) else { return }
        self.gender = gender
    }

    public func setDateOfBirth(_ date: Date?) {
        dateOfBirth = date
    }

    public func setJoinDate(_ date: Date?) {
        guard !locksPersonalDetails else { return }
        joinDate = date
    }

    public func setCivilIDExpiry(_ date: Date?) {
        civilIDExpiry = date
        edited.insert(.civilIDExpiry)
    }

    public func setPassportExpiry(_ date: Date?) {
        passportExpiry = date
        edited.insert(.passportExpiry)
    }

    public func setDrivingLicenceExpiry(_ date: Date?) {
        drivingLicenceExpiry = date
    }

    public func selectEmployeeType(id: String) {
        guard let type = employeeTypes.first(where: { $0.id == id }) else { return }
        employeeTypeID = type.id
        employeeTypeTitle = EmployeeText.filled(type.title)
    }

    public func selectNationality(id: String) {
        guard countries.contains(where: { $0.id == id }) else { return }
        nationalityID = id
    }

    public func selectSite(id: String) {
        guard showsSiteField, activeSites.contains(where: { $0.id == id }) else { return }
        siteID = id
    }

    /// Sunday is 0. The server takes at most five days.
    public func toggleWeekOff(_ day: Int) {
        guard (0...6).contains(day) else { return }
        if weekOffDays.contains(day) {
            weekOffDays.remove(day)
        } else if weekOffDays.count >= EmployeeRules.maxWeekOffDays {
            messages.show(.key(.weekOffDaysMax), kind: .error)
        } else {
            weekOffDays.insert(day)
        }
    }

    /// The types to choose from, by name.
    public var typeChoices: [EmployeeType] {
        employeeTypes.filter { !$0.displayTitle.isEmpty }
    }

    /// Only an active site can take an employee.
    public var activeSites: [EmployeeSiteOption] {
        sites.filter(\.isActiveSite)
    }

    public var siteTitle: String? {
        siteID.flatMap { id in sites.first { $0.id == id }?.name }
    }

    public var leavePolicyTitle: String? {
        leavePolicyID.flatMap { id in leavePolicies.first { $0.id == id }?.policyName }
    }

    /// Each nationality once, in alphabetical order; the chosen country stands for its
    /// name.
    public var nationalityChoices: [NationalityOption] {
        var chosen: [String: NationalityOption] = [:]
        for option in countries {
            guard let name = EmployeeText.filled(option.nationality) else { continue }
            let key = name.lowercased()
            if chosen[key] == nil || option.id == nationalityID {
                chosen[key] = option
            }
        }
        return chosen.values.sorted { ($0.nationality ?? "") < ($1.nationality ?? "") }
    }

    public var nationalityTitle: String? {
        nationalityID.flatMap { id in countries.first { $0.id == id }?.nationality }
    }

    /// The countries an address is chosen from.
    public var countryChoices: [NationalityOption] {
        countries.filter { EmployeeText.filled($0.name) != nil }
    }

    // MARK: Addresses

    /// The present address; the permanent one while "Same as permanent address" is on.
    public var present: EmployeeAddressState {
        sameAsPermanent ? permanent : storedPresent
    }

    public func setSameAsPermanent(_ isOn: Bool) {
        if !isOn, sameAsPermanent {
            // The copied values stay, as in the Flutter form.
            storedPresent = permanent
            presentGeneration += 1
        }
        sameAsPermanent = isOn
    }

    public func address(_ kind: EmployeeAddressKind) -> EmployeeAddressState {
        kind == .permanent ? permanent : present
    }

    /// Whether the user may pick the state: after the country.
    public func canChooseState(_ kind: EmployeeAddressKind) -> Bool {
        address(kind).countryID != nil
    }

    public func canChooseCity(_ kind: EmployeeAddressKind) -> Bool {
        !address(kind).stateName.isEmpty && address(kind).states?.isEmpty == false
    }

    public func selectCountry(id: String, for kind: EmployeeAddressKind) async {
        guard kind == .permanent || !sameAsPermanent, let country = countries.first(where: { $0.id == id }) else { return }
        var block = address(kind)
        guard block.countryID != id else { return }
        block.countryID = id
        block.countryName = country.name ?? ""
        block.stateID = nil
        block.stateName = ""
        block.cityID = nil
        block.cityName = ""
        block.states = nil
        block.cities = nil
        setBlock(block, kind)
        await loadStates(countryID: id, kind: kind, keepingSelection: false)
    }

    public func selectState(id: String, for kind: EmployeeAddressKind) async {
        guard kind == .permanent || !sameAsPermanent else { return }
        var block = address(kind)
        guard let state = block.states?.first(where: { $0.id == id }), block.stateID != id else { return }
        block.stateID = id
        block.stateName = state.name ?? ""
        block.cityID = nil
        block.cityName = ""
        block.cities = nil
        setBlock(block, kind)
        await loadCities(stateID: id, kind: kind, keepingSelection: false)
    }

    public func selectCity(id: String, for kind: EmployeeAddressKind) {
        guard kind == .permanent || !sameAsPermanent else { return }
        var block = address(kind)
        guard let city = block.cities?.first(where: { $0.id == id }) else { return }
        block.cityID = id
        block.cityName = city.name ?? ""
        setBlock(block, kind)
    }

    private func setBlock(_ block: EmployeeAddressState, _ kind: EmployeeAddressKind) {
        switch kind {
        case .permanent: permanent = block
        case .present: storedPresent = block
        }
    }

    private func nextGeneration(_ kind: EmployeeAddressKind) -> Int {
        switch kind {
        case .permanent:
            permanentGeneration += 1
            return permanentGeneration
        case .present:
            presentGeneration += 1
            return presentGeneration
        }
    }

    private func isCurrent(_ generation: Int, _ kind: EmployeeAddressKind) -> Bool {
        generation == (kind == .permanent ? permanentGeneration : presentGeneration)
    }

    /// Reads a country's states; an answer for a country chosen before is dropped.
    private func loadStates(countryID: String, kind: EmployeeAddressKind, keepingSelection: Bool) async {
        let generation = nextGeneration(kind)
        do {
            let states = try await employees.states(countryID: countryID)
            guard isCurrent(generation, kind) else { return }
            var block = kind == .permanent ? permanent : storedPresent
            block.states = states
            if keepingSelection {
                block.stateID = EmployeeAddressState.resolve(id: block.stateID, name: block.stateName, in: states)
            }
            setBlock(block, kind)
            if let stateID = block.stateID, keepingSelection {
                await loadCities(stateID: stateID, kind: kind, keepingSelection: true)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    private func loadCities(stateID: String, kind: EmployeeAddressKind, keepingSelection: Bool) async {
        let generation = nextGeneration(kind)
        do {
            let cities = try await employees.cities(stateID: stateID)
            guard isCurrent(generation, kind) else { return }
            var block = kind == .permanent ? permanent : storedPresent
            block.cities = cities
            if keepingSelection {
                block.cityID = EmployeeAddressState.resolve(id: block.cityID, name: block.cityName, in: cities)
            }
            setBlock(block, kind)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Picture and files

    /// A picture from the library: the server keeps only pictures with a face, so one
    /// without is refused here. It is stored when the form is saved.
    public func choosePhoto(_ data: Data) async {
        guard !isProcessingPhoto, !isSaving else { return }
        isProcessingPhoto = true
        defer { isProcessingPhoto = false }
        guard await faces.containsFace(in: data) else {
            messages.show(.key(.faceNotDetectedPleaseUploadAProfileWithYourFace), kind: .error)
            return
        }
        pickedPhoto = data
    }

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    public var remainingFiles: Int { max(0, EmployeeRules.documents.maxCount - fileCount) }

    public func addFilesRefusal() -> DisplayText? {
        remainingFiles > 0 ? nil : FilePickRules.countLimit(EmployeeRules.documents.maxCount)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = EmployeeRules.documents.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        newFiles.removeAll { $0.id == id }
    }

    /// Takes a stored file out; it is deleted when the employee is saved.
    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        let document = storedDocuments.remove(at: index)
        if let id = document.id {
            removedDocumentIDs.append(id)
        }
    }

    // MARK: Leave policy

    /// A new employee simply takes the policy. A change first asks the server whether the
    /// policy may change, shows what it would do, and moves the employee once confirmed
    /// (Flutter `canChangeLeavePolicy`, `changeLeavePolicyPreview`).
    public func selectLeavePolicy(id: String) async {
        guard let policy = leavePolicies.first(where: { $0.id == id }) else { return }
        guard let employeeID else {
            leavePolicyID = id
            return
        }
        guard id != leavePolicyID, !isCheckingPolicy, policyChange == nil else { return }
        isCheckingPolicy = true
        defer { isCheckingPolicy = false }
        do {
            let check = try await employees.leavePolicyChangeCheck(employeeID: employeeID)
            guard check.canChange else {
                // The server's reason is an untranslated key; the Flutter app shows this.
                messages.show(.key(.cannotChangeLeavePolicy), kind: .error)
                return
            }
            let preview = try await employees.previewLeavePolicyChange(employeeID: employeeID, policyID: id)
            policyChange = EmployeeLeavePolicyChangeModel(
                employeeID: employeeID,
                policy: policy,
                preview: preview,
                messages: messages,
                employees: employees
            )
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The change sheet closed: a confirmed change takes the new policy.
    public func finishPolicyChange() {
        guard let change = policyChange else { return }
        if change.isConfirmed {
            leavePolicyID = change.policy.id
            changes.recordChange()
        }
        policyChange = nil
    }

    // MARK: Messages

    /// The message under a field, once the user has changed it or tapped the button.
    public func error(for field: Field) -> DisplayText? {
        check.shows(failure(of: field), early: edited.contains(field))
    }

    /// Whether the field's rule fails, whether or not it is shown yet.
    func failure(of field: Field) -> DisplayText? {
        switch field {
        case .name: return EmployeeRules.nameError(storedName)
        case .email: return EmployeeRules.emailError(storedEmail)
        case .mobile: return EmployeeRules.mobileError(storedMobile, country: mobileCountry)
        case .password: return isEditing ? nil : EmployeeRules.passwordFailure(storedPassword)?.displayText
        case .employeeType: return employeeTypeID == nil ? .key(.selectEmployeeType) : nil
        case .gender: return gender == nil ? .key(.selectGender) : nil
        case .dateOfBirth: return dateOfBirth == nil ? .key(.pleaseSelectDate) : nil
        case .height: return ProfileRules.measureIsValid(storedHeight, maximum: 300) ? nil : .key(.heightFormat)
        case .weight: return ProfileRules.measureIsValid(storedWeight, maximum: 500) ? nil : .key(.weightFormat)
        case .address: return EmployeeRules.addressError(permanent.line)
        case .places: return permanent.missingPlace
        case .nationality: return nationalityID == nil ? .key(.selectNationality) : nil
        case .site: return (siteID ?? "").isEmpty ? .key(.pleaseSelectSite) : nil
        case .leavePolicy: return leavePolicyID == nil ? .key(.errorExtraInputRequired) : nil
        case .employeeNumber: return EmployeeRules.employeeNumberError(storedEmployeeNumber, isRequired: isEditing)
        case .joinDate: return joinDate == nil ? .key(.pleaseSelectDate) : nil
        case .passportNumber: return ProfileRules.passportError(storedPassport)
        case .passportExpiry: return Self.expiryRequired(number: storedPassport, expiry: passportExpiry, key: .passportExpiryRequired)
        case .civilID: return ProfileRules.civilIDError(storedCivilID)
        case .civilIDExpiry: return Self.expiryRequired(number: storedCivilID, expiry: civilIDExpiry, key: .civilIdExpiryRequired)
        case .drivingLicence: return ProfileRules.drivingLicenceError(storedLicence)
        case .qualification: return ProfileRules.qualificationError(storedQualification)
        case .experience: return ProfileRules.experienceError(storedExperience)
        case .notes: return EmployeeRules.notesError(storedNotes)
        }
    }

    /// The server asks for an expiry date once its number is filled in.
    static func expiryRequired(number: String, expiry: Date?, key: LKey) -> DisplayText? {
        InputValidator.dartTrimmed(number).isEmpty || expiry != nil ? nil : .key(key)
    }

    /// "Please enter either a mobile number or an email address."
    public var showsMobileOrEmailMessage: Bool {
        InputValidator.dartTrimmed(storedEmail).isEmpty && storedMobile.isEmpty
    }

    /// "Please enter either a Civil ID or a Passport Number."
    public var showsCivilIDOrPassportMessage: Bool {
        let civilIDValid = !storedCivilID.isEmpty && ProfileRules.civilIDError(storedCivilID) == nil
        let passportValid = !storedPassport.isEmpty && ProfileRules.passportError(storedPassport) == nil
        return !(civilIDValid || passportValid)
    }

    /// Whether the passport's or the civil ID's expiry date is marked as required.
    public var requiresPassportExpiry: Bool { !InputValidator.dartTrimmed(storedPassport).isEmpty }

    public var requiresCivilIDExpiry: Bool { !InputValidator.dartTrimmed(storedCivilID).isEmpty }

    // MARK: Prerequisites

    /// What the company must add or fix before the form can be saved (Flutter
    /// `_missingPrerequisiteItems`). Empty until the lists were read.
    public var missingPrerequisites: [LKey] {
        guard hasLoadedOptions else { return [] }
        var items: [LKey] = []
        if !isEditing {
            if employeeTypes.isEmpty { items.append(.guardPrerequisiteAddEmployeeType) }
            if leavePolicies.isEmpty { items.append(.guardPrerequisiteAddLeavePolicy) }
        }
        if activeSites.isEmpty {
            items.append(.guardPrerequisiteAddSite)
        } else if hasInactiveAssignedSite {
            items.append(.guardPrerequisiteInactiveSite)
        }
        return items
    }

    /// A changed employee whose site is gone or switched off.
    private var hasInactiveAssignedSite: Bool {
        guard isEditing, let siteID, !siteID.isEmpty else { return false }
        return sites.first { $0.id == siteID }?.isActiveSite != true
    }

    public var prerequisiteIntro: LKey { isEditing ? .guardPrerequisiteBannerIntroEdit : .guardPrerequisiteBannerIntro }

    public var prerequisiteFooter: LKey { isEditing ? .guardPrerequisiteBannerFooterEdit : .guardPrerequisiteBannerFooter }

    // MARK: Validity

    /// Every rule passes and every required choice is made.
    public var isValid: Bool { invalidFields.isEmpty }

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && isValid
    }

    /// The button is tappable: the lists are read, the company has what an employee needs
    /// (the banner says what is missing) and nothing is being sent or checked. An
    /// unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && phase == .loaded && !isSaving && !isProcessingPhoto && !isCheckingPolicy
            && hasLoadedOptions && missingPrerequisites.isEmpty
    }

    /// The fields still missing or wrong, in the order of the screen. The two "either"
    /// warnings stand in front of their pair, so the form scrolls to the email address or
    /// to the passport number for them.
    private var invalidFields: [Field] {
        Field.allCases.filter { (field: Field) in
            failure(of: field) != nil
                || (field == .email && showsMobileOrEmailMessage)
                || (field == .passportNumber && showsCivilIDOrPassportMessage)
        }
    }
}

/// What the user can change on the form, to tell whether a change changes anything
/// (Flutter `isGuardDataEdited`).
struct EmployeeFormSnapshot: Hashable {
    var name: String
    var email: String
    var mobile: String
    var employeeTypeID: String?
    /// An employee without a site is given one on a change; that alone is worth saving.
    var siteID: String?
    var gender: Gender?
    var dateOfBirth: String?
    var height: String
    var weight: String
    var joinDate: String?
    var employeeNumber: String
    var notes: String
    var permanent: [String]
    var present: [String]
    var nationalityID: String?
    var civilID: String
    var civilIDExpiry: String?
    var passportNumber: String
    var passportExpiry: String?
    var drivingLicence: String
    var drivingLicenceExpiry: String?
    var qualification: String
    var experience: String
    var leavePolicyID: String?
    var weekOffDays: Set<Int>
    var assetReturnEnabled: Bool
}

extension EmployeeFormModel {
    func snapshot() -> EmployeeFormSnapshot {
        let present = self.present
        return EmployeeFormSnapshot(
            name: name.trimmingCharacters(in: .whitespacesAndNewlines),
            email: email.trimmingCharacters(in: .whitespacesAndNewlines),
            mobile: fullMobile,
            employeeTypeID: employeeTypeID,
            siteID: siteID,
            gender: gender,
            dateOfBirth: dayText(dateOfBirth),
            height: height,
            weight: weight,
            joinDate: dayText(joinDate),
            employeeNumber: employeeNumber.trimmingCharacters(in: .whitespacesAndNewlines),
            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
            permanent: [permanent.line, permanent.countryName, permanent.stateName, permanent.cityName].map(Self.trimmed),
            present: [present.line, present.countryName, present.stateName, present.cityName].map(Self.trimmed),
            nationalityID: nationalityID,
            civilID: civilID,
            civilIDExpiry: dayText(civilIDExpiry),
            passportNumber: passportNumber,
            passportExpiry: dayText(passportExpiry),
            drivingLicence: drivingLicence.trimmingCharacters(in: .whitespacesAndNewlines),
            drivingLicenceExpiry: dayText(drivingLicenceExpiry),
            qualification: qualification.trimmingCharacters(in: .whitespacesAndNewlines),
            experience: experience,
            leavePolicyID: leavePolicyID,
            weekOffDays: weekOffDays,
            assetReturnEnabled: assetReturnEnabled
        )
    }

    private static func trimmed(_ text: String) -> String {
        text.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    func dayText(_ date: Date?) -> String? {
        date.map(clock.dayText)
    }

    /// `+965 55512345`, or empty without a number.
    var fullMobile: String {
        mobileNumber.isEmpty ? "" : "+\(mobileCountry.dialCode) \(mobileNumber)"
    }

    /// Whether saving a change would change anything: a field, a file or the picture.
    public var hasChanges: Bool {
        guard isEditing, let baseline else { return true }
        return snapshot() != baseline || !newFiles.isEmpty || !removedDocumentIDs.isEmpty || pickedPhoto != nil
    }

    /// The request, with the files and the picture already stored.
    func makeDraft(documents: [TaskFileUpload], photoPath: String?) -> EmployeeDraft {
        let present = self.present
        let presentStateID = present.resolvedStateID
        let presentCityID = present.resolvedCityID
        let permanentStateID = permanent.resolvedStateID
        let permanentCityID = permanent.resolvedCityID
        let countryID = permanent.countryID
            ?? countries.first { ($0.name ?? "").lowercased() == permanent.countryName.lowercased() }?.id
            ?? ""
        let presentCountryID = present.countryID
            ?? countries.first { !present.countryName.isEmpty && ($0.name ?? "").lowercased() == present.countryName.lowercased() }?.id
            ?? ""
        let number = employeeNumber.trimmingCharacters(in: .whitespacesAndNewlines)
        let qualification = qualification.trimmingCharacters(in: .whitespacesAndNewlines)
        let licence = drivingLicence.trimmingCharacters(in: .whitespacesAndNewlines)
        return EmployeeDraft(
            name: name.trimmingCharacters(in: .whitespacesAndNewlines),
            email: email.trimmingCharacters(in: .whitespacesAndNewlines),
            mobile: fullMobile,
            password: isEditing ? nil : password,
            gender: gender ?? .male,
            dateOfBirth: dayText(dateOfBirth) ?? "",
            height: height,
            weight: weight,
            employeeTypeID: employeeTypeID ?? "",
            joinDate: dayText(joinDate) ?? "",
            employeeNumber: number.isEmpty ? nil : number,
            address: permanent.line.trimmingCharacters(in: .whitespacesAndNewlines),
            country: permanent.countryName,
            // A state or city goes by name only when it is one of the lists'.
            state: permanentStateID == nil ? nil : permanent.stateName,
            city: permanentCityID == nil ? nil : permanent.cityName,
            countryID: countryID,
            stateID: permanentStateID,
            cityID: permanentCityID,
            presentAddress: EmployeePresentAddress(
                fullAddress: present.line.trimmingCharacters(in: .whitespacesAndNewlines),
                country: present.countryName.trimmingCharacters(in: .whitespacesAndNewlines),
                state: present.stateName.trimmingCharacters(in: .whitespacesAndNewlines),
                city: present.cityName.trimmingCharacters(in: .whitespacesAndNewlines),
                countryID: presentCountryID,
                stateID: presentStateID,
                cityID: presentCityID
            ),
            nationalityID: nationalityID ?? "",
            civilID: civilID.isEmpty ? nil : civilID,
            civilIDExpiry: civilID.isEmpty ? nil : dayText(civilIDExpiry),
            passportNumber: passportNumber.isEmpty ? nil : passportNumber,
            passportExpiry: passportNumber.isEmpty ? nil : dayText(passportExpiry),
            drivingLicence: licence.isEmpty ? nil : licence,
            drivingLicenceExpiry: licence.isEmpty ? nil : dayText(drivingLicenceExpiry),
            qualification: qualification.isEmpty ? nil : qualification,
            experience: Int(experience),
            siteID: siteID ?? "",
            leavePolicyID: leavePolicyID ?? "",
            weekOffDays: weekOffDays.sorted(),
            assetReturnEnabled: assetReturnEnabled,
            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
            profileImage: photoPath,
            newDocuments: documents,
            removedDocumentIDs: removedDocumentIDs
        )
    }

    /// Stores the new files and the new picture, then saves the employee. A change that
    /// changes nothing closes the form as saved, as the Flutter form does.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields) else { return }
        guard hasChanges else {
            messages.showSuccess(.key(.employeeUpdatedSuccessfully))
            navigation.pop()
            return
        }
        isSaving = true
        defer { isSaving = false }
        let documents: [TaskFileUpload]
        let storedPhoto: String?
        do {
            documents = try await DocumentUploads.upload(newFiles, with: uploads)
            if let pickedPhoto {
                storedPhoto = try await uploads.upload(pickedPhoto, fileName: "profile.jpg", contentType: "image/jpeg", folder: "profile").key
            } else {
                storedPhoto = nil
            }
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled { return }
            messages.show(.key(.somethingWentWrongInUploadingDocumentPleaseTryAgain), kind: .error)
            return
        }
        let draft = makeDraft(documents: documents, photoPath: storedPhoto)
        do {
            if let employeeID {
                try await employees.updateEmployee(id: employeeID, draft)
                messages.showSuccess(.key(.employeeUpdatedSuccessfully))
            } else {
                try await employees.createEmployee(draft)
                messages.showSuccess(.key(.employeeCreatedSuccessfully))
            }
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
