import Foundation
import Observation
import MahamCore

/// Who may open and change the company's settings screens. The keys are the Flutter app's
/// and the server's (`companyRouter.ts`, `settingRouter.ts`): saving needs the view key as
/// well as the update key.
public enum CompanySettingsRules {
    public static let companyView = AccessRule.company(.key(.companySettingView))
    public static let companyUpdate = AccessRule.company(.all([.companySettingView, .companySettingUpdate]))
    public static let commonView = AccessRule.company(.key(.commonSettingView))
    public static let commonUpdate = AccessRule.company(.all([.commonSettingView, .commonSettingUpdate]))
    public static let selfieView = AccessRule.company(.key(.selfieReminderSettingView))
    public static let selfieUpdate = AccessRule.company(.all([.selfieReminderSettingView, .selfieReminderSettingUpdate]))

    /// Where a new logo is stored (Flutter `folderType`).
    public static let logoFolder = "logo"
    /// The logo is a single SVG file.
    public static let logoRules = FilePickRules(extensions: ["svg"], maxCount: 1, maxMegabytes: 30)
}

/// "Company Settings" (Flutter `CompanySettingsView` and `CompanySettingsCubit`): the
/// company's name, address, zip code, time zone and logo. The country, state and city come
/// from the server's lists; the time zone is shown, not chosen. Without the update key the
/// form is read only.
@MainActor
@Observable
public final class CompanySettingsModel {
    /// The fields, in screen order; `places` is the country, state and city.
    public enum Field: Sendable, Hashable {
        case name, address, places, zipCode, timezone
    }

    /// The rule of a text field once the user typed in it (`ExtraInput.dirty`).
    public nonisolated static let fieldRule = ExtraInputRule()

    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// Set by a tap on "Update" while a field is missing or wrong.
    public private(set) var check = FormCheck<Field>()
    public private(set) var address = EmployeeAddressState()
    public private(set) var timezone = ""
    /// The stored logo, until it is taken off.
    public private(set) var storedLogo: String?
    /// A logo picked now, stored when the form is saved.
    public private(set) var newLogo: PickedFile?

    private var storedName = ""
    private var storedZipCode = ""
    private var countries: [NationalityOption] = []
    /// Fields that show their message: every field once a record was read, as the Flutter
    /// form fills them as typed values, else those the user typed in.
    private var touched: Set<Field> = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let settings: any CompanySettingsRepository
    @ObservationIgnored private let places: any EmployeeRepository
    @ObservationIgnored private let profiles: any ProfileRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var generation = 0

    /// - Parameter places: reads a country's states and a state's cities.
    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        settings: any CompanySettingsRepository,
        places: any EmployeeRepository,
        profiles: any ProfileRepository,
        uploads: any UploadRepository
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.settings = settings
        self.places = places
        self.profiles = profiles
        self.uploads = uploads
    }

    public var canView: Bool { session.access.allows(CompanySettingsRules.companyView) }

    public var canUpdate: Bool { session.access.allows(CompanySettingsRules.companyUpdate) }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the settings, then the countries and the states and cities of the stored
    /// address, which is how its ids are found again.
    public func load() async {
        guard canView else { return }
        phase = .loading
        do {
            let loaded = try await settings.companySettings()
            populate(from: loaded)
            phase = .loaded
        } catch {
            phase = SettingsLoading.phase(after: error)
            if phase == .idle { hasStarted = false }
            return
        }
        do {
            countries = try await profiles.nationalities()
        } catch {
            TaskErrors.report(error, to: messages)
            return
        }
        await resolveAddressLists()
    }

    private func populate(from loaded: CompanySettings) {
        storedName = loaded.companyName ?? ""
        address = EmployeeAddressState()
        address.line = loaded.address?.fullAddress ?? ""
        address.countryName = loaded.address?.country ?? ""
        address.countryID = loaded.countryID
        address.stateName = loaded.address?.state ?? ""
        address.stateID = loaded.stateID
        address.cityName = loaded.address?.city ?? ""
        address.cityID = loaded.cityID
        storedZipCode = loaded.address?.zipCode ?? ""
        timezone = loaded.attendanceTimezone ?? ""
        let logo = loaded.logo?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        storedLogo = logo.isEmpty ? nil : logo
        newLogo = nil
        let isRecord = loaded.companyName != nil || loaded.address != nil
        touched = isRecord ? [.name, .address, .zipCode, .timezone] : []
    }

    /// The stored names are matched against the lists, as the Flutter cubit does.
    private func resolveAddressLists() async {
        guard address.hasCountry else { return }
        let wanted = address.countryName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if let match = countries.first(where: { ($0.name ?? "").lowercased() == wanted }) {
            address.countryID = match.id
        } else if let id = address.countryID, let match = countries.first(where: { $0.id == id }) {
            address.countryName = match.name ?? address.countryName
        }
        guard let countryID = address.countryID else { return }
        await loadStates(countryID: countryID, keepingSelection: true)
    }

    // MARK: Fields

    public var name: String {
        get { storedName }
        set {
            guard canUpdate else { return }
            storedName = newValue
            touched.insert(.name)
        }
    }

    public var addressLine: String {
        get { address.line }
        set {
            guard canUpdate else { return }
            address.line = newValue
            touched.insert(.address)
        }
    }

    public var zipCode: String {
        get { storedZipCode }
        set {
            guard canUpdate else { return }
            storedZipCode = newValue
            touched.insert(.zipCode)
        }
    }

    /// The company name's rule (Flutter `ExtraTextInput`): two characters as typed and a
    /// letter.
    nonisolated static func nameFailure(_ value: String) -> DisplayText? {
        switch InputValidator.requiredText(value) {
        case .required?: return .key(.errorExtraInputRequired)
        case .tooShort?: return .key(.minimum2CharacterRequired)
        case .noLetter?: return .key(.pleaseEnterAValidInput)
        case nil: return nil
        }
    }

    private func failure(_ field: Field) -> DisplayText? {
        switch field {
        case .name: return Self.nameFailure(storedName)
        case .address: return Self.fieldRule.error(for: address.line)
        case .zipCode: return Self.fieldRule.error(for: storedZipCode)
        case .timezone: return Self.fieldRule.error(for: timezone)
        case .places: return address.missingPlace
        }
    }

    /// The message under a field once it was typed in or "Update" was tapped; none while
    /// the form is read only, as the Flutter form ignores input then.
    public func error(for field: Field) -> DisplayText? {
        guard canUpdate else { return nil }
        return check.shows(failure(field), early: touched.contains(field))
    }

    /// Under the country, state and city once "Update" was tapped before they were chosen.
    public var placesError: DisplayText? { error(for: .places) }

    // MARK: Country, state and city

    public var countryChoices: [NationalityOption] {
        countries.filter { !$0.id.isEmpty }
    }

    /// Whether the user may pick the state: after the country.
    public var canChooseState: Bool { canUpdate && address.countryID != nil }

    public var canChooseCity: Bool {
        canUpdate && !address.stateName.isEmpty && address.states?.isEmpty == false
    }

    public func selectCountry(id: String) async {
        guard canUpdate, let country = countries.first(where: { $0.id == id }), address.countryID != id else { return }
        address.countryID = id
        address.countryName = country.name ?? ""
        address.stateID = nil
        address.stateName = ""
        address.cityID = nil
        address.cityName = ""
        address.states = nil
        address.cities = nil
        await loadStates(countryID: id, keepingSelection: false)
    }

    public func selectState(id: String) async {
        guard canUpdate, let state = address.states?.first(where: { $0.id == id }), address.stateID != id else { return }
        address.stateID = id
        address.stateName = state.name ?? ""
        address.cityID = nil
        address.cityName = ""
        address.cities = nil
        await loadCities(stateID: id, keepingSelection: false)
    }

    public func selectCity(id: String) {
        guard canUpdate, let city = address.cities?.first(where: { $0.id == id }) else { return }
        address.cityID = id
        address.cityName = city.name ?? ""
    }

    /// Reads a country's states; an answer for a country chosen before is dropped.
    private func loadStates(countryID: String, keepingSelection: Bool) async {
        generation += 1
        let current = generation
        do {
            let states = try await places.states(countryID: countryID)
            guard current == generation else { return }
            address.states = states
            if states.isEmpty {
                // "This country has no state", and so no city either.
                address.stateID = nil
                address.stateName = ""
                address.cityID = nil
                address.cityName = ""
            } else if keepingSelection {
                address.stateID = EmployeeAddressState.resolve(id: address.stateID, name: address.stateName, in: states)
                if let stateID = address.stateID {
                    await loadCities(stateID: stateID, keepingSelection: true)
                }
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    private func loadCities(stateID: String, keepingSelection: Bool) async {
        generation += 1
        let current = generation
        do {
            let cities = try await places.cities(stateID: stateID)
            guard current == generation else { return }
            address.cities = cities
            if cities.isEmpty {
                address.cityID = nil
                address.cityName = ""
            } else if keepingSelection {
                address.cityID = EmployeeAddressState.resolve(id: address.cityID, name: address.cityName, in: cities)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Logo

    public var hasLogo: Bool { storedLogo != nil || newLogo != nil }

    /// The stored logo as a file of the form, for its tile and viewer.
    public func storedLogoAttachment(configuration: AppConfiguration?) -> TaskAttachment? {
        storedLogo.map { TaskAttachment.make(id: "company-logo", reference: $0, name: nil, thumbnail: nil, configuration: configuration) }
    }

    public func addLogo(_ picked: [PickedFile]) {
        guard canUpdate, !hasLogo else { return }
        let outcome = CompanySettingsRules.logoRules.admit(picked, currentCount: 0)
        newLogo = outcome.accepted.first
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeStoredLogo() {
        guard canUpdate else { return }
        storedLogo = nil
    }

    public func removeNewLogo() {
        guard canUpdate else { return }
        newLogo = nil
    }

    // MARK: Saving

    /// Every field passes, and a country is chosen with a state and a city wherever the
    /// lists have any.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// "Update" is tappable: the form is read and may be changed, and nothing is being
    /// sent. An unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUpdate && phase == .loaded && !isSaving
    }

    private var invalidFields: [Field] {
        [Field.name, .address, .places, .zipCode, .timezone].filter { (field: Field) in failure(field) != nil }
    }

    /// What "Update" sends, given the logo to keep or the one stored just now. A state or
    /// city the lists do not have is left out, as the Flutter form leaves out "This
    /// country has no state".
    func draft(logo: String) -> CompanySettingsDraft {
        CompanySettingsDraft(
            companyName: InputValidator.dartTrimmed(storedName),
            address: InputValidator.dartTrimmed(address.line),
            country: address.countryName,
            countryID: address.countryID ?? "",
            state: address.stateName.isEmpty ? nil : address.stateName,
            stateID: address.resolvedStateID,
            city: address.cityName.isEmpty ? nil : address.cityName,
            cityID: address.resolvedCityID,
            zipCode: InputValidator.dartTrimmed(storedZipCode),
            attendanceTimezone: timezone,
            logo: logo
        )
    }

    /// Stores a new logo, then saves. On success the screen closes.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields) else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            var logo = storedLogo ?? ""
            if let newLogo {
                logo = try await uploads.upload(
                    newLogo.data,
                    fileName: newLogo.fileName,
                    contentType: newLogo.contentType,
                    folder: CompanySettingsRules.logoFolder
                ).key
            }
            try await settings.saveCompanySettings(draft(logo: logo))
            messages.showSuccess(.key(.companySettingsUpdatedSuccessfully))
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// How the settings screens end a failed first load.
enum SettingsLoading {
    /// The error state, or idle again when the screen went away mid-load.
    static func phase(after error: any Error) -> LoadPhase {
        if error is CancellationError || (error as? APIError) == .cancelled {
            return .idle
        }
        return .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
    }
}
