import Foundation
import Observation
import MahamCore

/// One number of the selfie reminder settings.
public enum SelfieReminderField: String, Sendable, Hashable, CaseIterable, Identifiable {
    case reminderCount
    case actionTimeout
    case warningUpload
    case resendCooldown

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .reminderCount: return .reminderCount
        case .actionTimeout: return .selfieActionTimeoutMinutes
        case .warningUpload: return .selfieWarningUploadMinutes
        case .resendCooldown: return .selfieResendCooldownMinutes
        }
    }

    public var note: LKey {
        switch self {
        case .reminderCount: return .reminderCountDesc
        case .actionTimeout: return .selfieActionTimeoutDesc
        case .warningUpload: return .selfieWarningUploadDesc
        case .resendCooldown: return .selfieResendCooldownDesc
        }
    }

    /// The company's limits (Flutter `SelfieReminderSettingsBloc`). A site's count has no
    /// upper limit there, only the minimum.
    public func rule(forSite: Bool) -> NumericInputRule {
        switch self {
        case .reminderCount: return NumericInputRule(minimum: 1, maximum: forSite ? nil : 20, countsMinutes: false)
        case .actionTimeout, .warningUpload: return NumericInputRule(minimum: 3, maximum: 120)
        case .resendCooldown: return NumericInputRule(minimum: 1, maximum: 1440)
        }
    }

    func number(in values: SelfieReminderValues) -> Int? {
        switch self {
        case .reminderCount: return values.reminderCount
        case .actionTimeout: return values.actionTimeoutMinutes
        case .warningUpload: return values.warningUploadMinutes
        case .resendCooldown: return values.resendCooldownMinutes
        }
    }

    func set(_ number: Int, in values: inout SelfieReminderValues) {
        switch self {
        case .reminderCount: values.reminderCount = number
        case .actionTimeout: values.actionTimeoutMinutes = number
        case .warningUpload: values.warningUploadMinutes = number
        case .resendCooldown: values.resendCooldownMinutes = number
        }
    }

    /// What an empty record starts with: 15 minutes to upload after the warning and 30
    /// between resends, else zero.
    var fallback: Int {
        switch self {
        case .warningUpload: return 15
        case .resendCooldown: return 30
        case .reminderCount, .actionTimeout: return 0
        }
    }
}

/// One site's own settings as the screen shows them.
public struct SelfieSiteOverrideRow: Sendable, Hashable, Identifiable {
    public let siteID: String
    /// The site's name, or nil when the site is not in the list ("Unknown Site").
    public let siteName: String?
    public let isEnabled: Bool

    public var id: String { siteID }
}

/// The parts of the selfie reminder settings, in screen order: where an unfinished "Save"
/// scrolls to.
public enum SelfieReminderFormPart: Sendable, Hashable {
    case company
    case site(String)
}

/// "Selfie Reminder Settings" (Flutter `SelfieReminderSettingsScreen`): whether employees
/// are asked for selfies during a shift, how often and how long they have, for the company
/// and for sites that differ from it. Without the update key the screen is read only.
@MainActor
@Observable
public final class SelfieReminderSettingsModel {
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// Counts the taps on "Save" while a number is out of range. The messages show from
    /// the start, so this only brings the first card with one into view and is felt.
    public private(set) var check = FormCheck<SelfieReminderFormPart>()
    public private(set) var isEnabled = false
    /// The overriding sites, in the order they were added.
    public private(set) var overrides: [SelfieReminderSiteOverride] = []

    private var companyTexts: [SelfieReminderField: String] = [:]
    /// What each site's fields hold as typed; the number is kept in `overrides`.
    private var siteTexts: [String: [SelfieReminderField: String]] = [:]
    private var sites: [SiteOption] = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let settings: any CompanySettingsRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        settings: any CompanySettingsRepository,
        directory: any DirectoryRepository
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.settings = settings
        self.directory = directory
    }

    public var canView: Bool { session.access.allows(CompanySettingsRules.selfieView) }

    public var canUpdate: Bool { session.access.allows(CompanySettingsRules.selfieUpdate) }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the settings and the sites together; either failing fails the screen, as in
    /// the Flutter bloc.
    public func load() async {
        guard canView else { return }
        phase = .loading
        do {
            async let configuration = settings.selfieReminderConfiguration()
            async let siteList = directory.sites()
            let (answer, found) = try await (configuration, siteList)
            sites = found.filter { !$0.id.isEmpty }
            isEnabled = answer.company.isEnabled
            for field in SelfieReminderField.allCases {
                companyTexts[field] = String(field.number(in: answer.company) ?? field.fallback)
            }
            overrides = answer.siteOverrides.map { override in
                var values = override.values
                values.warningUploadMinutes = values.warningUploadMinutes ?? SelfieReminderField.warningUpload.fallback
                values.resendCooldownMinutes = values.resendCooldownMinutes ?? SelfieReminderField.resendCooldown.fallback
                return SelfieReminderSiteOverride(siteID: override.siteID, values: values)
            }
            siteTexts = [:]
            for override in overrides {
                siteTexts[override.siteID] = Self.texts(of: override.values)
            }
            phase = .loaded
        } catch {
            phase = SettingsLoading.phase(after: error)
            if phase == .idle { hasStarted = false }
        }
    }

    private static func texts(of values: SelfieReminderValues) -> [SelfieReminderField: String] {
        var texts: [SelfieReminderField: String] = [:]
        for field in SelfieReminderField.allCases {
            texts[field] = field.number(in: values).map(String.init) ?? ""
        }
        return texts
    }

    // MARK: The company's settings

    public func setEnabled(_ isOn: Bool) {
        guard canUpdate else { return }
        isEnabled = isOn
    }

    public func companyValue(of field: SelfieReminderField) -> String {
        companyTexts[field] ?? ""
    }

    public func setCompanyValue(_ text: String, of field: SelfieReminderField) {
        guard canUpdate else { return }
        companyTexts[field] = InputFilter.digits(text)
    }

    /// The message under a company field, while reminders are on and the form can change.
    public func companyError(for field: SelfieReminderField) -> DisplayText? {
        guard canUpdate, isEnabled else { return nil }
        return field.rule(forSite: false).error(for: companyValue(of: field))
    }

    private var companyValues: SelfieReminderValues {
        var values = SelfieReminderValues(isEnabled: isEnabled)
        for field in SelfieReminderField.allCases {
            let text = InputValidator.dartTrimmed(companyValue(of: field))
            field.set(Int(text) ?? field.fallback, in: &values)
        }
        return values
    }

    // MARK: Sites

    /// The sites not overriding yet, for "Select Site".
    public var availableSites: [SiteOption] {
        let taken = Set(overrides.map(\.siteID))
        return sites.filter { !taken.contains($0.id) }
    }

    public var rows: [SelfieSiteOverrideRow] {
        overrides.map { override in
            let name = sites.first { $0.id == override.siteID }?.name
            return SelfieSiteOverrideRow(siteID: override.siteID, siteName: name, isEnabled: override.values.isEnabled)
        }
    }

    /// A new site starts from the company's settings as they stand.
    public func addOverride(siteID: String) {
        guard canUpdate, sites.contains(where: { $0.id == siteID }), !overrides.contains(where: { $0.siteID == siteID }) else {
            return
        }
        let values = companyValues
        overrides.append(SelfieReminderSiteOverride(siteID: siteID, values: values))
        siteTexts[siteID] = Self.texts(of: values)
    }

    /// Takes a site off after the user confirmed ("Delete Site Override").
    public func removeOverride(siteID: String) {
        guard canUpdate else { return }
        overrides.removeAll { $0.siteID == siteID }
        siteTexts[siteID] = nil
    }

    public func setSiteEnabled(_ isOn: Bool, siteID: String) {
        guard canUpdate, let index = overrides.firstIndex(where: { $0.siteID == siteID }) else { return }
        overrides[index].values.isEnabled = isOn
    }

    public func siteValue(of field: SelfieReminderField, siteID: String) -> String {
        siteTexts[siteID]?[field] ?? ""
    }

    /// A site's number follows its field at once; text that is not a number counts as
    /// zero, as the Flutter bloc reads it.
    public func setSiteValue(_ text: String, of field: SelfieReminderField, siteID: String) {
        guard canUpdate, let index = overrides.firstIndex(where: { $0.siteID == siteID }) else { return }
        let digits = InputFilter.digits(text)
        siteTexts[siteID, default: [:]][field] = digits
        field.set(Int(digits) ?? 0, in: &overrides[index].values)
    }

    /// The message under a site's field while its reminders are on. The count names only
    /// its minimum, as the Flutter screen does.
    public func siteError(for field: SelfieReminderField, siteID: String) -> DisplayText? {
        guard canUpdate, let override = overrides.first(where: { $0.siteID == siteID }), override.values.isEnabled else {
            return nil
        }
        let number = field.number(in: override.values) ?? 0
        let rule = field.rule(forSite: true)
        if let minimum = rule.minimum, number < minimum {
            return rule.message(for: .belowMinimum)
        }
        if let maximum = rule.maximum, number > maximum {
            return rule.message(for: .aboveMaximum)
        }
        return nil
    }

    // MARK: Saving

    /// Every number is in its range and the form may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidParts.isEmpty
    }

    /// "Save" is tappable: the settings are read and may be changed, and nothing is being
    /// sent.
    public var isSaveAvailable: Bool {
        canUpdate && phase == .loaded && !isSaving
    }

    private var invalidParts: [SelfieReminderFormPart] {
        let companyFails = isEnabled && SelfieReminderField.allCases.contains { (field: SelfieReminderField) in
            field.rule(forSite: false).failure(for: companyValue(of: field)) != nil
        }
        let failingSites = overrides.filter { (override: SelfieReminderSiteOverride) in
            SelfieReminderField.allCases.contains { (field: SelfieReminderField) in
                siteError(for: field, siteID: override.siteID) != nil
            }
        }
        return (companyFails ? [SelfieReminderFormPart.company] : [])
            + failingSites.map { (override: SelfieReminderSiteOverride) in SelfieReminderFormPart.site(override.siteID) }
    }

    var configuration: SelfieReminderConfiguration {
        SelfieReminderConfiguration(company: companyValues, siteOverrides: overrides)
    }

    /// Saves the company's settings and the sites'. On success the screen closes.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidParts) else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            try await settings.saveSelfieReminderConfiguration(configuration)
            messages.showSuccess(.key(.settingUpdatedSuccessfully))
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
