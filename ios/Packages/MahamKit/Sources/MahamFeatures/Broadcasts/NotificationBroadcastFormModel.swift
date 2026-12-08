import Foundation
import Observation
import MahamCore

/// The fields of a form with an audience and a title and a text per language, top to
/// bottom; the title and the text are those of the language tab shown.
public enum BroadcastFormField: Hashable, Sendable {
    case audience, title, description
}

/// Sending a notification from Settings (Flutter `AddSendNotificationView` and
/// `SendNotificationFormCubit`): who it goes to, the roles or people of that audience, and
/// a title and a text in each of the four languages. "Send" sends once every language
/// passes its rules and someone is chosen; before that it shows what is missing and opens
/// the first language tab that needs something.
@MainActor
@Observable
public final class NotificationBroadcastFormModel {
    /// The language tabs, in the Flutter form's order.
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]
    /// "Visible To", in the Flutter menu's order.
    public nonisolated static let targets: [BroadcastTarget] = [.company, .siteManagement, .siteSupervisor, .employee]

    /// The rules once the user has typed in a field (`ExtraInput.dirty`).
    public nonisolated static let titleRule = ExtraInputRule(minLength: 5, maxLength: 150, requiresLetter: true)
    public nonisolated static let descriptionRule = ExtraInputRule(minLength: 10, maxLength: 500, requiresLetter: true)

    /// The language whose title and text are shown.
    public var language: AppLanguage = .english
    public private(set) var target: BroadcastTarget = .company
    public private(set) var isSending = false
    /// Shows every missing field, in every language, once "Send" is tapped.
    public private(set) var check = FormCheck<BroadcastFormField>()

    private var roles: [PolicyRole] = []
    private var sites: [BroadcastOption] = []
    private var supervisors: [BroadcastOption] = []
    private var employees: [BroadcastOption] = []
    private var loadingTargets: Set<BroadcastTarget> = []
    private var selectedRoleIDs: [String] = []
    /// Sites, or supervisors: the Flutter form keeps both in one list and empties it when
    /// the audience changes.
    private var selectedSiteIDs: [String] = []
    private var selectedEmployeeIDs: [String] = []
    private var titles: [AppLanguage: String] = [:]
    private var descriptions: [AppLanguage: String] = [:]
    private var editedTitles: Set<AppLanguage> = []
    private var editedDescriptions: Set<AppLanguage> = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let broadcasts: any BroadcastRepository
    @ObservationIgnored private let changes: BroadcastChangeLog
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        broadcasts: any BroadcastRepository,
        changes: BroadcastChangeLog
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.broadcasts = broadcasts
        self.changes = changes
    }

    public var mayOpen: Bool { session.access.allows(BroadcastRules.notificationAdd) }

    // MARK: Loading

    /// Loads the roles of the first audience once, when the screen appears.
    public func start() async {
        guard mayOpen, !hasStarted else { return }
        hasStarted = true
        await loadOptions(for: target)
    }

    /// Each audience's choices load the first time it is picked, and again when that
    /// load came back empty or failed.
    private func loadOptions(for target: BroadcastTarget) async {
        guard choices(for: target).isEmpty, !loadingTargets.contains(target) else { return }
        loadingTargets.insert(target)
        defer { loadingTargets.remove(target) }
        do {
            switch target {
            case .company: roles = try await broadcasts.broadcastRoles()
            case .siteManagement: sites = try await broadcasts.broadcastSites()
            case .siteSupervisor: supervisors = try await broadcasts.broadcastSupervisors()
            case .employee: employees = try await broadcasts.broadcastEmployees(activeOnly: true)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Audience

    public func selectTarget(_ target: BroadcastTarget) async {
        guard target != self.target else { return }
        self.target = target
        selectedSiteIDs = []
        await loadOptions(for: target)
    }

    public var isLoadingChoices: Bool { loadingTargets.contains(target) }

    /// The roles or people of the chosen audience.
    public var choices: [BroadcastChoice] { choices(for: target) }

    private func choices(for target: BroadcastTarget) -> [BroadcastChoice] {
        switch target {
        case .company: return roles.map { BroadcastChoice(id: $0.id, label: $0.name ?? "") }
        case .siteManagement: return sites.map(BroadcastChoice.emailFirst)
        case .siteSupervisor: return supervisors.map(BroadcastChoice.nameOnly)
        case .employee: return employees.map(BroadcastChoice.emailFirst)
        }
    }

    public var selectedIDs: [String] {
        switch target {
        case .company: return selectedRoleIDs
        case .siteManagement, .siteSupervisor: return selectedSiteIDs
        case .employee: return selectedEmployeeIDs
        }
    }

    /// What "Apply" in the picker hands back.
    public func setSelection(_ ids: [String]) {
        switch target {
        case .company: selectedRoleIDs = ids
        case .siteManagement, .siteSupervisor: selectedSiteIDs = ids
        case .employee: selectedEmployeeIDs = ids
        }
    }

    public func pickerState() -> BroadcastPickerState {
        BroadcastPickerState(allIDs: choices.map(\.id), chosen: selectedIDs)
    }

    /// The chosen labels, in the list's order, for the field.
    public var selectionSummary: String? {
        let chosen = Set(selectedIDs)
        let labels = choices.filter { chosen.contains($0.id) }.map(\.label)
        return labels.isEmpty ? nil : labels.joined(separator: ", ")
    }

    /// The field's label.
    public var choiceFieldTitle: LKey {
        switch target {
        case .company: return .roles
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .employee: return .selectEmployees
        }
    }

    /// Only roles and employees are marked as required in the Flutter form, though every
    /// audience needs a choice before "Send".
    public var choiceFieldIsMarkedRequired: Bool { target == .company || target == .employee }

    /// The field's hint and the picker's title.
    public var choicePrompt: LKey {
        switch target {
        case .company: return .selectRoles
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .employee: return .selectEmployees
        }
    }

    /// What the picker says when there is nothing to choose.
    public var noChoicesText: LKey {
        switch target {
        case .company: return .noRolesAvailable
        case .siteManagement: return .noSiteAvailable
        case .siteSupervisor: return .noSiteSupervisorListFound
        case .employee: return .noEmployeeAvailable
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

    public func description(for language: AppLanguage) -> String {
        descriptions[language] ?? ""
    }

    public func setDescription(_ text: String, for language: AppLanguage) {
        guard text != descriptions[language] else { return }
        descriptions[language] = text
        editedDescriptions.insert(language)
    }

    private func titleFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedTitles.contains(language) ? Self.titleRule : .untouched
        return rule.failure(for: title(for: language))
    }

    private func descriptionFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedDescriptions.contains(language) ? Self.descriptionRule : .untouched
        return rule.failure(for: description(for: language))
    }

    /// Shown once the user has typed in the title of that language, or tapped "Send".
    public func titleError(for language: AppLanguage) -> DisplayText? {
        let message = titleFailure(for: language).map { (failure: ExtraInputFailure) in
            Self.message(failure, rule: Self.titleRule, minimumKey: .titleMinLengthError)
        }
        return check.shows(message, early: editedTitles.contains(language))
    }

    public func descriptionError(for language: AppLanguage) -> DisplayText? {
        let message = descriptionFailure(for: language).map { (failure: ExtraInputFailure) in
            Self.message(failure, rule: Self.descriptionRule, minimumKey: .descriptionMinLengthError)
        }
        return check.shows(message, early: editedDescriptions.contains(language))
    }

    /// Nobody chosen to receive it.
    public var audienceError: DisplayText? {
        check.shows(selectedIDs.isEmpty ? .key(.errorExtraInputRequired) : nil)
    }

    private func languageFails(_ language: AppLanguage) -> Bool {
        titleFailure(for: language) != nil || descriptionFailure(for: language) != nil
    }

    /// Whether a language tab is marked as needing attention.
    public func hasError(in language: AppLanguage) -> Bool {
        titleError(for: language) != nil || descriptionError(for: language) != nil
    }

    /// Too short names the minimum, as the Flutter form words it; the rest is the rule's.
    nonisolated static func message(_ failure: ExtraInputFailure, rule: ExtraInputRule, minimumKey: LKey) -> DisplayText {
        failure == .tooShort ? .key(minimumKey, [String(rule.minLength)]) : rule.message(for: failure)
    }

    // MARK: Sending

    public var canSend: Bool {
        mayOpen && !isSending && invalidFields.isEmpty
    }

    /// What still needs something: the audience, then the title or the text of the
    /// language tab shown, else of the first language that fails.
    var invalidFields: [BroadcastFormField] {
        let shown = languageFails(language) ? language : Self.languages.first(where: languageFails)
        return FormCheck.failing(
            (.audience, selectedIDs.isEmpty),
            (.title, shown.map { titleFailure(for: $0) != nil } ?? false),
            (.description, shown.map { descriptionFailure(for: $0) != nil } ?? false)
        )
    }

    /// What "Send" posts. Roles go by their code, else their id.
    var draft: BroadcastNotificationDraft {
        var contents: [String: BroadcastNotificationContent] = [:]
        for language in Self.languages {
            contents[language.code] = BroadcastNotificationContent(
                title: InputValidator.dartTrimmed(title(for: language)),
                description: InputValidator.dartTrimmed(description(for: language))
            )
        }
        let chosenRoles = Set(selectedRoleIDs)
        let roleCodes = roles.filter { chosenRoles.contains($0.id) }.map { $0.code ?? $0.id }
        return BroadcastNotificationDraft(
            target: target,
            roleCodes: target == .company ? roleCodes : [],
            siteIDs: target.sendsSiteIDs ? selectedSiteIDs : [],
            employeeIDs: target == .employee ? selectedEmployeeIDs : [],
            contents: contents
        )
    }

    /// Sends the notification. On success the screen goes back to the list, which loads
    /// again.
    public func send() async {
        guard mayOpen, !isSending else { return }
        if !languageFails(language), let failing = Self.languages.first(where: languageFails) {
            // The text that is missing is in another language: its tab opens.
            language = failing
        }
        guard check.attempt(invalidFields) else { return }
        isSending = true
        defer { isSending = false }
        do {
            try await broadcasts.sendNotification(draft)
            messages.showSuccess(.key(.notificationSentSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
