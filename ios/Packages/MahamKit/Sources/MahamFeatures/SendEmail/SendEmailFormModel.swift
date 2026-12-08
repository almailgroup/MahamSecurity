import Foundation
import Observation
import MahamCore

/// Sending an email from Settings (Flutter `SendEmailFormView` and `SendEmailFormCubit`):
/// who it goes to, the roles or people of that audience, a subject and a rich text in each
/// of the four languages, and up to six files. "Send Email" sends once every language
/// passes its rules and someone is chosen; before that it shows what is missing and opens
/// the first language tab that needs something.
@MainActor
@Observable
public final class SendEmailFormModel {
    /// The language tabs, in the Flutter form's order.
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]
    /// "Visible To", in the Flutter menu's order.
    public nonisolated static let targets: [BroadcastTarget] = [.company, .siteManagement, .siteSupervisor, .employee]

    /// The rules once the user has typed in a field (`ExtraInput.dirty`).
    public nonisolated static let subjectRule = ExtraInputRule(minLength: 5, maxLength: 150, requiresLetter: true)
    public nonisolated static let descriptionRule = ExtraInputRule(minLength: 10, maxLength: 5000, requiresLetter: true)

    public nonisolated static let maxFiles = 6
    public nonisolated static let fileRules = FilePickRules(
        extensions: FilePickRules.imagesAndPDF,
        maxCount: maxFiles,
        maxMegabytes: 30
    )

    /// The language whose subject and text are shown.
    public var language: AppLanguage = .english
    public private(set) var target: BroadcastTarget = .company
    public private(set) var isSending = false
    public private(set) var files: [PickedFile] = []
    /// Shows every missing field, in every language, once "Send" is tapped. The subject
    /// is the form's title field.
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
    private var subjects: [AppLanguage: String] = [:]
    private var descriptions: [AppLanguage: RichTextDocument] = [:]
    private var editedSubjects: Set<AppLanguage> = []
    private var editedDescriptions: Set<AppLanguage> = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let broadcasts: any BroadcastRepository
    @ObservationIgnored private let emails: any SendEmailRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let changes: SendEmailChangeLog
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        broadcasts: any BroadcastRepository,
        emails: any SendEmailRepository,
        uploads: any UploadRepository,
        changes: SendEmailChangeLog
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.broadcasts = broadcasts
        self.emails = emails
        self.uploads = uploads
        self.changes = changes
    }

    public var mayOpen: Bool { session.access.allows(SendEmailRules.emailAdd) }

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
            // The email form offers every employee, active or not (`getGuardList(page: 0)`).
            case .employee: employees = try await broadcasts.broadcastEmployees(activeOnly: false)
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

    /// The roles or people of the chosen audience, by name as the email form lists them.
    public var choices: [BroadcastChoice] { choices(for: target) }

    private func choices(for target: BroadcastTarget) -> [BroadcastChoice] {
        switch target {
        case .company: return roles.map { BroadcastChoice(id: $0.id, label: $0.name ?? "") }
        case .siteManagement: return sites.map(BroadcastChoice.nameOnly)
        case .siteSupervisor: return supervisors.map(BroadcastChoice.nameOnly)
        case .employee: return employees.map(BroadcastChoice.nameOnly)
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

    /// The field's label; every audience's field is marked as required.
    public var choiceFieldTitle: LKey {
        switch target {
        case .company: return .roles
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .employee: return .selectEmployee
        }
    }

    /// The field's hint and the picker's title.
    public var choicePrompt: LKey {
        switch target {
        case .company: return .selectRoles
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .employee: return .selectEmployee
        }
    }

    /// What the picker says when there is nothing to choose.
    public var noChoicesText: LKey {
        switch target {
        case .company: return .noRolesAvailable
        case .siteManagement: return .noSiteAvailable
        case .siteSupervisor: return .siteSupervisorList
        case .employee: return .noEmployeesFound
        }
    }

    // MARK: Subject and description

    public func subject(for language: AppLanguage) -> String {
        subjects[language] ?? ""
    }

    public func setSubject(_ text: String, for language: AppLanguage) {
        guard text != subjects[language] else { return }
        subjects[language] = text
        editedSubjects.insert(language)
    }

    public func description(for language: AppLanguage) -> RichTextDocument {
        descriptions[language] ?? RichTextDocument()
    }

    public func setDescription(_ document: RichTextDocument, for language: AppLanguage) {
        guard document != descriptions[language] else { return }
        descriptions[language] = document
        editedDescriptions.insert(language)
    }

    /// The words the rules check: the text without its formatting, trimmed.
    private func descriptionText(for language: AppLanguage) -> String {
        InputValidator.dartTrimmed(description(for: language).plainText)
    }

    private func subjectFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedSubjects.contains(language) ? Self.subjectRule : .untouched
        return rule.failure(for: subject(for: language))
    }

    private func descriptionFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedDescriptions.contains(language) ? Self.descriptionRule : .untouched
        return rule.failure(for: descriptionText(for: language))
    }

    /// Shown once the user has typed in the subject of that language, or tapped "Send".
    public func subjectError(for language: AppLanguage) -> DisplayText? {
        let message = subjectFailure(for: language).map { (failure: ExtraInputFailure) in
            NotificationBroadcastFormModel.message(failure, rule: Self.subjectRule, minimumKey: .subjectMinLengthError)
        }
        return check.shows(message, early: editedSubjects.contains(language))
    }

    public func descriptionError(for language: AppLanguage) -> DisplayText? {
        let message = descriptionFailure(for: language).map { (failure: ExtraInputFailure) in
            NotificationBroadcastFormModel.message(failure, rule: Self.descriptionRule, minimumKey: .descriptionMinLengthError)
        }
        return check.shows(message, early: editedDescriptions.contains(language))
    }

    /// Nobody chosen to receive it.
    public var audienceError: DisplayText? {
        check.shows(selectedIDs.isEmpty ? .key(.errorExtraInputRequired) : nil)
    }

    private func languageFails(_ language: AppLanguage) -> Bool {
        subjectFailure(for: language) != nil || descriptionFailure(for: language) != nil
    }

    /// Whether a language tab is marked as needing attention.
    public func hasError(in language: AppLanguage) -> Bool {
        subjectError(for: language) != nil || descriptionError(for: language) != nil
    }

    // MARK: Files

    /// How many more files the form takes.
    public var remainingFiles: Int { max(0, Self.maxFiles - files.count) }

    public func addFilesRefusal() -> DisplayText? {
        files.count < Self.maxFiles ? nil : FilePickRules.countLimit(Self.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = Self.fileRules.admit(picked, currentCount: files.count)
        files.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeFile(id: PickedFile.ID) {
        files.removeAll { $0.id == id }
    }

    // MARK: Sending

    public var canSend: Bool {
        mayOpen && !isSending && invalidFields.isEmpty
    }

    /// What still needs something: the audience, then the subject or the text of the
    /// language tab shown, else of the first language that fails.
    var invalidFields: [BroadcastFormField] {
        let shown = languageFails(language) ? language : Self.languages.first(where: languageFails)
        return FormCheck.failing(
            (.audience, selectedIDs.isEmpty),
            (.title, shown.map { subjectFailure(for: $0) != nil } ?? false),
            (.description, shown.map { descriptionFailure(for: $0) != nil } ?? false)
        )
    }

    /// What "Send Email" posts, given the files stored just now. Roles go by their code,
    /// else their id.
    func draft(attachments: [SendEmailAttachmentDraft]) -> SendEmailDraft {
        var contents: [String: SentEmailContent] = [:]
        for language in Self.languages {
            contents[language.code] = SentEmailContent(
                subject: InputValidator.dartTrimmed(subject(for: language)),
                description: description(for: language).html
            )
        }
        let chosenRoles = Set(selectedRoleIDs)
        let roleCodes = roles.filter { chosenRoles.contains($0.id) }.map { $0.code ?? $0.id }
        return SendEmailDraft(
            target: target,
            roleCodes: target == .company ? roleCodes : [],
            siteIDs: target.sendsSiteIDs ? selectedSiteIDs : [],
            employeeIDs: target == .employee ? selectedEmployeeIDs : [],
            contents: contents,
            attachments: attachments
        )
    }

    /// Stores the files, then sends the email. On success the screen goes back to the list,
    /// which loads again.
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
            var stored: [SendEmailAttachmentDraft] = []
            for file in files {
                let saved = try await uploads.upload(
                    file.data,
                    fileName: file.fileName,
                    contentType: file.contentType,
                    folder: SendEmailRules.uploadFolder
                )
                stored.append(SendEmailAttachmentDraft(
                    path: saved.key,
                    fileName: file.fileName,
                    mimeType: file.contentType,
                    size: file.data.count
                ))
            }
            try await emails.sendEmail(draft(attachments: stored))
            messages.showSuccess(.key(.emailSentSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
