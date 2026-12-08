import Foundation
import Observation
import MahamCore

/// One note in the list.
public struct NoteEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var note: Note

    public init(id: String, note: Note) {
        self.id = id
        self.note = note
    }
}

/// What one note's card shows.
public struct NoteCard: Sendable, Hashable {
    /// A label on the card: when, who wrote it, at which site, for which employee.
    public struct Badge: Sendable, Hashable, Identifiable {
        public enum Kind: Sendable, Hashable {
            case date
            /// The author, drawn by the kind of account that wrote the note.
            case author(AccountType)
            case site
            case employee
        }

        public let kind: Kind
        public let text: String

        public var id: String { "\(kind)-\(text)" }
    }

    /// A dash when the note has no title.
    public let title: String
    public let badges: [Badge]
    /// Nil when the note has no text.
    public let text: String?
    public let attachments: [TaskAttachment]
    public let canEdit: Bool
    public let canDelete: Bool
}

/// "Notes" in the profile menu (a guard's "Mark/Note"): the notes of the company, of site
/// supervisors and of employees, a tab for each kind of author the account may read. The
/// company writes notes on its own tab, a site supervisor on theirs, an employee on the
/// only tab they have; an author may change or delete their own notes.
@MainActor
@Observable
public final class NoteListModel {
    public let tabs: [AccountType]
    public private(set) var selectedTab: AccountType
    /// The site the list was opened from; only its notes are listed.
    public let initialSite: SiteOption?
    public let list: PagedList<NoteEntry>
    /// The note whose deletion is under way.
    public private(set) var busyNoteID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let notes: any NoteRepository
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<NoteListQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(
        session: SessionStore,
        messages: MessageCenter,
        notes: any NoteRepository,
        configuration: AppConfiguration? = nil,
        initialSite: SiteOption? = nil,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.messages = messages
        self.notes = notes
        self.configuration = configuration
        self.initialSite = initialSite
        self.timekeeper = timekeeper
        let tabs = initialSite == nil ? Self.tabs(for: session.accountType) : Self.siteTabs
        self.tabs = tabs
        let first = tabs.first ?? .guard
        self.selectedTab = first
        let criteria = SharedValue(NoteListQuery(authorType: first, siteID: initialSite?.id))
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<NoteEntry> { page, limit in
            let answer = try await notes.notes(criteria.current, page: page, limit: limit)
            let entries = answer.notes.enumerated().map { index, note in
                NoteEntry(id: note.id ?? "page-\(page)-\(index)", note: note)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    /// The kinds of author whose notes an account reads, in the Flutter app's tab order.
    nonisolated static func tabs(for accountType: AccountType) -> [AccountType] {
        switch accountType {
        case .company, .companyRole:
            return [.company, .siteManagement, .siteSupervisor, .guard]
        case .siteSupervisor:
            return [.siteSupervisor, .guard]
        case .admin, .subAdmin, .guard, .siteManagement, .unknown:
            return [.guard]
        }
    }

    /// The tabs of a site's notes (Flutter `initialSite`): the site's own, its supervisors'
    /// and its employees', each filtered by the site.
    nonisolated static let siteTabs: [AccountType] = [.siteManagement, .siteSupervisor, .guard]

    // MARK: Who sees what

    /// A Company role needs `employee_list_notes`; everyone else may read.
    public var canView: Bool { session.access.allows(.employeeListNotes) }

    /// The tab bar is shown when there is more than one tab.
    public var showsTabs: Bool { tabs.count > 1 }

    /// The company writes on its own tab, a site supervisor on theirs, an employee always.
    public var canAdd: Bool {
        switch session.accountType {
        case .company: return selectedTab == .company
        case .siteSupervisor: return selectedTab == .siteSupervisor
        case .guard: return true
        case .admin, .subAdmin, .companyRole, .siteManagement, .unknown: return false
        }
    }

    /// Under the empty title. On the user's own tab the empty list offers "Add" itself, so
    /// it needs no words about a button.
    public var emptyMessage: LKey? {
        let ownTab = (session.accountType == .company && selectedTab == .company)
            || (session.accountType == .siteSupervisor && selectedTab == .siteSupervisor)
        return ownTab ? nil : .noComplaintListFoundDesc
    }

    public nonisolated static func title(of tab: AccountType) -> LKey {
        switch tab {
        case .subAdmin: return .subAdmin
        case .company, .companyRole: return .companyLabel
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .admin, .guard, .unknown: return .employee
        }
    }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    public func select(_ tab: AccountType) async {
        guard canView, tabs.contains(tab), tab != selectedTab else { return }
        selectedTab = tab
        criteria.current.authorType = tab
        list.removeAll()
        await list.reload()
    }

    /// Call with every change of the search text; the list loads again once typing stops.
    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query
        await list.reload()
    }

    /// After a note was written or changed on the form.
    public func saved() async {
        await list.refresh()
    }

    // MARK: Rows

    public func card(for entry: NoteEntry) -> NoteCard {
        let note = entry.note
        let viewer = session.accountType
        var badges: [NoteCard.Badge] = []
        let clock = session.companyClock(now: timekeeper.now)
        if let date = note.date ?? note.createdAt {
            badges.append(NoteCard.Badge(kind: .date, text: clock.text(date, pattern: "dd MMM yyyy")))
        }
        let authorName = Self.filled(note.createdBy?.name) ?? Self.filled(note.user?.name) ?? Self.filled(note.companyName)
        if let authorName {
            let type = note.createdBy?.userType ?? note.createdByType ?? note.userType
            badges.append(NoteCard.Badge(kind: .author(AccountType(serverValue: type)), text: authorName))
        }
        let siteName = Self.filled(note.site?.name) ?? Self.filled(note.siteName)
        if let siteName, selectedTab == .siteManagement || selectedTab == .siteSupervisor,
           viewer != .siteSupervisor, siteName != authorName {
            badges.append(NoteCard.Badge(kind: .site, text: siteName))
        }
        let employeeName = Self.filled(note.employee?.name) ?? Self.filled(note.employeeName)
        if let employeeName, selectedTab == .guard, viewer != .guard, employeeName != authorName {
            badges.append(NoteCard.Badge(kind: .employee, text: employeeName))
        }
        let isOwn = isOwnNote(note)
        return NoteCard(
            title: Self.filled(note.title) ?? "—",
            badges: badges,
            text: note.description.flatMap { $0.isEmpty ? nil : $0 },
            attachments: note.documents.enumerated().compactMap { index, document in
                TaskAttachment.make(document, index: index, configuration: configuration)
            },
            canEdit: isOwn,
            canDelete: isOwn
        )
    }

    private func isOwnNote(_ note: Note) -> Bool {
        guard let userID = session.user?.id, !userID.isEmpty else { return false }
        return note.authorID == userID
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }

    // MARK: Actions

    /// Deletes the user's own note after they confirmed, and loads the list again.
    public func delete(_ entry: NoteEntry) async {
        guard busyNoteID == nil, isOwnNote(entry.note), let id = entry.note.id else { return }
        busyNoteID = id
        defer { busyNoteID = nil }
        do {
            try await notes.deleteNote(id: id)
            list.remove(id: entry.id)
        } catch {
            TaskErrors.report(error, to: messages)
            return
        }
        await list.refresh()
    }
}

/// Writing a note, or changing one of the user's own: a title, a text and up to five
/// files. The note is dated now; a change keeps the note's own date.
@MainActor
@Observable
public final class NoteFormModel {
    public nonisolated static let maxFiles = 5
    public nonisolated static let fileRules = FilePickRules(
        extensions: FilePickRules.imagesAndPDF,
        maxCount: maxFiles,
        maxMegabytes: 30
    )

    public let note: Note?
    public var title: String
    public var description: String
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    /// The fields' messages show from the first tap on "Save".
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSaving = false
    /// True once the note was saved; the sheet closes then.
    public private(set) var isSaved = false

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let notes: any NoteRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let timekeeper: Timekeeper

    /// The sheet's fields, top to bottom.
    public enum Field: Hashable, Sendable {
        case title, description
    }

    public init(
        note: Note?,
        messages: MessageCenter,
        notes: any NoteRepository,
        uploads: any UploadRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.note = note
        self.title = note?.title ?? ""
        self.description = note?.description ?? ""
        self.storedDocuments = (note?.documents ?? []).filter { document in
            !(document.fileURL ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }
        self.messages = messages
        self.notes = notes
        self.uploads = uploads
        self.timekeeper = timekeeper
    }

    public var isEditing: Bool {
        guard let id = note?.id else { return false }
        return !id.isEmpty
    }

    public var screenTitle: LKey { isEditing ? .editCompanyNoteLabel : .addCompanyNoteLabel }

    public var saveTitle: LKey { isEditing ? .updateNoteLabel : .addCompanyNoteLabel }

    /// Shown once "Save" was tried, as the Flutter form validates on submit.
    public var titleError: DisplayText? {
        check.shows(isTitleMissing ? DisplayText.key(.pleaseEnterTitle) : nil)
    }

    public var descriptionError: DisplayText? {
        check.shows(isDescriptionMissing ? DisplayText.key(.pleaseEnterDescription) : nil)
    }

    private var isTitleMissing: Bool { InputValidator.dartTrimmed(title).isEmpty }

    private var isDescriptionMissing: Bool { InputValidator.dartTrimmed(description).isEmpty }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    public var remainingFiles: Int { max(0, Self.maxFiles - fileCount) }

    public func addFilesRefusal() -> DisplayText? {
        fileCount < Self.maxFiles ? nil : FilePickRules.countLimit(Self.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        guard !isSaving else { return }
        let outcome = Self.fileRules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        guard !isSaving else { return }
        newFiles.removeAll { $0.id == id }
    }

    /// Takes a stored file off the note; the server deletes it when the note is saved.
    public func removeStoredDocument(at index: Int) {
        guard !isSaving, storedDocuments.indices.contains(index) else { return }
        storedDocuments.remove(at: index)
    }

    // MARK: Saving

    public func save() async {
        guard !isSaving, !isSaved else { return }
        guard check.attempt(FormCheck.failing((.title, isTitleMissing), (.description, isDescriptionMissing))) else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            let stored = try await DocumentUploads.upload(newFiles, with: uploads)
            try await notes.saveNote(draft(newFiles: stored))
            isSaved = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    func draft(newFiles stored: [TaskFileUpload]) -> NoteDraft {
        let kept = storedDocuments.compactMap { document -> NoteFile? in
            guard let path = document.fileURL?.trimmingCharacters(in: .whitespacesAndNewlines), !path.isEmpty else {
                return nil
            }
            let fallbackName = path.split(separator: "/").last.map(String.init) ?? path
            return NoteFile(
                path: path,
                name: document.name ?? fallbackName,
                size: document.fileSize ?? 0,
                type: document.fileType,
                thumbnail: document.thumbnail
            )
        }
        let added = stored.map { file in
            NoteFile(path: file.path, name: file.name, size: file.size, type: file.type, thumbnail: file.thumbnail)
        }
        let date = (isEditing ? note?.date : nil) ?? timekeeper.now()
        return NoteDraft(
            id: isEditing ? note?.id : nil,
            title: InputValidator.dartTrimmed(title),
            description: InputValidator.dartTrimmed(description),
            date: NoteDraft.dateText(date),
            files: kept + added
        )
    }
}
