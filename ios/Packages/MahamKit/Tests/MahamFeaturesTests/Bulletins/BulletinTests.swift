import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubBulletinRepository: BulletinRepository, @unchecked Sendable {
    struct ListRequest: Sendable, Equatable {
        let kind: BulletinKind
        let query: BulletinListQuery
        let page: Int
    }

    enum Action: Sendable, Equatable {
        case delete(BulletinKind, String)
        case toggle(BulletinKind, String)
    }

    let listRequests = Locked<[ListRequest]>([])
    let listPages = Locked<[Int: Result<BulletinPage, APIError>]>([:])
    let rolesOutcome = Locked<Result<[PolicyRole], APIError>>(.success(BulletinSample.roles))
    let roleCalls = Locked(0)
    let saved = Locked<[BulletinDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let actions = Locked<[Action]>([])
    let actionOutcome = Locked<Result<Void, APIError>>(.success(()))

    func bulletins(_ kind: BulletinKind, query: BulletinListQuery, page: Int, limit: Int) async throws -> BulletinPage {
        listRequests.update { $0.append(ListRequest(kind: kind, query: query, page: page)) }
        return try listPages.get()[page]?.get() ?? BulletinPage()
    }

    func bulletinRoles() async throws -> [PolicyRole] {
        roleCalls.update { $0 += 1 }
        return try rolesOutcome.get().get()
    }

    func saveBulletin(_ kind: BulletinKind, draft: BulletinDraft) async throws {
        saved.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func deleteBulletin(_ kind: BulletinKind, id: String) async throws {
        actions.update { $0.append(.delete(kind, id)) }
        try actionOutcome.get().get()
    }

    func toggleBulletinStatus(_ kind: BulletinKind, id: String) async throws {
        actions.update { $0.append(.toggle(kind, id)) }
        try actionOutcome.get().get()
    }
}

enum BulletinSample {
    static let roles = [
        PolicyRole(id: "r-1", name: "Supervisor", code: "SUPERVISOR"),
        PolicyRole(id: "r-2", name: "Human resources", code: "HR"),
        PolicyRole(id: "r-3", name: "Driver", code: nil),
    ]

    static func bulletin(
        _ id: String = "n-1",
        status: Int = 1,
        targetType: Int = 5,
        roleCodes: [String] = [],
        documents: [TaskDocument] = []
    ) -> Bulletin {
        Bulletin(
            id: id,
            title: LocalizedText(["en": "Holiday notice", "ar": "إشعار عطلة", "hi": "छुट्टी सूचना", "ur": "چھٹی کا نوٹس"]),
            details: LocalizedText([
                "en": "<p>The office is <strong>closed</strong> on Sunday.</p>",
                "ar": "<p>المكتب مغلق يوم الأحد للصيانة.</p>",
                "hi": "<p>कार्यालय रविवार को बंद रहेगा।</p>",
                "ur": "<p>دفتر اتوار کو بند رہے گا۔</p>",
            ]),
            targetType: targetType,
            roleCodes: roleCodes,
            documents: documents,
            status: status,
            createdAt: HomeSample.date("2023-11-14T06:30:00Z"),
            createdBy: BulletinAuthor(id: "u-1", name: "Acme Security")
        )
    }

    static func page(_ items: [Bulletin]) -> Result<BulletinPage, APIError> {
        .success(BulletinPage(bulletins: items, total: items.count))
    }
}

/// A signed-in session with the news and announcement models and what they talk to.
@MainActor
struct BulletinHarness {
    let menu: MenuHarness
    let bulletins = StubBulletinRepository()
    let uploads = StubUploadRepository()
    let changes = BulletinChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    func list(_ kind: BulletinKind = .news, _ scope: BulletinListQuery.Scope) -> BulletinListModel {
        BulletinListModel(
            kind: kind,
            scope: scope,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            bulletins: bulletins,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ kind: BulletinKind = .news, _ bulletin: Bulletin? = nil) -> BulletinFormModel {
        BulletinFormModel(
            arguments: BulletinFormArguments(kind: kind, bulletin: bulletin),
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            bulletins: bulletins,
            uploads: uploads,
            changes: changes
        )
    }
}

@Suite("News and announcements: lists")
@MainActor
struct BulletinListModelTests {
    @Test("the owner manages everything; a staff role as its permissions say; the own list only reads")
    func permissions() async {
        let owner = await BulletinHarness(.company).list(.news, .created)
        #expect(owner.canView && owner.canAdd && owner.canEdit && owner.canDelete && owner.canChangeStatus)
        #expect(owner.showsActions && owner.hasFilter)

        let staff = await BulletinHarness(.companyRole, permissions: [.announcementCreateList, .deleteAnnouncement])
            .list(.announcement, .created)
        #expect(staff.canView && staff.canDelete)
        #expect(!staff.canAdd && !staff.canEdit && !staff.canChangeStatus)

        let blocked = await BulletinHarness(.companyRole, permissions: [.newsCreateList]).list(.announcement, .created)
        #expect(!blocked.canView)

        let guardList = await BulletinHarness(.guard).list(.news, .assigned)
        #expect(guardList.canView)
        #expect(!guardList.canAdd && !guardList.showsActions && !guardList.hasFilter)
        #expect(guardList.title == .myNews)
    }

    @Test("My News and My Announcements open one reader on their own tab; each tab reads its own list")
    func reader() async {
        #expect(BulletinReader.tabs == [.news, .announcement])
        #expect(BulletinReader.tab(for: .myNews) == .news)
        #expect(BulletinReader.tab(for: .myAnnouncements) == .announcement)
        #expect(BulletinReader.tab(for: .manageNews) == nil)
        #expect(BulletinKind.news.tabTitle == .newsTitle)
        #expect(BulletinKind.announcement.tabTitle == .announcementsTab)

        let harness = await BulletinHarness(.guard)
        await harness.list(.news, .assigned).start()
        await harness.list(.announcement, .assigned).start()
        #expect(harness.bulletins.listRequests.get().map(\.kind) == [.news, .announcement])
        #expect(harness.bulletins.listRequests.get().allSatisfy { $0.query.scope == .assigned })
    }

    @Test("a list without permission asks for nothing")
    func deniedLoadsNothing() async {
        let harness = await BulletinHarness(.companyRole)
        let model = harness.list(.news, .created)

        await model.start()

        #expect(harness.bulletins.listRequests.get().isEmpty)
    }

    @Test("the filter sheet names the list it filters")
    func filterSubtitle() {
        #expect(BulletinKind.news.filterSubtitle == .newsTitle)
        #expect(BulletinKind.announcement.filterSubtitle == .announcement)
    }

    @Test("the search is trimmed and lower-cased, and the filters reach the query")
    func searchAndFilters() async {
        let harness = await BulletinHarness(.company)
        harness.bulletins.listPages.update { $0[1] = BulletinSample.page([BulletinSample.bulletin()]) }
        let model = harness.list(.announcement, .created)

        await model.start()
        #expect(model.list.items.map(\.id) == ["n-1"])
        #expect(harness.bulletins.listRequests.get().last == .init(kind: .announcement, query: BulletinListQuery(scope: .created), page: 1))

        await model.search("  Holiday ")
        #expect(harness.bulletins.listRequests.get().last?.query.search == "holiday")

        await model.apply(BulletinFilters(audience: .siteManagement, status: Bulletin.inactiveStatus))
        #expect(model.isFilterApplied)
        #expect(harness.bulletins.listRequests.get().last?.query == BulletinListQuery(
            scope: .created, search: "holiday", audience: .siteManagement, status: 2
        ))

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.bulletins.listRequests.get().last?.query.status == nil)
    }

    @Test("switching an item off changes its row and says so; deleting removes it")
    func toggleAndDelete() async {
        let harness = await BulletinHarness(.company)
        harness.bulletins.listPages.update {
            $0[1] = BulletinSample.page([BulletinSample.bulletin("n-1"), BulletinSample.bulletin("n-2")])
        }
        let model = harness.list(.news, .created)
        await model.start()

        await model.toggleStatus(of: model.list.items[0])
        #expect(model.list.items[0].bulletin.status == Bulletin.inactiveStatus)
        #expect(harness.menu.successText == .key(.statusChanged))

        await model.delete(model.list.items[1])
        #expect(model.list.items.map(\.id) == ["n-1"])
        #expect(harness.menu.successText == .key(.newsDeletedSuccessfully))
        #expect(harness.bulletins.actions.get() == [.toggle(.news, "n-1"), .delete(.news, "n-2")])
    }

    @Test("adding and editing open the form for the list's kind")
    func navigation() async {
        let harness = await BulletinHarness(.company)
        let model = harness.list(.announcement, .created)
        let entry = BulletinEntry(id: "n-1", bulletin: BulletinSample.bulletin())

        model.add()
        model.edit(entry)

        #expect(harness.menu.pushed == [
            .bulletinForm(BulletinFormArguments(kind: .announcement)),
            .bulletinForm(BulletinFormArguments(kind: .announcement, bulletin: entry.bulletin)),
        ])
        #expect(Route.bulletinForm(BulletinFormArguments(kind: .announcement)).title == .addAnnouncement)
        #expect(Route.bulletinForm(BulletinFormArguments(kind: .news, bulletin: entry.bulletin)).title == .updateNews)
    }

    @Test("a saved item reloads the company's list when it comes back")
    func reloadAfterSave() async {
        let harness = await BulletinHarness(.company)
        let model = harness.list(.news, .created)
        await model.start()
        let before = harness.bulletins.listRequests.get().count

        await model.reappeared()
        #expect(harness.bulletins.listRequests.get().count == before)

        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.bulletins.listRequests.get().count == before + 1)
    }

    @Test("the card and the sheet show the language, the author and the files")
    func cardAndDetails() async {
        let harness = await BulletinHarness(.guard)
        let item = BulletinSample.bulletin(
            status: 2,
            targetType: 3,
            roleCodes: ["Supervisor", " "],
            documents: [TaskDocument(id: "d-1", name: "notice.pdf", fileURL: "https://cdn.example/notice.pdf"), TaskDocument()]
        )
        let model = harness.list(.announcement, .assigned)
        let entry = BulletinEntry(id: "n-1", bulletin: item)

        let card = model.card(for: entry, language: .arabic)
        #expect(card.title == "إشعار عطلة")
        #expect(!card.isActive)
        #expect(card.audience == .company)
        #expect(card.createdText == "14 Nov 2023, 09:30 AM")
        #expect(card.roleNames == ["Supervisor"])
        #expect(card.authorName == "Acme Security")
        #expect(card.documentCount == 2)
        #expect(card.text?.plainText == "المكتب مغلق يوم الأحد للصيانة.")

        let details = model.details(for: entry)
        #expect(details.kind == .announcement)
        #expect(details.content(in: .urdu).title == "چھٹی کا نوٹس")
        #expect(details.attachments.map(\.name) == ["notice.pdf"])
        #expect(details.attachments.first?.kind == .document)
    }
}

@Suite("News and announcements: the form")
@MainActor
struct BulletinFormTests {
    private func fill(_ form: BulletinFormModel) {
        for language in BulletinFormModel.languages {
            form.setTitle("Office closed", for: language)
            form.setDescription(RichTextDocument(html: "<p>Closed for maintenance</p>"), for: language)
        }
    }

    @Test("adding needs the add permission and editing the edit permission")
    func permissions() async {
        let staff = await BulletinHarness(.companyRole, permissions: [.newsCreateList, .addNews])
        #expect(staff.form(.news).mayOpen)
        #expect(!staff.form(.news, BulletinSample.bulletin()).mayOpen)
        #expect(!staff.form(.announcement).mayOpen)
        let owner = await BulletinHarness(.company)
        #expect(owner.form(.announcement, BulletinSample.bulletin()).mayOpen)
    }

    @Test("every language and a role are needed before an item is complete; Create stays tappable")
    func validation() async {
        let harness = await BulletinHarness(.company)
        let form = harness.form()
        await form.start()
        #expect(form.audience == .company)
        #expect(!form.canSave && form.isSaveAvailable)

        fill(form)
        #expect(!form.canSave)

        form.toggle(form.roleOptions[1])
        #expect(form.canSave)

        await form.selectAudience(.employee)
        form.setTitle("Hi", for: .urdu)
        #expect(!form.canSave)
        #expect(form.titleError(for: .urdu) == .key(.titleMinLengthError, ["5"]))
        #expect(form.hasError(in: .urdu))
        #expect(!form.hasError(in: .english))

        form.setDescription(RichTextDocument(html: "<p>Short</p>"), for: .hindi)
        #expect(form.descriptionError(for: .hindi) == .key(.descriptionMinLengthError, ["10"]))
        form.setDescription(RichTextDocument(html: "<p>12345678901</p>"), for: .hindi)
        #expect(form.descriptionError(for: .hindi) == .key(.pleaseEnterAValidInput))
    }

    @Test("an early tap on Create brings the first unfinished language forward and shows what is missing")
    func createShowsWhatIsMissing() async {
        let harness = await BulletinHarness(.company)
        let form = harness.form()
        await form.start()
        fill(form)
        form.setTitle("", for: .hindi)
        form.language = .urdu
        #expect(form.rolesError == nil)

        await form.save()

        #expect(harness.bulletins.saved.get().isEmpty)
        #expect(form.language == .hindi)
        #expect(form.check.firstInvalidField == .content)
        #expect(form.titleError(for: .hindi) == .key(.errorExtraInputRequired))
        #expect(form.rolesError == .key(.errorExtraInputRequired))
        form.setTitle("Hindi title", for: .hindi)
        await form.save()
        #expect(form.check.firstInvalidField == .roles)
        form.toggle(form.roleOptions[1])
        #expect(form.rolesError == nil && form.canSave)
    }

    @Test("All stands alone, and the codes sent are each role's code, else its id")
    func roles() async {
        let harness = await BulletinHarness(.company)
        let form = harness.form()
        await form.start()

        form.toggle(form.roleOptions[1])
        form.toggle(form.roleOptions[3])
        #expect(form.selectedRoleNames == ["Supervisor", "Driver"])
        #expect(form.roleCodes == ["SUPERVISOR", "r-3"])

        form.toggle(form.roleOptions[0])
        #expect(form.hasAllRoles)
        #expect(form.roleCodes == ["all"])

        await form.selectAudience(.siteSupervisor)
        #expect(form.roleCodes.isEmpty)
        #expect(!form.showsRoles)
    }

    @Test("an item's roles are found again by name when the roles arrive")
    func editRoles() async {
        let harness = await BulletinHarness(.company)
        let form = harness.form(.news, BulletinSample.bulletin(targetType: 3, roleCodes: ["Human resources"]))

        await form.start()

        #expect(form.selectedRoleNames == ["Human resources"])
        #expect(form.roleCodes == ["HR"])
    }

    @Test("saving stores the new files in the kind's folder and sends the kept ones with them")
    func save() async throws {
        let harness = await BulletinHarness(.company)
        harness.uploads.outcome.set(.success(UploadedFile(key: "announcement/2_photo.jpg", thumbnailKey: "announcement/thumbnail/2_photo.webp")))
        let stored = [
            TaskDocument(id: "d-1", name: "old.pdf", fileURL: "announcement/old.pdf", fileType: "application/pdf", fileSize: 99),
            TaskDocument(id: "d-2", name: "gone.png", fileURL: "announcement/gone.png"),
        ]
        let item = BulletinSample.bulletin("a-1", targetType: 8, documents: stored)
        let form = harness.form(.announcement, item)
        harness.menu.navigation.push(.bulletinForm(BulletinFormArguments(kind: .announcement, bulletin: item)))
        await form.start()
        form.removeStoredDocument(at: 1)
        form.addFiles([PickedFile(fileName: "photo.jpg", contentType: "image/jpeg", data: Data([1, 2, 3]))])
        form.setTitle("Office closed", for: .hindi)

        #expect(form.canSave)
        await form.save()

        #expect(harness.uploads.requests.get().map(\.folder) == ["announcement"])
        let draft = try #require(harness.bulletins.saved.get().first)
        #expect(draft.id == "a-1")
        #expect(draft.audience == .siteSupervisor)
        #expect(draft.roleCodes.isEmpty)
        #expect(draft.titles == ["en": "Holiday notice", "ar": "إشعار عطلة", "hi": "Office closed", "ur": "چھٹی کا نوٹس"])
        // Untouched descriptions go back exactly as they came.
        #expect(draft.descriptions["en"] == "<p>The office is <strong>closed</strong> on Sunday.</p>")
        #expect(draft.files == [
            BulletinFile(fileURL: "announcement/old.pdf", name: "old.pdf", fileType: "application/pdf", fileSize: 99),
            BulletinFile(
                fileURL: "announcement/2_photo.jpg",
                name: "photo.jpg",
                fileType: "image/jpeg",
                fileSize: 3,
                thumbnail: "announcement/thumbnail/2_photo.webp"
            ),
        ])
        #expect(harness.menu.successText == .key(.announcementUpdatedSuccessfully))
        #expect(harness.changes.revision == 1)
        #expect(harness.menu.pushed.isEmpty)
    }

    @Test("a new item sends no id, and a failure keeps the form open")
    func createFailure() async {
        let harness = await BulletinHarness(.company)
        harness.bulletins.saveOutcome.set(.failure(.noConnection))
        let form = harness.form(.news)
        harness.menu.navigation.push(.bulletinForm(BulletinFormArguments(kind: .news)))
        await form.start()
        fill(form)
        await form.selectAudience(.employee)

        await form.save()

        #expect(harness.bulletins.saved.get().first?.id == nil)
        #expect(harness.menu.errorText != nil)
        #expect(harness.menu.pushed.count == 1)
        #expect(harness.changes.revision == 0)
    }

    @Test("files beyond six, of another type or too large are refused")
    func files() async {
        let harness = await BulletinHarness(.company)
        let form = harness.form()
        let picture = PickedFile(fileName: "a.png", contentType: "image/png", data: Data([1]))

        form.addFiles([PickedFile(fileName: "a.doc", contentType: "application/msword", data: Data([1]))])
        #expect(form.newFiles.isEmpty)
        #expect(harness.menu.errorText == .key(.filesUnsupportedTypeDesc))

        form.addFiles(Array(repeating: picture, count: 7))
        #expect(form.newFiles.count == 6)
        #expect(form.addFilesRefusal() == .key(.fileCountLimit, ["6"]))
    }
}
