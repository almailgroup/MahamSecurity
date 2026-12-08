import Foundation
import Observation
import MahamCore

/// "Add Site Supervisor" and "Edit Site Supervisor" (Flutter `SiteSupervisorFormScreen`).
///
/// The form loads the countries, the sites and the leave policies made for supervisors,
/// and for a change the supervisor again. It cannot be saved while the company has no such
/// leave policy. Field rules are the server's, which are the employee form's; a field shows
/// its message once the user has changed it, and a tap on "Create" or "Update" before every
/// rule passes shows every message at once (`FormCheck`).
@MainActor
@Observable
public final class SiteSupervisorFormModel {
    /// The fields that can show a message, in the order of the screen, so that the first
    /// missing one is the one the form scrolls to.
    public enum Field: String, Sendable, Hashable, CaseIterable {
        case name
        case email
        case mobile
        case password
        case gender
        case dateOfBirth
        case height
        case weight
        case address
        /// The permanent address's country, state and city.
        case places
        case nationality
        case sites
        case leavePolicy
        case supervisorNumber
        case joinDate
        case passportNumber
        case passportExpiry
        case civilID
        case civilIDExpiry
        case drivingLicence
        case qualification
        case experience
        case notes
    }

    /// The genders to choose from, in the Flutter order.
    public nonisolated static let genders: [Gender] = [.male, .female, .other]

    public let arguments: SiteSupervisorFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    public private(set) var isCheckingPolicy = false
    /// The lists the prerequisites are judged on have been read.
    public private(set) var hasLoadedOptions = false
    /// The change of leave policy waiting for its confirmation.
    public private(set) var policyChange: EmployeeLeavePolicyChangeModel?

    public private(set) var countries: [NationalityOption] = []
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
    public private(set) var nationalityID: String?
    public private(set) var siteIDs: Set<String> = []
    /// The sites the supervisor had when the form opened; empty for a new supervisor.
    public private(set) var assignedSiteIDs: Set<String> = []
    public private(set) var leavePolicyID: String?
    public private(set) var weekOffDays: Set<Int> = []
    public private(set) var storedDocuments: [TaskDocument] = []
    public private(set) var newFiles: [PickedFile] = []
    /// The picture chosen now; it is stored when the form is saved.
    public private(set) var pickedPhoto: Data?
    /// The stored picture of the supervisor being changed.
    public private(set) var photoPath: String?

    private var storedName = ""
    private var storedEmail = ""
    private var storedMobile = ""
    private var storedPassword = ""
    private var storedHeight = ""
    private var storedWeight = ""
    private var storedNumber = ""
    private var storedNotes = ""
    private var storedCivilID = ""
    private var storedPassport = ""
    private var storedLicence = ""
    private var storedQualification = ""
    private var storedExperience = ""
    private var edited: Set<Field> = []
    public private(set) var check = FormCheck<Field>()

    @ObservationIgnored var removedDocumentIDs: [String] = []
    /// The policy the supervisor has, kept for the list when the server no longer offers it.
    @ObservationIgnored private var assignedPolicy: LeavePolicyOption?
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var permanentGeneration = 0
    @ObservationIgnored private var presentGeneration = 0
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let supervisors: any SiteSupervisorRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let profiles: any ProfileRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let changes: EmployeeChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    /// - Parameter employees: reads the states, cities and sites, and moves a supervisor to
    ///   another leave policy; those endpoints serve supervisors as well.
    public init(
        arguments: SiteSupervisorFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        supervisors: any SiteSupervisorRepository,
        employees: any EmployeeRepository,
        profiles: any ProfileRepository,
        uploads: any UploadRepository,
        changes: EmployeeChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.supervisors = supervisors
        self.employees = employees
        self.profiles = profiles
        self.uploads = uploads
        self.changes = changes
        self.timekeeper = timekeeper
        if !arguments.isEditing {
            joinDate = Prefill.today(session.companyClock(now: timekeeper.now))
        }
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    public var supervisorID: String? {
        if case .edit(let id) = arguments { return id }
        return nil
    }

    public var canUse: Bool {
        SiteSupervisorRules.canUseForm(session.access, isEditing: isEditing)
    }

    public var title: LKey { isEditing ? .editSiteSupervisor : .addSiteSupervisor }

    public var saveTitle: LKey { isEditing ? .update : .create }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var calendar: Calendar { clock.calendar }

    // MARK: Date ranges

    /// Born in 1950 or later and eighteen by today.
    public var birthRange: ClosedRange<Date> {
        let today = calendar.startOfDay(for: clock.now())
        let youngest = calendar.date(byAdding: .year, value: -18, to: today) ?? today
        return EmployeeFormModel.range(from: firstPickableDay, to: youngest, including: dateOfBirth)
    }

    /// From 1950 to the last day of the fifth year from now: a join date may lie ahead.
    public var joinRange: ClosedRange<Date> {
        let year = calendar.component(.year, from: clock.now())
        let last = calendar.date(from: DateComponents(year: year + 5, month: 12, day: 31)) ?? clock.now()
        return EmployeeFormModel.range(from: firstPickableDay, to: last, including: joinDate)
    }

    /// From today to twenty years ahead; a stored date that has passed stays in the range.
    public func expiryRange(including date: Date?) -> ClosedRange<Date> {
        let today = calendar.startOfDay(for: clock.now())
        let last = calendar.date(byAdding: .year, value: 20, to: today) ?? today
        return EmployeeFormModel.range(from: today, to: last, including: date)
    }

    /// Where an empty date field starts: the latest birthday allowed, today otherwise.
    public func suggestedDate(in range: ClosedRange<Date>, isBirthday: Bool) -> Date {
        if isBirthday { return range.upperBound }
        return min(max(clock.now(), range.lowerBound), range.upperBound)
    }

    private var firstPickableDay: Date {
        calendar.date(from: DateComponents(year: 1950, month: 1, day: 1)) ?? clock.now()
    }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// The first load, and the retry of a change whose supervisor could not be read.
    public func load() async {
        guard canUse else { return }
        phase = .loading
        countries = (try? await profiles.nationalities()) ?? []
        if let supervisorID {
            do {
                populate(from: try await supervisors.supervisor(id: supervisorID))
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
        await resolveAddressLists()
        await presetHomeCountry()
    }

    /// A new supervisor's address starts in Kuwait; a country already chosen stays.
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
            sites = try await employees.sites()
            var policies = try await supervisors.siteLeavePolicies()
            // The policy the supervisor has stays choosable (Flutter `_withAssignedLeavePolicy`).
            if let assignedPolicy, !policies.contains(where: { $0.id == assignedPolicy.id }) {
                policies.insert(assignedPolicy, at: 0)
            }
            leavePolicies = policies
            hasLoadedOptions = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Fills the form from the supervisor being changed.
    private func populate(from record: SiteSupervisorRecord) {
        let profile = record.profile
        let clock = self.clock
        storedName = record.name ?? ""
        storedEmail = record.email ?? ""
        let mobile = EditProfileModel.splitMobile(record.mobile ?? "")
        mobileCountry = mobile.country
        storedMobile = mobile.number
        gender = profile.flatMap { Self.genders.contains($0.gender) ? $0.gender : nil }
        dateOfBirth = profile?.dateOfBirth.map { clock.calendar.startOfDay(for: $0) }
        joinDate = profile?.joinDate
        storedHeight = profile?.height ?? ""
        storedWeight = profile?.weight ?? ""
        storedNumber = profile?.supervisorNumber ?? ""
        storedNotes = profile?.notes ?? ""
        nationalityID = profile?.nationalityID
        siteIDs = Set(record.siteIDs)
        assignedSiteIDs = Set(record.siteIDs)
        leavePolicyID = record.leavePolicyID
        if let id = record.leavePolicyID {
            assignedPolicy = record.leavePolicy?.id == id ? record.leavePolicy : LeavePolicyOption(id: id)
        }
        weekOffDays = Set((profile?.weekOffDays ?? []).map { $0 == 7 ? 0 : $0 }.filter { (0...6).contains($0) })
        storedCivilID = profile?.civilID ?? ""
        civilIDExpiry = profile?.civilIDExpiryDate
        storedPassport = (profile?.passportNumber ?? "").uppercased()
        passportExpiry = profile?.passportExpiryDate
        storedLicence = (profile?.drivingLicence ?? "").uppercased()
        drivingLicenceExpiry = profile?.drivingLicenceExpiryDate
        storedQualification = profile?.qualification ?? ""
        storedExperience = profile?.experience.map(EditProfileModel.wholeText) ?? ""
        storedDocuments = record.documents
        photoPath = EmployeeText.filled(record.profileImage)

        var permanent = EmployeeAddressState()
        permanent.line = record.address?.fullAddress ?? ""
        permanent.countryName = record.address?.country ?? ""
        permanent.countryID = record.countryID
        permanent.stateName = record.address?.state ?? ""
        permanent.stateID = record.stateID
        permanent.cityName = record.address?.city ?? ""
        permanent.cityID = record.cityID
        self.permanent = permanent

        var present = EmployeeAddressState()
        present.line = profile?.presentAddress?.fullAddress ?? ""
        present.countryName = profile?.presentAddress?.country ?? ""
        present.countryID = profile?.presentAddressCountryID
        present.stateName = profile?.presentAddress?.state ?? ""
        present.stateID = profile?.presentAddressStateID
        present.cityName = profile?.presentAddress?.city ?? ""
        present.cityID = profile?.presentAddressCityID
        storedPresent = present
        sameAsPermanent = profile?.isPresentSameAsPermanent ?? permanent.isSameAddress(as: present)
    }

    /// Reads the states and cities of the addresses a change opened with.
    private func resolveAddressLists() async {
        for kind in [EmployeeAddressKind.permanent, .present] {
            if kind == .present, sameAsPermanent { continue }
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

    /// Letters, digits and hyphens, at most thirty.
    public var supervisorNumber: String {
        get { storedNumber }
        set { storedNumber = EmployeeRules.employeeNumberInput(newValue); edited.insert(.supervisorNumber) }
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
        guard Self.genders.contains(gender) else { return }
        self.gender = gender
    }

    public func setDateOfBirth(_ date: Date?) {
        dateOfBirth = date
    }

    public func setJoinDate(_ date: Date?) {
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

    public func selectNationality(id: String) {
        guard countries.contains(where: { $0.id == id }) else { return }
        nationalityID = id
    }

    /// Adds or takes out one of the offered sites; an inactive site can only be taken out.
    public func toggleSite(id: String) {
        guard canToggleSite(id: id) else { return }
        if siteIDs.contains(id) {
            siteIDs.remove(id)
        } else {
            siteIDs.insert(id)
        }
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

    /// The checklist: the active sites and the inactive sites the supervisor already has,
    /// all from the company's site list.
    public var offeredSites: [EmployeeSiteOption] {
        SiteSupervisorRules.offeredSites(sites, assigned: assignedSiteIDs)
    }

    /// Whether the site's row answers a tap; an inactive site that was let go stays shown
    /// but cannot be ticked again.
    public func canToggleSite(id: String) -> Bool {
        guard let site = offeredSites.first(where: { $0.id == id }) else { return false }
        return SiteSupervisorRules.canToggleSite(site, isChosen: siteIDs.contains(id), assigned: assignedSiteIDs)
    }

    /// The chosen sites that are sent, in the list's order.
    public var chosenSites: [EmployeeSiteOption] {
        offeredSites.filter { siteIDs.contains($0.id) }
    }

    /// "North Gate, Harbour", for the field.
    public var sitesTitle: String? {
        let names = chosenSites.compactMap { EmployeeText.filled($0.name) }
        return names.isEmpty ? nil : names.joined(separator: ", ")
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

    /// A picture from the library, stored when the form is saved. The Flutter form takes
    /// any picture; the server does not look for a face in a supervisor's.
    public func choosePhoto(_ data: Data) {
        guard !isSaving else { return }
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

    /// Takes a stored file out; it is deleted when the supervisor is saved.
    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        let document = storedDocuments.remove(at: index)
        if let id = document.id {
            removedDocumentIDs.append(id)
        }
    }

    // MARK: Leave policy

    /// A new supervisor simply takes the policy. A change first asks the server whether
    /// the policy may change, shows what it would do, and moves the supervisor once
    /// confirmed, as the employee form does.
    public func selectLeavePolicy(id: String) async {
        guard let policy = leavePolicies.first(where: { $0.id == id }) else { return }
        guard let supervisorID else {
            leavePolicyID = id
            return
        }
        guard id != leavePolicyID, !isCheckingPolicy, policyChange == nil else { return }
        isCheckingPolicy = true
        defer { isCheckingPolicy = false }
        do {
            let check = try await employees.leavePolicyChangeCheck(employeeID: supervisorID)
            guard check.canChange else {
                messages.show(.key(.cannotChangeLeavePolicy), kind: .error)
                return
            }
            let preview = try await employees.previewLeavePolicyChange(employeeID: supervisorID, policyID: id)
            policyChange = EmployeeLeavePolicyChangeModel(
                employeeID: supervisorID,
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
            assignedPolicy = change.policy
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
        case .gender: return gender == nil ? .key(.selectGender) : nil
        case .dateOfBirth: return dateOfBirth == nil ? .key(.pleaseSelectDate) : nil
        case .height: return ProfileRules.measureIsValid(storedHeight, maximum: 300) ? nil : .key(.heightFormat)
        case .weight: return ProfileRules.measureIsValid(storedWeight, maximum: 500) ? nil : .key(.weightFormat)
        case .address: return EmployeeRules.addressError(permanent.line)
        case .places: return permanent.missingPlace
        case .nationality: return nationalityID == nil ? .key(.selectNationality) : nil
        case .sites: return chosenSites.isEmpty ? .key(.selectAtLeastOneSite) : nil
        case .leavePolicy: return leavePolicyID == nil ? .key(.errorExtraInputRequired) : nil
        case .supervisorNumber: return EmployeeRules.employeeNumberError(storedNumber, isRequired: false)
        case .joinDate: return joinDate == nil ? .key(.pleaseSelectDate) : nil
        case .passportNumber: return ProfileRules.passportError(storedPassport)
        case .passportExpiry:
            return EmployeeFormModel.expiryRequired(number: storedPassport, expiry: passportExpiry, key: .passportExpiryRequired)
        case .civilID: return ProfileRules.civilIDError(storedCivilID)
        case .civilIDExpiry:
            return EmployeeFormModel.expiryRequired(number: storedCivilID, expiry: civilIDExpiry, key: .civilIdExpiryRequired)
        case .drivingLicence: return ProfileRules.drivingLicenceError(storedLicence)
        case .qualification: return ProfileRules.qualificationError(storedQualification)
        case .experience: return ProfileRules.experienceError(storedExperience)
        case .notes: return EmployeeRules.notesError(storedNotes)
        }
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

    public var requiresPassportExpiry: Bool { !InputValidator.dartTrimmed(storedPassport).isEmpty }

    public var requiresCivilIDExpiry: Bool { !InputValidator.dartTrimmed(storedCivilID).isEmpty }

    // MARK: Prerequisites

    /// The company must add a leave policy for supervisors first (Flutter
    /// `_SiteSupervisorPrerequisiteBanner`). Empty until the lists were read.
    public var missingPrerequisites: [LKey] {
        guard hasLoadedOptions, leavePolicies.isEmpty else { return [] }
        return [.guardPrerequisiteAddLeavePolicy]
    }

    public var prerequisiteIntro: LKey {
        isEditing ? .siteSupervisorPrerequisiteBannerIntroEdit : .siteSupervisorPrerequisiteBannerIntro
    }

    public var prerequisiteFooter: LKey {
        isEditing ? .siteSupervisorPrerequisiteBannerFooterEdit : .siteSupervisorPrerequisiteBannerFooter
    }

    // MARK: Validity

    /// Every rule passes and every required choice is made.
    public var isValid: Bool { invalidFields.isEmpty }

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && isValid
    }

    /// The button is tappable: the lists are read, the company has a leave policy for
    /// supervisors (the banner says so otherwise) and nothing is being sent or checked. An
    /// unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && phase == .loaded && !isSaving && !isCheckingPolicy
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

    // MARK: Saving

    func dayText(_ date: Date?) -> String? {
        date.map(clock.dayText)
    }

    /// `+965 55512345`, or empty without a number.
    var fullMobile: String {
        storedMobile.isEmpty ? "" : "+\(mobileCountry.dialCode) \(storedMobile)"
    }

    /// The request, with the files and the picture already stored.
    func makeDraft(documents: [TaskFileUpload], photoPath: String?) -> SiteSupervisorDraft {
        let present = self.present
        let countryID = permanent.countryID
            ?? countries.first { ($0.name ?? "").lowercased() == permanent.countryName.lowercased() }?.id
            ?? ""
        let presentCountryID = present.countryID
            ?? countries.first { !present.countryName.isEmpty && ($0.name ?? "").lowercased() == present.countryName.lowercased() }?.id
            ?? ""
        let permanentStateID = permanent.resolvedStateID
        let permanentCityID = permanent.resolvedCityID
        let number = storedNumber.trimmingCharacters(in: .whitespacesAndNewlines)
        let qualification = storedQualification.trimmingCharacters(in: .whitespacesAndNewlines)
        let licence = storedLicence.trimmingCharacters(in: .whitespacesAndNewlines)
        let notes = storedNotes.trimmingCharacters(in: .whitespacesAndNewlines)
        return SiteSupervisorDraft(
            name: storedName.trimmingCharacters(in: .whitespacesAndNewlines),
            email: storedEmail.trimmingCharacters(in: .whitespacesAndNewlines),
            mobile: fullMobile,
            password: isEditing ? nil : storedPassword,
            supervisorNumber: number.isEmpty ? nil : number,
            gender: gender ?? .male,
            dateOfBirth: dayText(dateOfBirth) ?? "",
            height: storedHeight.isEmpty ? nil : storedHeight,
            weight: storedWeight.isEmpty ? nil : storedWeight,
            joinDate: dayText(joinDate) ?? "",
            address: permanent.line.trimmingCharacters(in: .whitespacesAndNewlines),
            country: permanent.countryName,
            // A state or city goes by name only when it is one of the lists'.
            state: permanentStateID == nil ? nil : permanent.stateName,
            city: permanentCityID == nil ? nil : permanent.cityName,
            countryID: countryID,
            stateID: permanentStateID,
            cityID: permanentCityID,
            notes: notes.isEmpty ? nil : notes,
            profileImage: photoPath ?? self.photoPath,
            nationalityID: nationalityID ?? "",
            civilID: storedCivilID.isEmpty ? nil : storedCivilID,
            civilIDExpiry: storedCivilID.isEmpty ? nil : dayText(civilIDExpiry),
            passportNumber: storedPassport.isEmpty ? nil : storedPassport,
            passportExpiry: storedPassport.isEmpty ? nil : dayText(passportExpiry),
            drivingLicence: licence.isEmpty ? nil : licence,
            drivingLicenceExpiry: licence.isEmpty ? nil : dayText(drivingLicenceExpiry),
            presentAddress: EmployeePresentAddress(
                fullAddress: present.line.trimmingCharacters(in: .whitespacesAndNewlines),
                country: present.countryName.trimmingCharacters(in: .whitespacesAndNewlines),
                state: present.stateName.trimmingCharacters(in: .whitespacesAndNewlines),
                city: present.cityName.trimmingCharacters(in: .whitespacesAndNewlines),
                countryID: presentCountryID,
                stateID: present.resolvedStateID,
                cityID: present.resolvedCityID
            ),
            isPresentSameAsPermanent: sameAsPermanent,
            qualification: qualification.isEmpty ? nil : qualification,
            experience: Int(storedExperience),
            siteIDs: SiteSupervisorRules.sentSiteIDs(offeredSites, chosen: siteIDs),
            leavePolicyID: leavePolicyID ?? "",
            weekOffDays: weekOffDays.sorted(),
            newDocuments: documents,
            removedDocumentIDs: removedDocumentIDs
        )
    }

    /// Stores the new files and the new picture, then saves the supervisor.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields) else { return }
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
            if let supervisorID {
                try await supervisors.updateSupervisor(id: supervisorID, draft)
                messages.showSuccess(.key(.siteSupervisorUpdatedSuccessfully))
            } else {
                try await supervisors.createSupervisor(draft)
                messages.showSuccess(.key(.siteSupervisorCreatedSuccessfully))
            }
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
