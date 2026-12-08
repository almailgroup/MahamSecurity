import Foundation
import Observation
import MahamCore

/// A position chosen on the map, with the address it is shown under.
public struct SiteLocationChoice: Sendable, Hashable {
    public var fullAddress: String
    public var latitude: Double
    public var longitude: Double
    /// The pin's country in English, as the server's country list names it; empty when
    /// unknown. The form fills an empty country with it.
    public var country: String

    public init(fullAddress: String, latitude: Double, longitude: Double, country: String = "") {
        self.fullAddress = fullAddress
        self.latitude = latitude
        self.longitude = longitude
        self.country = country
    }

    public var position: DevicePosition {
        DevicePosition(latitude: latitude, longitude: longitude)
    }

    /// Whether `fullAddress` is an address, not the coordinates shown for a position whose
    /// address is not known.
    public var hasAddress: Bool {
        let text = fullAddress.trimmingCharacters(in: .whitespacesAndNewlines)
        return !text.isEmpty && text != SiteLocationPickerModel.coordinatesText(position)
    }
}

/// "Add Site" and "Edit Site" (Flutter `AddSiteView` and `AddSiteCubit`).
///
/// The form loads the countries; a change starts from the list's row, as the Flutter form
/// does, and finds the country, state and city again by name. The position is chosen on a
/// map, which also fills an empty address and country. A field shows its message once the
/// user has changed it, and "Create" or "Update" stays disabled until every rule passes. A
/// new site's address starts in Kuwait.
@MainActor
@Observable
public final class SiteFormModel {
    /// The fields that can show a message, in screen order. `places` is the country,
    /// state and city; `location` the position on the map.
    public enum Field: String, Sendable, Hashable, CaseIterable {
        case location
        case name
        case email
        case mobile
        case password
        case address
        case places
        case radius
    }

    public let arguments: SiteFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// Set by a tap on "Create" or "Save" while a field is missing or wrong.
    public private(set) var check = FormCheck<Field>()
    public private(set) var countries: [NationalityOption] = []
    public private(set) var address = EmployeeAddressState()
    public private(set) var mobileCountry: Country = .kuwait
    public private(set) var location: SiteLocationChoice?

    private var storedName = ""
    private var storedEmail = ""
    private var storedMobile = ""
    private var storedPassword = ""
    private var storedRadius = ""
    private var edited: Set<Field> = []

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var generation = 0
    /// The country was put there by the form (Kuwait, or the pin's), not chosen by the
    /// person, so the pin may still change it.
    @ObservationIgnored private var isCountryFilledIn = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let sites: any SiteRepository
    @ObservationIgnored private let places: any EmployeeRepository
    @ObservationIgnored private let profiles: any ProfileRepository
    @ObservationIgnored private let changes: EmployeeChangeLog

    /// - Parameter places: reads a country's states and a state's cities.
    public init(
        arguments: SiteFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        sites: any SiteRepository,
        places: any EmployeeRepository,
        profiles: any ProfileRepository,
        changes: EmployeeChangeLog
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.sites = sites
        self.places = places
        self.profiles = profiles
        self.changes = changes
        if case .edit(let site) = arguments {
            populate(from: site)
        }
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    public var siteID: String? {
        if case .edit(let site) = arguments { return site.id }
        return nil
    }

    public var canUse: Bool {
        session.access.allows(isEditing ? SiteRules.update : SiteRules.addForm)
    }

    public var title: LKey { isEditing ? .editSite : .addSite }

    public var saveTitle: LKey { isEditing ? .update : .create }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the countries, then the states and cities of the address a change opened with.
    public func load() async {
        guard canUse else { return }
        if countries.isEmpty { phase = .loading }
        do {
            countries = try await profiles.nationalities()
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
            return
        }
        phase = .loaded
        await resolveAddressLists()
        await presetHomeCountry()
    }

    /// A new site's address starts in Kuwait; a country already chosen stays.
    private func presetHomeCountry() async {
        guard !isEditing, !address.hasCountry, let home = Prefill.homeCountry(in: countryChoices) else { return }
        await changeCountry(id: home.id)
        isCountryFilledIn = true
    }

    /// Fills the form from the list's row (Flutter `AddSiteArgs`).
    private func populate(from site: Site) {
        storedName = site.name ?? ""
        storedEmail = site.email ?? ""
        let mobile = EditProfileModel.splitMobile(site.mobile ?? "")
        mobileCountry = mobile.country
        storedMobile = mobile.number
        var block = EmployeeAddressState()
        block.line = site.address?.fullAddress ?? ""
        block.countryName = site.address?.country ?? ""
        block.countryID = site.countryID
        block.stateName = site.address?.state ?? ""
        block.stateID = site.stateID
        block.cityName = site.address?.city ?? ""
        block.cityID = site.cityID
        address = block
        if let position = site.position {
            location = SiteLocationChoice(
                fullAddress: EmployeeText.filled(site.address?.displayAddress) ?? "",
                latitude: position.latitude,
                longitude: position.longitude
            )
        }
        storedRadius = site.allowedRadius.map(SiteRules.radiusText) ?? ""
    }

    /// The list sends the names only; the country is found by name, as the Flutter form
    /// does, and the state and city once their lists are read.
    private func resolveAddressLists() async {
        guard address.hasCountry else { return }
        if address.countryID == nil {
            let wanted = address.countryName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            address.countryID = countries.first { ($0.name ?? "").lowercased() == wanted }?.id
        }
        guard let countryID = address.countryID else { return }
        await loadStates(countryID: countryID, keepingSelection: true)
    }

    // MARK: Text fields

    /// At most fifty characters, the server's limit.
    public var name: String {
        get { storedName }
        set { storedName = String(newValue.prefix(SiteRules.nameLimit)); edited.insert(.name) }
    }

    public var email: String {
        get { storedEmail }
        set { storedEmail = String(newValue.prefix(SiteRules.emailLimit)); edited.insert(.email) }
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

    public var addressLine: String {
        get { address.line }
        set { address.line = String(newValue.prefix(EmployeeRules.addressLimit)); edited.insert(.address) }
    }

    /// Kilometres: digits and a point.
    public var radius: String {
        get { storedRadius }
        set { storedRadius = SiteRules.radiusInput(newValue); edited.insert(.radius) }
    }

    // MARK: Country, state and city

    /// The countries an address is chosen from.
    public var countryChoices: [NationalityOption] {
        countries.filter { EmployeeText.filled($0.name) != nil }
    }

    /// Whether the user may pick the state: after the country.
    public var canChooseState: Bool { address.countryID != nil }

    public var canChooseCity: Bool {
        !address.stateName.isEmpty && address.states?.isEmpty == false
    }

    public func selectCountry(id: String) async {
        isCountryFilledIn = false
        await changeCountry(id: id)
    }

    private func changeCountry(id: String) async {
        guard let country = countries.first(where: { $0.id == id }), address.countryID != id else { return }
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
        guard let state = address.states?.first(where: { $0.id == id }), address.stateID != id else { return }
        address.stateID = id
        address.stateName = state.name ?? ""
        address.cityID = nil
        address.cityName = ""
        address.cities = nil
        await loadCities(stateID: id, keepingSelection: false)
    }

    public func selectCity(id: String) {
        guard let city = address.cities?.first(where: { $0.id == id }) else { return }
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
            if keepingSelection {
                address.stateID = EmployeeAddressState.resolve(id: address.stateID, name: address.stateName, in: states)
            }
            if keepingSelection, let stateID = address.stateID {
                await loadCities(stateID: stateID, keepingSelection: true)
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
            if keepingSelection {
                address.cityID = EmployeeAddressState.resolve(id: address.cityID, name: address.cityName, in: cities)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Position

    /// The position chosen on the map. The pin also fills what the person has not given:
    /// an empty address line with the pin's address, and the country with the pin's when
    /// it is empty or was put there by the form and no state is chosen yet.
    public func setLocation(_ choice: SiteLocationChoice) async {
        location = choice
        if address.line.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, choice.hasAddress {
            addressLine = choice.fullAddress.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        let wanted = choice.country.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !wanted.isEmpty,
              !address.hasCountry || (isCountryFilledIn && address.stateID == nil),
              let match = countryChoices.first(where: { ($0.name ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == wanted })
        else { return }
        await changeCountry(id: match.id)
        isCountryFilledIn = true
    }

    // MARK: Messages

    /// The message under a field, once the user has changed it or tapped the button.
    public func error(for field: Field) -> DisplayText? {
        check.shows(failure(of: field), early: edited.contains(field))
    }

    /// Under the country, state and city once the button was tapped before they were
    /// chosen.
    public var placesError: DisplayText? { error(for: .places) }

    func failure(of field: Field) -> DisplayText? {
        switch field {
        case .name: return SiteRules.nameError(storedName)
        case .email: return SiteRules.emailError(storedEmail)
        case .mobile: return SiteRules.mobileError(storedMobile, country: mobileCountry)
        case .password: return isEditing ? nil : EmployeeRules.passwordFailure(storedPassword)?.displayText
        case .address: return EmployeeRules.addressError(address.line)
        case .radius: return SiteRules.radiusError(storedRadius)
        case .places: return address.missingPlace
        case .location: return location == nil ? .key(.pleaseSelectLocation) : nil
        }
    }

    // MARK: Validity

    /// Every rule passes, the country, state and city are chosen, and so is the position.
    public var isValid: Bool { invalidFields.isEmpty }

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && isValid
    }

    /// The button is tappable: the lists are read and nothing is being sent. An
    /// unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && phase == .loaded && !isSaving
    }

    private var invalidFields: [Field] {
        Field.allCases.filter { (field: Field) in failure(of: field) != nil }
    }

    /// `+965 55512345`.
    var fullMobile: String {
        "+\(mobileCountry.dialCode) \(storedMobile)"
    }

    /// The request (Flutter `AddSiteRequest`).
    func makeDraft() -> SiteDraft? {
        guard let location, let radius = Double(InputValidator.dartTrimmed(storedRadius)) else { return nil }
        let stateID = address.resolvedStateID
        let cityID = address.resolvedCityID
        let countryID = address.countryID
            ?? countries.first { ($0.name ?? "").lowercased() == address.countryName.lowercased() }?.id
            ?? ""
        return SiteDraft(
            name: storedName.trimmingCharacters(in: .whitespacesAndNewlines),
            email: storedEmail.trimmingCharacters(in: .whitespacesAndNewlines),
            mobile: fullMobile,
            password: isEditing ? nil : storedPassword,
            address: address.line.trimmingCharacters(in: .whitespacesAndNewlines),
            country: address.countryName,
            // A state or city goes by name only when it is one of the lists'.
            state: stateID == nil ? nil : address.stateName,
            city: cityID == nil ? nil : address.cityName,
            countryID: countryID,
            stateID: stateID,
            cityID: cityID,
            latitude: location.latitude,
            longitude: location.longitude,
            displayAddress: location.fullAddress,
            allowedRadius: radius
        )
    }

    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields), let draft = makeDraft() else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            if let siteID {
                try await sites.updateSite(id: siteID, draft)
                messages.showSuccess(.key(.siteEditedSuccessfully))
            } else {
                try await sites.createSite(draft)
                messages.showSuccess(.key(.siteCreatedSuccessfully))
            }
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
