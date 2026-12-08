import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubNoteRepository: NoteRepository, @unchecked Sendable {
    let queries = Locked<[NoteListQuery]>([])
    let pages = Locked<[Int: Result<NotePage, APIError>]>([:])
    let saved = Locked<[NoteDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let deleted = Locked<[String]>([])
    let deleteOutcome = Locked<Result<Void, APIError>>(.success(()))

    func notes(_ query: NoteListQuery, page: Int, limit: Int) async throws -> NotePage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? NotePage()
    }

    func saveNote(_ draft: NoteDraft) async throws {
        saved.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func deleteNote(id: String) async throws {
        deleted.update { $0.append(id) }
        try deleteOutcome.get().get()
    }
}

@MainActor
struct NoteHarness {
    let menu: MenuHarness
    let notes = StubNoteRepository()
    let uploads = StubUploadRepository()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var userID: String { menu.session.user?.id ?? "" }

    func list(initialSite: SiteOption? = nil) -> NoteListModel {
        NoteListModel(
            session: menu.session,
            messages: menu.messages,
            notes: notes,
            configuration: nil,
            initialSite: initialSite,
            timekeeper: time.running
        )
    }

    func form(_ note: Note? = nil) -> NoteFormModel {
        NoteFormModel(note: note, messages: menu.messages, notes: notes, uploads: uploads, timekeeper: time.running)
    }

    static func note(_ id: String, author: String, authorType: Int = 5, employee: String? = nil, site: String? = nil) -> Note {
        Note(
            id: id,
            title: "Gate",
            description: "Lock at night",
            createdBy: NotePerson(id: author, name: "Writer \(author)", userType: authorType),
            employee: employee.map { NotePerson(id: "g", name: $0) },
            date: HomeSample.date("2023-11-14T21:00:00Z"),
            siteName: site
        )
    }
}

@Suite("Notes: the list")
@MainActor
struct NoteListTests {
    @Test("each account reads the tabs the Flutter app gives it, and writes on its own")
    func tabsAndAdding() async {
        let owner = await NoteHarness(.company).list()
        #expect(owner.tabs == [.company, .siteManagement, .siteSupervisor, .guard])
        #expect(owner.canAdd)
        // The empty state offers "Add" itself.
        #expect(owner.emptyMessage == nil)
        await owner.select(.guard)
        #expect(!owner.canAdd)
        #expect(owner.emptyMessage == .noComplaintListFoundDesc)

        let supervisor = await NoteHarness(.siteSupervisor).list()
        #expect(supervisor.tabs == [.siteSupervisor, .guard])
        #expect(supervisor.canAdd)

        let employee = await NoteHarness(.guard).list()
        #expect(employee.tabs == [.guard])
        #expect(!employee.showsTabs)
        #expect(employee.canAdd)

        let staff = await NoteHarness(.companyRole, permissions: [.employeeListNotes]).list()
        #expect(staff.canView)
        #expect(!staff.canAdd)
        let blocked = await NoteHarness(.companyRole, permissions: [.addNotes]).list()
        #expect(!blocked.canView)
    }

    @Test("a tab asks for its kind of author, and the search is added once typing stops")
    func queries() async {
        let harness = await NoteHarness(.company)
        let model = harness.list()

        await model.start()
        await model.select(.siteSupervisor)
        await model.search(" gate ")

        #expect(harness.notes.queries.get() == [
            NoteListQuery(authorType: .company),
            NoteListQuery(authorType: .siteSupervisor),
            NoteListQuery(authorType: .siteSupervisor, search: "gate"),
        ])
    }

    @Test("opened from a site, the list shows the site's, its supervisors' and its employees' notes of that site")
    func siteNotes() async {
        let harness = await NoteHarness(.company)
        let model = harness.list(initialSite: SiteOption(id: "s-1", name: "Tower A"))
        #expect(model.tabs == [.siteManagement, .siteSupervisor, .guard])
        #expect(model.selectedTab == .siteManagement)
        // The company writes on its own tab only, which a site's notes do not have.
        #expect(!model.canAdd)

        await model.start()
        await model.select(.guard)

        #expect(harness.notes.queries.get() == [
            NoteListQuery(authorType: .siteManagement, siteID: "s-1"),
            NoteListQuery(authorType: .guard, siteID: "s-1"),
        ])
    }

    @Test("a card shows the day in the company's zone, the author, and the employee on the employee tab")
    func card() async {
        let harness = await NoteHarness(.company)
        let model = harness.list()
        await model.select(.guard)

        let card = model.card(for: NoteEntry(id: "n", note: NoteHarness.note("n", author: "u-9", employee: "Ali")))

        #expect(card.title == "Gate")
        #expect(card.badges == [
            NoteCard.Badge(kind: .date, text: "15 Nov 2023"),
            NoteCard.Badge(kind: .author(.guard), text: "Writer u-9"),
            NoteCard.Badge(kind: .employee, text: "Ali"),
        ])
        #expect(!card.canEdit && !card.canDelete)
    }

    @Test("only the author may change or delete a note")
    func ownNotes() async {
        let harness = await NoteHarness(.guard)
        let model = harness.list()
        let own = NoteEntry(id: "n-1", note: NoteHarness.note("n-1", author: harness.userID, employee: "Me"))
        let other = NoteEntry(id: "n-2", note: NoteHarness.note("n-2", author: "someone"))

        let ownCard = model.card(for: own)
        #expect(ownCard.canEdit && ownCard.canDelete)
        // A guard does not see an employee label on their own notes.
        #expect(!ownCard.badges.contains { $0.kind == .employee })

        await model.delete(other)
        #expect(harness.notes.deleted.get().isEmpty)
        await model.delete(own)
        #expect(harness.notes.deleted.get() == ["n-1"])
    }

    @Test("a failed deletion is reported")
    func deleteFailure() async {
        let harness = await NoteHarness(.siteSupervisor)
        harness.notes.deleteOutcome.set(.failure(.noConnection))
        let model = harness.list()

        await model.delete(NoteEntry(id: "n-1", note: NoteHarness.note("n-1", author: harness.userID)))

        #expect(harness.menu.errorText != nil)
        #expect(model.busyNoteID == nil)
    }
}

@Suite("Notes: the form")
@MainActor
struct NoteFormTests {
    @Test("a title and a text are needed, and say so only after Save")
    func validation() async {
        let harness = await NoteHarness(.guard)
        let form = harness.form()

        #expect(form.titleError == nil)
        await form.save()
        #expect(form.titleError == .key(.pleaseEnterTitle))
        #expect(form.descriptionError == .key(.pleaseEnterDescription))
        #expect(form.check.firstInvalidField == .title)
        #expect(harness.notes.saved.get().isEmpty)
        #expect(form.screenTitle == .addCompanyNoteLabel)
    }

    @Test("a new note is dated now, trimmed, and its files stored as documents")
    func create() async throws {
        let harness = await NoteHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/1_gate.pdf")))
        let form = harness.form()
        form.title = "  Gate "
        form.description = " Lock at night "
        form.addFiles([PickedFile(fileName: "gate.pdf", contentType: "application/pdf", data: Data([1, 2]))])

        await form.save()

        #expect(form.isSaved)
        #expect(harness.uploads.requests.get().map(\.folder) == ["document"])
        let draft = try #require(harness.notes.saved.get().first)
        #expect(draft == NoteDraft(
            title: "Gate",
            description: "Lock at night",
            date: "2023-11-14T22:13:20.000Z",
            files: [NoteFile(path: "document/1_gate.pdf", name: "gate.pdf", size: 2, type: "document")]
        ))
    }

    @Test("a change keeps the note's date and its remaining stored files")
    func update() async throws {
        let harness = await NoteHarness(.company)
        var note = NoteHarness.note("n-1", author: harness.userID)
        note.documents = [
            TaskDocument(id: "d-1", name: "a.pdf", fileURL: "document/a.pdf", fileType: "document", fileSize: 5),
            TaskDocument(id: "d-2", fileURL: "document/b.png"),
        ]
        let form = harness.form(note)
        form.removeStoredDocument(at: 0)
        form.description = "Locked"

        await form.save()

        let draft = try #require(harness.notes.saved.get().first)
        #expect(draft.id == "n-1")
        #expect(draft.date == "2023-11-14T21:00:00.000Z")
        #expect(draft.files == [NoteFile(path: "document/b.png", name: "b.png", size: 0)])
        #expect(form.saveTitle == .updateNoteLabel)
    }

    @Test("a failed save stays open and says why; more than five files are refused")
    func failureAndLimit() async {
        let harness = await NoteHarness(.guard)
        harness.notes.saveOutcome.set(.failure(.noConnection))
        let form = harness.form()
        form.title = "Gate"
        form.description = "Lock"

        await form.save()
        #expect(!form.isSaved)
        #expect(harness.menu.errorText != nil)

        let picture = PickedFile(fileName: "a.jpg", contentType: "image/jpeg", data: Data([1]))
        form.addFiles(Array(repeating: picture, count: 6))
        #expect(form.newFiles.count == 5)
        #expect(form.addFilesRefusal() == .key(.fileCountLimit, ["5"]))
    }
}
