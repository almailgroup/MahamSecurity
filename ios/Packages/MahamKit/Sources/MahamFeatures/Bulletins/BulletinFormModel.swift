import Foundation
import Observation
import MahamCore

/// The parts of a news item or an announcement that can be missing, in the order of the
/// screen.
public enum BulletinFormField: Sendable, Hashable, CaseIterable {
    /// The title and the text of the language on show.
    case content
    case roles
}

/// Writing a news item or an announcement, or changing one (Flutter `AddNewsView` and
/// `AddAnnouncementView`): a title and a rich text in each of the four languages, who it
/// is sent to, the roles of an item for the company's staff, and up to six files. A tap on
/// "Create" before every language and, for the company's staff, a role is filled in
/// brings the first unfinished language to the front and shows what is missing
/// (`FormCheck`).
@MainActor
@Observable
public final class BulletinFormModel {
    /// The language tabs of the form, in the Flutter app's order.
    public nonisolated static let languages: [AppLanguage] = [.english, .arabic, .hindi, .urdu]

    /// The rules once the user has typed in a field (`ExtraInput.dirty`).
    public nonisolated static let titleRule = ExtraInputRule(minLength: 5, maxLength: 150, requiresLetter: true)
    public nonisolated static let descriptionRule = ExtraInputRule(minLength: 10, maxLength: 5000, requiresLetter: true)

    public nonisolated static let maxFiles = 6
    public nonisolated static let fileRules = FilePickRules(
        extensions: FilePickRules.imagesAndPDF,
        maxCount: maxFiles,
        maxMegabytes: 30
    )

    /// "Send To": the audiences of the web panel's list.
    public nonisolated static let audiences: [PolicyAudience] = [.company, .siteManagement, .siteSupervisor, .employee]

    public let kind: BulletinKind
    /// The item being changed; nil for a new one.
    public let bulletin: Bulletin?

    /// The language whose title and text are shown.
    public var language: AppLanguage = .english

    public private(set) var audience: PolicyAudience
    public private(set) var roles: [PolicyRole] = []
    public private(set) var isLoadingRoles = false
    public private(set) var selectedRoleIDs: [String]
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    public private(set) var isSaving = false
    public private(set) var check = FormCheck<BulletinFormField>()

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let bulletins: any BulletinRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let changes: BulletinChangeLog

    private var titles: [AppLanguage: String] = [:]
    private var descriptions: [AppLanguage: RichTextDocument] = [:]
    private var editedTitles: Set<AppLanguage> = []
    private var editedDescriptions: Set<AppLanguage> = []
    /// The role codes the item was loaded with, matched to roles once they arrive.
    @ObservationIgnored private let originalRoleCodes: [String]
    /// The HTML each language was loaded with. It is sent back unchanged for a language
    /// whose text was not touched, so that formatting the app cannot show is not lost.
    @ObservationIgnored private var originalDescriptions: [AppLanguage: String] = [:]
    @ObservationIgnored private var hasStarted = false

    public init(
        arguments: BulletinFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        bulletins: any BulletinRepository,
        uploads: any UploadRepository,
        changes: BulletinChangeLog
    ) {
        self.kind = arguments.kind
        self.bulletin = arguments.bulletin
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.bulletins = bulletins
        self.uploads = uploads
        self.changes = changes
        let bulletin = arguments.bulletin
        audience = bulletin.flatMap { PolicyAudience(targetType: $0.targetType) } ?? .company
        originalRoleCodes = bulletin?.roleCodes ?? []
        selectedRoleIDs = originalRoleCodes.contains { $0.lowercased() == PolicyFormModel.allRolesID }
            ? [PolicyFormModel.allRolesID] : []
        storedDocuments = (bulletin?.documents ?? []).filter { document in
            !(document.fileURL ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }
        if let bulletin {
            for language in Self.languages {
                let code = language.code
                titles[language] = bulletin.title.storedText(for: code) ?? ""
                let html = bulletin.details.storedText(for: code) ?? ""
                originalDescriptions[language] = html
                descriptions[language] = RichTextDocument(html: html)
            }
        }
    }

    public var isEditing: Bool {
        guard let id = bulletin?.id else { return false }
        return !id.isEmpty
    }

    /// Adding needs the add permission, editing the edit permission, on top of the list's.
    public var mayOpen: Bool {
        isEditing ? BulletinAccess.canEdit(kind, session.access) : BulletinAccess.canAdd(kind, session.access)
    }

    public var titleKey: LKey { kind.formTitle(isEditing: isEditing) }

    public var saveTitle: LKey { isEditing ? .update : .create }

    // MARK: Loading

    /// Loads the roles once, when the screen appears.
    public func start() async {
        guard mayOpen, !hasStarted else { return }
        hasStarted = true
        await loadRoles()
    }

    private func loadRoles() async {
        isLoadingRoles = true
        defer { isLoadingRoles = false }
        do {
            roles = try await bulletins.bulletinRoles()
            if selectedRoleIDs.isEmpty {
                selectedRoleIDs = PolicyFormModel.ids(for: originalRoleCodes, in: roles)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Audience and roles

    /// Roles belong to an item for the company's staff only; they are loaded again when
    /// the first load failed.
    public func selectAudience(_ audience: PolicyAudience) async {
        guard audience != self.audience else { return }
        self.audience = audience
        if audience == .company, roles.isEmpty, !isLoadingRoles {
            await loadRoles()
        }
    }

    public var showsRoles: Bool { audience == .company }

    public var roleOptions: [PolicyRoleOption] {
        [PolicyRoleOption(id: PolicyFormModel.allRolesID, name: nil)]
            + roles.map { PolicyRoleOption(id: $0.id, name: $0.name ?? "") }
    }

    public func isSelected(_ option: PolicyRoleOption) -> Bool {
        selectedRoleIDs.contains(option.id)
    }

    /// Ticks or unticks a role. "All" stands alone: ticking it replaces the others.
    public func toggle(_ option: PolicyRoleOption) {
        var ids = selectedRoleIDs
        if let index = ids.firstIndex(of: option.id) {
            ids.remove(at: index)
        } else {
            ids.append(option.id)
        }
        selectedRoleIDs = ids.contains(PolicyFormModel.allRolesID) ? [PolicyFormModel.allRolesID] : ids
    }

    public var hasAllRoles: Bool { selectedRoleIDs.contains(PolicyFormModel.allRolesID) }

    /// The chosen roles' names, for the field's summary.
    public var selectedRoleNames: [String] {
        roleOptions.filter { selectedRoleIDs.contains($0.id) && !$0.isAll }.compactMap(\.name)
    }

    private var rolesAreValid: Bool { audience != .company || !selectedRoleIDs.isEmpty }

    /// Under the roles once "Create" was tapped without one.
    public var rolesError: DisplayText? {
        check.shows(rolesAreValid ? nil : .key(.errorExtraInputRequired))
    }

    /// What is sent for the chosen roles: `all`, or each role's code, else its id.
    var roleCodes: [String] {
        guard audience == .company else { return [] }
        if hasAllRoles { return [PolicyFormModel.allRolesID] }
        return roles.filter { selectedRoleIDs.contains($0.id) }.map { role in
            let code = role.code?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return code.isEmpty ? role.id : code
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

    private func titleFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedTitles.contains(language) ? Self.titleRule : .untouched
        return rule.failure(for: title(for: language))
    }

    private func descriptionFailure(for language: AppLanguage) -> ExtraInputFailure? {
        let rule = editedDescriptions.contains(language) ? Self.descriptionRule : .untouched
        return rule.failure(for: descriptionText(for: language))
    }

    /// Shown once the user has typed in the title of that language, or tapped "Create".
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

    private func isComplete(_ language: AppLanguage) -> Bool {
        titleFailure(for: language) == nil && descriptionFailure(for: language) == nil
    }

    /// Whether a language tab is marked as needing attention.
    public func hasError(in language: AppLanguage) -> Bool {
        titleError(for: language) != nil || descriptionError(for: language) != nil
    }

    static func message(_ failure: ExtraInputFailure, rule: ExtraInputRule, minimumKey: LKey) -> DisplayText {
        if failure == .tooShort {
            return .key(minimumKey, [String(rule.minLength)])
        }
        return rule.message(for: failure)
    }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    /// How many more files the form takes.
    public var remainingFiles: Int { max(0, Self.maxFiles - fileCount) }

    public func addFilesRefusal() -> DisplayText? {
        fileCount < Self.maxFiles ? nil : FilePickRules.countLimit(Self.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = Self.fileRules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        newFiles.removeAll { $0.id == id }
    }

    /// Takes a stored file off the item; the server deletes it when the item is saved.
    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        storedDocuments.remove(at: index)
    }

    // MARK: Saving

    /// Every language passes its rules and, for the company's staff, a role is chosen.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// The button is tappable unless the item is being sent. An unfinished form does not
    /// grey it.
    public var isSaveAvailable: Bool {
        mayOpen && !isSaving
    }

    private var invalidFields: [BulletinFormField] {
        var fields: [BulletinFormField] = []
        if !Self.languages.allSatisfy(isComplete) { fields.append(.content) }
        if !rolesAreValid { fields.append(.roles) }
        return fields
    }

    /// Stores the new files and sends the item. An unfinished language is brought to the
    /// front first. On success the screen goes back to the list, which loads again.
    public func save() async {
        guard isSaveAvailable else { return }
        if let incomplete = Self.languages.first(where: { !isComplete($0) }) {
            language = incomplete
        }
        guard check.attempt(invalidFields) else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            let stored = try await BulletinUploads.upload(newFiles, kind: kind, with: uploads)
            try await bulletins.saveBulletin(kind, draft: draft(newFiles: stored))
            messages.showSuccess(.key(kind.savedMessage(isEditing: isEditing)))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// What "Create" or "Update" sends, given the files stored just now.
    func draft(newFiles stored: [BulletinFile]) -> BulletinDraft {
        var titlesByCode: [String: String] = [:]
        var descriptionsByCode: [String: String] = [:]
        for language in Self.languages {
            titlesByCode[language.code] = InputValidator.dartTrimmed(title(for: language))
            if !editedDescriptions.contains(language), let original = originalDescriptions[language] {
                descriptionsByCode[language.code] = original
            } else {
                descriptionsByCode[language.code] = description(for: language).html
            }
        }
        let kept = storedDocuments.compactMap { document -> BulletinFile? in
            guard let path = document.fileURL?.trimmingCharacters(in: .whitespacesAndNewlines), !path.isEmpty else {
                return nil
            }
            return BulletinFile(
                fileURL: path,
                name: document.name,
                fileType: document.fileType,
                fileSize: document.fileSize,
                thumbnail: document.thumbnail
            )
        }
        return BulletinDraft(
            id: isEditing ? bulletin?.id : nil,
            titles: titlesByCode,
            descriptions: descriptionsByCode,
            audience: audience,
            roleCodes: roleCodes,
            files: kept + stored
        )
    }
}
