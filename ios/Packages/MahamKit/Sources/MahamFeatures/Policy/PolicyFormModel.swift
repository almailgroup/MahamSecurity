import Foundation
import Observation
import MahamCore

/// One choice of the "Roles" field: "All", or one role of the platform.
public struct PolicyRoleOption: Sendable, Hashable, Identifiable {
    public let id: String
    /// Nil for "All", whose name is translated.
    public let name: String?

    public var isAll: Bool { id == PolicyFormModel.allRolesID }
}

/// The parts of a policy that can be missing, in the order of the screen.
public enum PolicyFormField: Sendable, Hashable, CaseIterable {
    case roles
    /// The title and the text of the language on show.
    case content
}

/// Adding a policy, or editing one: the template it is made from, who sees it, the roles of
/// a policy for the company's staff, and a title and a rich text in each of the four
/// languages, all of which are required.
@MainActor
@Observable
public final class PolicyFormModel {
    /// What stands for every role (`roleCodes: ["all"]`).
    public nonisolated static let allRolesID = "all"

    /// The language tabs of the form, in the Flutter app's order.
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]

    /// The rules of a title and of a description once the user has typed in them.
    public nonisolated static let titleRule = ExtraInputRule(minLength: 5, maxLength: 150, requiresLetter: true)
    public nonisolated static let descriptionRule = ExtraInputRule(minLength: 15, maxLength: 5000, requiresLetter: true)

    /// The policy being edited; nil for a new one.
    public let policy: Policy?

    /// The language whose title and text are shown.
    public var language: AppLanguage = .english

    public private(set) var templates: [PolicyTemplate] = []
    public private(set) var isLoadingTemplates = false
    public private(set) var selectedTemplate: PolicyTemplate?
    public private(set) var roles: [PolicyRole] = []
    public private(set) var isLoadingRoles = false
    public private(set) var audience: PolicyAudience
    public private(set) var selectedRoleIDs: [String]
    public private(set) var isSaving = false
    /// Set by the first "Save": from then on every field shows what is wrong with it.
    public private(set) var check = FormCheck<PolicyFormField>()
    /// Raised when the form replaces a description by itself, so that the editor shows it.
    public private(set) var descriptionRevision = 0

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let policies: any PolicyRepository
    @ObservationIgnored private let changes: PolicyChangeLog

    private var templateID: String
    private var roleCodes: [String]
    private var titles: [AppLanguage: String] = [:]
    private var descriptions: [AppLanguage: RichTextDocument] = [:]
    private var editedTitles: Set<AppLanguage> = []
    private var editedDescriptions: Set<AppLanguage> = []
    /// The HTML each language was loaded with. It is sent back unchanged for a language
    /// whose text was not touched, so that formatting the app cannot show is not lost.
    @ObservationIgnored private var originalDescriptions: [AppLanguage: String] = [:]
    @ObservationIgnored private var hasStarted = false

    public init(
        policy: Policy?,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        policies: any PolicyRepository,
        changes: PolicyChangeLog
    ) {
        self.policy = policy
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.policies = policies
        self.changes = changes
        audience = policy.map { PolicyAudience(targetType: $0.targetType) ?? .company } ?? .company
        let codes = policy?.roleCodes ?? []
        roleCodes = codes
        selectedRoleIDs = codes.contains { $0.lowercased() == Self.allRolesID } ? [Self.allRolesID] : []
        templateID = policy?.template?.id ?? ""
        selectedTemplate = policy?.template
        if let policy {
            for language in Self.languages {
                let code = language.code
                titles[language] = policy.title.storedText(for: code)
                    ?? (language == .english ? policy.title.text(for: code) : "")
                let html = policy.details.storedText(for: code)
                    ?? (language == .english ? policy.details.text(for: code) : "")
                originalDescriptions[language] = html
                descriptions[language] = RichTextDocument(html: html)
            }
        }
    }

    public var isEditing: Bool {
        guard let id = policy?.id else { return false }
        return !id.isEmpty
    }

    /// Adding needs `add_policy`, editing `edit_policy`, on top of the list's permission.
    public var canSave: Bool {
        isEditing ? PolicyAccess.canEdit(session.access) : PolicyAccess.canAdd(session.access)
    }

    public var titleKey: LKey { isEditing ? .editPolicy : .addPolicy }

    public var saveTitle: LKey { isEditing ? .update : .save }

    // MARK: Loading

    /// Loads the templates and the roles once, when the screen appears.
    public func start() async {
        guard canSave, !hasStarted else { return }
        hasStarted = true
        async let loadedTemplates: Void = loadTemplates()
        await loadRoles()
        await loadedTemplates
    }

    private func loadTemplates() async {
        isLoadingTemplates = true
        defer { isLoadingTemplates = false }
        // A missing template list leaves the field empty, as in the Flutter form.
        guard let loaded = try? await policies.policyTemplates() else { return }
        templates = loaded
        if !templateID.isEmpty, let match = loaded.first(where: { $0.id == templateID }) {
            selectedTemplate = match
        }
    }

    private func loadRoles() async {
        isLoadingRoles = true
        defer { isLoadingRoles = false }
        do {
            roles = try await policies.policyRoles()
            selectedRoleIDs = Self.ids(for: roleCodes, in: roles)
        } catch {
            report(error)
        }
    }

    // MARK: Template, audience and roles

    /// Choosing a template ties the policy to it. The template's text fills the English
    /// description when that is still empty, and its audience and roles, where it has
    /// them, replace the chosen ones.
    public func selectTemplate(_ template: PolicyTemplate) {
        selectedTemplate = template
        templateID = template.id ?? ""
        let templateText = template.details.text(for: "en")
        if !templateText.isEmpty, descriptionText(for: .english).isEmpty {
            descriptions[.english] = RichTextDocument(html: templateText)
            originalDescriptions[.english] = templateText
            editedDescriptions.remove(.english)
            descriptionRevision += 1
        }
        if let target = template.targetType, let chosen = PolicyAudience(targetType: target) {
            audience = chosen
        }
        if let codes = template.roleCodes {
            roleCodes = codes
        }
        selectedRoleIDs = Self.ids(for: roleCodes, in: roles)
    }

    /// Roles belong to a policy for the company's staff only.
    public func selectAudience(_ audience: PolicyAudience) async {
        self.audience = audience
        guard audience == .company else {
            roleCodes = []
            selectedRoleIDs = []
            return
        }
        if roles.isEmpty, !isLoadingRoles {
            await loadRoles()
        }
    }

    public var showsRoles: Bool { audience == .company }

    public var roleOptions: [PolicyRoleOption] {
        [PolicyRoleOption(id: Self.allRolesID, name: nil)]
            + roles.map { PolicyRoleOption(id: $0.id, name: $0.name ?? "") }
    }

    public func isSelected(_ option: PolicyRoleOption) -> Bool {
        selectedRoleIDs.contains(option.id)
    }

    /// Ticks or unticks a role. "All" stands alone: while it is ticked, no single role can
    /// be added to it.
    public func toggle(_ option: PolicyRoleOption) {
        var ids = selectedRoleIDs
        if let index = ids.firstIndex(of: option.id) {
            ids.remove(at: index)
        } else {
            ids.append(option.id)
        }
        setRoles(ids)
    }

    public func setRoles(_ ids: [String]) {
        let chosen = ids.contains(Self.allRolesID) ? [Self.allRolesID] : ids
        selectedRoleIDs = chosen
        roleCodes = Self.codes(for: chosen, in: roles)
    }

    /// The chosen roles' names, for the field's summary.
    public var selectedRoleNames: [String] {
        roleOptions.filter { selectedRoleIDs.contains($0.id) }.compactMap { $0.isAll ? nil : $0.name }
    }

    public var hasAllRoles: Bool { selectedRoleIDs.contains(Self.allRolesID) }

    private var rolesAreValid: Bool {
        audience != .company || !selectedRoleIDs.isEmpty || !roleCodes.isEmpty
    }

    /// Shown under "Roles" once a save was refused for want of one.
    public var rolesError: DisplayText? {
        check.shows(rolesAreValid ? nil : .key(.errorExtraInputRequired))
    }

    /// The role ids that stand for stored codes. A policy answers with the roles' names in
    /// place of their codes, so a code is matched against a role's id, code and name.
    static func ids(for codes: [String], in roles: [PolicyRole]) -> [String] {
        let wanted = Set(codes.map { $0.lowercased() })
        if wanted.contains(allRolesID) { return [allRolesID] }
        return roles.filter { role in
            let keys = [role.id, role.code, role.name].compactMap { $0?.lowercased() }
            return keys.contains { wanted.contains($0) }
        }
        .map(\.id)
    }

    /// The codes sent for chosen role ids: each role's code, or its name, or its id.
    static func codes(for ids: [String], in roles: [PolicyRole]) -> [String] {
        if ids.contains(allRolesID) { return [allRolesID] }
        return roles.filter { ids.contains($0.id) }.map { role in
            if let code = role.code?.trimmingCharacters(in: .whitespacesAndNewlines), !code.isEmpty { return code }
            if let name = role.name?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty { return name }
            return role.id
        }
    }

    // MARK: Title and description

    public func title(for language: AppLanguage) -> String {
        titles[language] ?? ""
    }

    public func setTitle(_ text: String, for language: AppLanguage) {
        guard text != titles[language] else { return }
        titles[language] = text
        editedTitles.insert(language)
    }

    public func description(for language: AppLanguage) -> RichTextDocument {
        descriptions[language] ?? RichTextDocument()
    }

    public func setDescription(_ document: RichTextDocument, for language: AppLanguage) {
        guard document != descriptions[language] else { return }
        descriptions[language] = document
        editedDescriptions.insert(language)
    }

    /// The text the description rules measure: the plain text, trimmed as Dart trims.
    private func descriptionText(for language: AppLanguage) -> String {
        InputValidator.dartTrimmed(description(for: language).plainText)
    }

    public func titleFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedTitles.contains(language) ? Self.titleRule : .untouched
        return rule.failure(for: title(for: language))
    }

    public func descriptionFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedDescriptions.contains(language) ? Self.descriptionRule : .untouched
        return rule.failure(for: descriptionText(for: language))
    }

    public func titleError(for language: AppLanguage) -> DisplayText? {
        guard editedTitles.contains(language) || check.showsAllErrors, let failure = titleFailure(for: language) else {
            return nil
        }
        let rule = editedTitles.contains(language) ? Self.titleRule : .untouched
        return Self.message(failure, rule: rule, minimumKey: .titleMinLengthParam, language: language)
    }

    public func descriptionError(for language: AppLanguage) -> DisplayText? {
        guard editedDescriptions.contains(language) || check.showsAllErrors,
              let failure = descriptionFailure(for: language)
        else { return nil }
        let rule = editedDescriptions.contains(language) ? Self.descriptionRule : .untouched
        return Self.message(failure, rule: rule, minimumKey: .descriptionMinLengthParam, language: language)
    }

    /// Whether a language tab is marked as needing attention.
    public func hasError(in language: AppLanguage) -> Bool {
        titleError(for: language) != nil || descriptionError(for: language) != nil
    }

    static func message(_ failure: ExtraInputFailure, rule: ExtraInputRule, minimumKey: LKey, language: AppLanguage) -> DisplayText {
        switch failure {
        case .required: return .key(.errorExtraInputRequired)
        case .tooShort: return .key(minimumKey, [language.englishName])
        case .tooLong: return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(rule.maxLength)])
        case .noLetter: return .key(.pleaseEnterAValidInput)
        }
    }

    private func isComplete(_ language: AppLanguage) -> Bool {
        titleFailure(for: language) == nil && descriptionFailure(for: language) == nil
    }

    // MARK: Saving

    /// Checks the form and sends it. A language with a mistake is brought to the front; a
    /// policy for the company's staff needs at least one role. On success the screen goes
    /// back to the list, which loads again.
    public func save() async {
        guard canSave, !isSaving else { return }
        var invalid: [PolicyFormField] = []
        if !rolesAreValid { invalid.append(.roles) }
        if let incomplete = Self.languages.first(where: { !isComplete($0) }) {
            language = incomplete
            invalid.append(.content)
        }
        guard check.attempt(invalid) else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            try await policies.savePolicy(draft)
            messages.showSuccess(.key(isEditing ? .updatedSuccessfully : .createdSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            report(error)
        }
    }

    /// What "Save" sends.
    var draft: PolicyDraft {
        var titlesByCode: [String: String] = [:]
        var descriptionsByCode: [String: String] = [:]
        for language in Self.languages {
            titlesByCode[language.code] = title(for: language).trimmingCharacters(in: .whitespacesAndNewlines)
            if !editedDescriptions.contains(language), let original = originalDescriptions[language] {
                descriptionsByCode[language.code] = original
            } else {
                descriptionsByCode[language.code] = description(for: language).html
            }
        }
        let codes: [String]
        if audience == .company {
            codes = selectedRoleIDs.isEmpty ? roleCodes : Self.codes(for: selectedRoleIDs, in: roles)
        } else {
            codes = []
        }
        return PolicyDraft(
            id: isEditing ? policy?.id : nil,
            titles: titlesByCode,
            descriptions: descriptionsByCode,
            audience: audience,
            roleCodes: codes,
            templateID: templateID
        )
    }

    private func report(_ error: any Error) {
        if error is CancellationError { return }
        messages.showError((error as? APIError) ?? .transport(String(describing: type(of: error))))
    }
}

public extension AppLanguage {
    /// The language's English name, which the Flutter form's hints and messages use in
    /// every language.
    var englishName: String {
        switch self {
        case .english: return "English"
        case .arabic: return "Arabic"
        case .hindi: return "Hindi"
        case .urdu: return "Urdu"
        }
    }
}
