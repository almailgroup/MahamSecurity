import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubBroadcastRepository: BroadcastRepository, @unchecked Sendable {
    struct Search: Sendable, Equatable {
        let search: String?
        let page: Int
    }

    let roles = Locked<Result<[PolicyRole], APIError>>(.success([]))
    let sites = Locked<[BroadcastOption]>([])
    let supervisors = Locked<[BroadcastOption]>([])
    let employees = Locked<[BroadcastOption]>([])
    /// Which audience lists were asked for, in order: roles, sites, supervisors, employees.
    let audienceReads = Locked<[String]>([])
    let employeeActiveOnly = Locked<[Bool]>([])
    let pages = Locked<[Int: SentNotificationPage]>([:])
    let searches = Locked<[Search]>([])
    let sent = Locked<[BroadcastNotificationDraft]>([])
    let resent = Locked<[String]>([])
    let writeOutcome = Locked<Result<Void, APIError>>(.success(()))

    func broadcastRoles() async throws -> [PolicyRole] {
        audienceReads.update { $0.append("roles") }
        return try roles.get().get()
    }

    func broadcastSites() async throws -> [BroadcastOption] {
        audienceReads.update { $0.append("sites") }
        return sites.get()
    }

    func broadcastSupervisors() async throws -> [BroadcastOption] {
        audienceReads.update { $0.append("supervisors") }
        return supervisors.get()
    }

    func broadcastEmployees(activeOnly: Bool) async throws -> [BroadcastOption] {
        audienceReads.update { $0.append("employees") }
        employeeActiveOnly.update { $0.append(activeOnly) }
        return employees.get()
    }

    func sentNotifications(search: String?, page: Int, limit: Int) async throws -> SentNotificationPage {
        searches.update { $0.append(Search(search: search, page: page)) }
        return pages.get()[page] ?? SentNotificationPage()
    }

    func sendNotification(_ draft: BroadcastNotificationDraft) async throws {
        sent.update { $0.append(draft) }
        try writeOutcome.get().get()
    }

    func resendNotification(id: String) async throws {
        resent.update { $0.append(id) }
        try writeOutcome.get().get()
    }
}

enum BroadcastSample {
    /// 10:00 on 20 January 2026 in Kuwait.
    static let now = ISO8601DateFormatter().date(from: "2026-01-20T07:00:00Z")!

    static func user(_ accountType: AccountType) -> User {
        var user = HomeSample.user(accountType)
        user.attendanceTimezone = "Asia/Kuwait"
        return user
    }

    static func notification(_ id: String, target: String? = "company") -> SentNotification {
        SentNotification(
            id: id,
            targetType: target,
            title: "Heat warning",
            description: "Drink water often.",
            selectedTargets: [BroadcastTargetName(id: "r-1", name: "Supervisor"), BroadcastTargetName(id: "r-2", name: nil)],
            recipients: [BroadcastRecipient(id: "u-1", name: "Ali"), BroadcastRecipient(id: "u-2", name: ""), BroadcastRecipient(id: "u-3", name: "Sara")],
            recipientCount: 3,
            contents: ["ar": BroadcastNotificationContent(title: "تحذير الحرارة", description: "اشرب الماء كثيرًا.")],
            createdAt: ISO8601DateFormatter().date(from: "2026-01-19T15:30:00Z")
        )
    }

    static let titles: [AppLanguage: String] = [
        .english: "Heat warning", .arabic: "تحذير الحرارة", .hindi: "गर्मी की चेतावनी", .urdu: "گرمی کی وارننگ",
    ]
    static let descriptions: [AppLanguage: String] = [
        .english: "Drink water often.", .arabic: "اشرب الماء كثيرًا.", .hindi: "बार-बार पानी पिएं।", .urdu: "بار بار پانی پیئیں۔",
    ]
}

@MainActor
struct BroadcastHarness {
    let menu: MenuHarness
    let broadcasts = StubBroadcastRepository()
    let changes = BroadcastChangeLog()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: BroadcastSample.user(accountType), permissions: PermissionSet(permissions))
    }

    func list() -> SentNotificationListModel {
        SentNotificationListModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            broadcasts: broadcasts,
            changes: changes,
            timekeeper: Timekeeper(now: { BroadcastSample.now }, sleep: { _ in }),
            now: { BroadcastSample.now }
        )
    }

    func form() -> NotificationBroadcastFormModel {
        NotificationBroadcastFormModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            broadcasts: broadcasts,
            changes: changes
        )
    }

    /// A form with every language filled in.
    func filledForm() -> NotificationBroadcastFormModel {
        let model = form()
        for language in NotificationBroadcastFormModel.languages {
            model.setTitle(BroadcastSample.titles[language]!, for: language)
            model.setDescription(BroadcastSample.descriptions[language]!, for: language)
        }
        return model
    }
}

@MainActor
@Suite("Send notification: the list")
struct SentNotificationListTests {
    @Test("the owner may read and send; staff need the list key to read and both keys to send")
    func access() async {
        let owner = await BroadcastHarness(.company).list()
        #expect(owner.canView && owner.canSend)

        let reader = await BroadcastHarness(.companyRole, permissions: [.companySendNotificationList]).list()
        #expect(reader.canView && !reader.canSend)

        let sender = await BroadcastHarness(.companyRole, permissions: [.companySendNotificationList, .companySendNotificationAdd]).list()
        #expect(sender.canSend)

        let blind = await BroadcastHarness(.companyRole, permissions: [.companySendNotificationAdd]).list()
        #expect(!blind.canView && !blind.canSend)

        #expect(!(await BroadcastHarness(.guard).list()).canView)
    }

    @Test("a card numbers the row and shows the app's language, the audience and the company's time")
    func card() async {
        let model = await BroadcastHarness(.company).list()
        let english = model.card(for: BroadcastSample.notification("n-1"), at: 2, languageCode: "en")
        #expect(english.number == "#3")
        #expect(english.title == "Heat warning" && english.description == "Drink water often.")
        #expect(english.targetTitle == .companyLabel && english.canResend)
        #expect(english.sentAt == "19 Jan 2026, 06:30 PM")

        let arabic = model.card(for: BroadcastSample.notification("n-1"), at: 0, languageCode: "ar")
        #expect(arabic.title == "تحذير الحرارة" && arabic.description == "اشرب الماء كثيرًا.")

        var blank = BroadcastSample.notification("n-2", target: "site")
        blank.title = nil
        blank.description = ""
        blank.createdAt = nil
        let dashes = model.card(for: blank, at: 0, languageCode: "en")
        #expect(dashes.title == "-" && dashes.description == "-" && dashes.sentAt == "-")
        #expect(dashes.targetTitle == .siteSupervisor)

        let reader = await BroadcastHarness(.companyRole, permissions: [.companySendNotificationList]).list()
        #expect(!reader.card(for: BroadcastSample.notification("n-1"), at: 0, languageCode: "en").canResend)
    }

    @Test("the details name the groups and the people reached, and fall back to English per language")
    func details() async {
        let model = await BroadcastHarness(.company).list()
        let details = model.details(for: BroadcastSample.notification("n-1"), languageCode: "en")
        #expect(details.targetTitle == .companyLabel && details.groupTitle == .roles)
        #expect(details.groupNames == "Supervisor, r-2")
        #expect(details.recipientsText(countText: "3 recipient(s)") == "3 recipient(s): Ali, Sara")
        #expect(details.title(in: .arabic) == "تحذير الحرارة")
        #expect(details.title(in: .hindi) == "Heat warning")
        #expect(details.sentAt == "19 Jan 2026, 06:30 PM")

        var employees = BroadcastSample.notification("n-2", target: "guard")
        employees.selectedTargets = []
        employees.recipients = []
        let other = model.details(for: employees, languageCode: "en")
        #expect(other.groupTitle == .employee && other.groupNames == nil)
        #expect(other.recipientsText(countText: "0 recipient(s)") == "0 recipient(s)")

        let sites = model.details(for: BroadcastSample.notification("n-3", target: "site_management"), languageCode: "en")
        #expect(sites.groupTitle == .sitesManagement)
    }

    @Test("a settled search reloads the first page with the trimmed text, and clears to everything")
    func search() async {
        let harness = await BroadcastHarness(.company)
        let model = harness.list()
        await model.start()
        await model.search("heat")
        await model.search("")
        #expect(harness.broadcasts.searches.get() == [
            .init(search: nil, page: 1), .init(search: "heat", page: 1), .init(search: nil, page: 1),
        ])
    }

    @Test("resend asks first, sends the id, says so and loads the list again; a failure says why")
    func resend() async {
        let harness = await BroadcastHarness(.company)
        harness.broadcasts.pages.set([1: SentNotificationPage(notifications: [BroadcastSample.notification("n-1")], total: 1)])
        let model = harness.list()
        await model.start()
        #expect(model.resendQuestion.title == .key(.resendNotificationConfirmationTitle))
        #expect(!model.resendQuestion.isDestructive)

        await model.resend(BroadcastSample.notification("n-1"))
        #expect(harness.broadcasts.resent.get() == ["n-1"])
        #expect(harness.menu.successText == .key(.notificationResentSuccessfully))
        #expect(harness.broadcasts.searches.get().count == 2)

        harness.broadcasts.writeOutcome.set(.failure(.noConnection))
        await model.resend(BroadcastSample.notification("n-1"))
        #expect(harness.menu.errorText == .key(.internetErrorDescription))

        let reader = await BroadcastHarness(.companyRole, permissions: [.companySendNotificationList])
        let readerModel = reader.list()
        await readerModel.resend(BroadcastSample.notification("n-1"))
        readerModel.add()
        #expect(reader.broadcasts.resent.get().isEmpty && reader.menu.pushed.isEmpty)
    }

    @Test("add opens the form; a send loads the list again")
    func add() async {
        let harness = await BroadcastHarness(.company)
        let model = harness.list()
        await model.start()
        model.add()
        #expect(harness.menu.pushed == [.sendNotificationForm])

        await model.reappeared()
        #expect(harness.broadcasts.searches.get().count == 1)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.broadcasts.searches.get().count == 2)
    }
}

@MainActor
@Suite("Send notification: the form")
struct NotificationBroadcastFormTests {
    @Test("roles load first; each audience loads once, and the site choice empties on a change")
    func audiences() async {
        let harness = await BroadcastHarness(.company)
        harness.broadcasts.roles.set(.success([PolicyRole(id: "SUPERVISOR", name: "Supervisor", code: "SUPERVISOR")]))
        harness.broadcasts.sites.set([BroadcastOption(id: "s-1", name: "Tower", email: "tower@example.com"), BroadcastOption(id: "s-2", name: "Mall", email: "")])
        harness.broadcasts.supervisors.set([BroadcastOption(id: "v-1", name: "Omar", email: "omar@example.com"), BroadcastOption(id: "v-2")])
        harness.broadcasts.employees.set([BroadcastOption(id: "e-1", name: "Ravi", email: nil)])
        let model = harness.form()
        await model.start()
        #expect(model.choices == [BroadcastChoice(id: "SUPERVISOR", label: "Supervisor")])
        #expect(model.choiceFieldTitle == .roles && model.choicePrompt == .selectRoles && model.choiceFieldIsMarkedRequired)

        await model.selectTarget(.siteManagement)
        #expect(model.choices.map(\.label) == ["tower@example.com", "Mall"])
        model.setSelection(["s-2"])
        #expect(model.selectionSummary == "Mall")

        await model.selectTarget(.siteSupervisor)
        #expect(model.selectedIDs.isEmpty && model.selectionSummary == nil)
        #expect(model.choices.map(\.label) == ["Omar", "-"])
        #expect(model.noChoicesText == .noSiteSupervisorListFound && !model.choiceFieldIsMarkedRequired)

        await model.selectTarget(.employee)
        #expect(model.choices.map(\.label) == ["Ravi"])
        await model.selectTarget(.siteManagement)
        await model.selectTarget(.company)
        #expect(harness.broadcasts.audienceReads.get() == ["roles", "sites", "supervisors", "employees"])
        #expect(harness.broadcasts.employeeActiveOnly.get() == [true])
    }

    @Test("a failed role load says why and loads again when the audience comes back")
    func retry() async {
        let harness = await BroadcastHarness(.company)
        harness.broadcasts.roles.set(.failure(.noConnection))
        let model = harness.form()
        await model.start()
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
        harness.broadcasts.roles.set(.success([PolicyRole(id: "r-1", name: "Guard lead")]))
        await model.selectTarget(.employee)
        await model.selectTarget(.company)
        #expect(model.choices.map(\.id) == ["r-1"])
    }

    @Test("the picker ticks one by one, and select all ticks or clears every choice")
    func picker() {
        var state = BroadcastPickerState(allIDs: ["a", "b"], chosen: ["a"])
        #expect(!state.isAllChosen && state.isChosen("a"))
        state.toggle("b")
        #expect(state.isAllChosen)
        state.toggleAll()
        #expect(state.chosen.isEmpty)
        state.toggleAll()
        #expect(state.chosen == ["a", "b"])
        state.toggle("a")
        #expect(state.chosen == ["b"])
        #expect(!BroadcastPickerState(allIDs: [], chosen: []).isAllChosen)
    }

    @Test("a typed title needs five characters and a letter, the text ten; the minimum is named")
    func rules() async {
        let model = await BroadcastHarness(.company).form()
        #expect(model.titleError(for: .english) == nil && !model.hasError(in: .english))
        model.setTitle("Hey", for: .english)
        #expect(model.titleError(for: .english) == .key(.titleMinLengthError, ["5"]))
        model.setTitle("12345", for: .english)
        #expect(model.titleError(for: .english) != nil)
        model.setDescription("Short", for: .arabic)
        #expect(model.descriptionError(for: .arabic) == .key(.descriptionMinLengthError, ["10"]))
        #expect(model.hasError(in: .arabic) && !model.hasError(in: .hindi))
        model.setDescription(String(repeating: "a", count: 501), for: .arabic)
        #expect(model.descriptionError(for: .arabic) != nil)
    }

    @Test("send needs every language and a choice; roles go by code, texts trimmed")
    func send() async throws {
        let harness = await BroadcastHarness(.company)
        harness.broadcasts.roles.set(.success([
            PolicyRole(id: "SUPERVISOR", name: "Supervisor", code: "SUPERVISOR"),
            PolicyRole(id: "r-2", name: "Other", code: nil),
        ]))
        let model = harness.filledForm()
        await model.start()
        #expect(!model.canSend)
        model.setSelection(["SUPERVISOR", "r-2"])
        model.setTitle("  Heat warning ", for: .english)
        #expect(model.canSend)
        model.setTitle("", for: .urdu)
        #expect(!model.canSend)
        model.setTitle(BroadcastSample.titles[.urdu]!, for: .urdu)

        await model.send()

        let draft = try #require(harness.broadcasts.sent.get().first)
        #expect(draft.target == .company && draft.roleCodes == ["SUPERVISOR", "r-2"])
        #expect(draft.siteIDs.isEmpty && draft.employeeIDs.isEmpty)
        #expect(draft.contents["en"] == BroadcastNotificationContent(title: "Heat warning", description: "Drink water often."))
        #expect(draft.contents.keys.sorted() == ["ar", "en", "hi", "ur"])
        #expect(harness.menu.successText == .key(.notificationSentSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("Send on an unfinished form shows what is missing in every language and opens the tab that needs it")
    func sendShowsWhatIsMissing() async {
        let empty = await BroadcastHarness(.company).form()
        await empty.send()
        #expect(empty.check.firstInvalidField == .audience)
        #expect(empty.audienceError == .key(.errorExtraInputRequired))
        #expect(empty.titleError(for: .hindi) == .key(.errorExtraInputRequired))
        #expect(empty.hasError(in: .english) && empty.hasError(in: .urdu))

        let harness = await BroadcastHarness(.company)
        harness.broadcasts.roles.set(.success([PolicyRole(id: "SUPERVISOR", name: "Supervisor", code: "SUPERVISOR")]))
        let model = harness.filledForm()
        await model.start()
        model.setSelection(["SUPERVISOR"])
        model.setTitle("", for: .urdu)
        #expect(model.language == .english)

        await model.send()

        #expect(harness.broadcasts.sent.get().isEmpty)
        #expect(model.language == .urdu)
        #expect(model.check.firstInvalidField == .title)
        #expect(model.audienceError == nil)
    }

    @Test("supervisors travel as site ids; a refused send stays; staff need both keys")
    func supervisorsAndFailure() async throws {
        let harness = await BroadcastHarness(.company)
        harness.broadcasts.supervisors.set([BroadcastOption(id: "v-1", name: "Omar")])
        harness.broadcasts.writeOutcome.set(.failure(.noConnection))
        let model = harness.filledForm()
        await model.start()
        await model.selectTarget(.siteSupervisor)
        model.setSelection(["v-1"])
        await model.send()
        let draft = try #require(harness.broadcasts.sent.get().first)
        #expect(draft.target == .siteSupervisor && draft.siteIDs == ["v-1"] && draft.roleCodes.isEmpty)
        #expect(harness.changes.revision == 0)
        #expect(harness.menu.errorText == .key(.internetErrorDescription))

        let reader = await BroadcastHarness(.companyRole, permissions: [.companySendNotificationList]).form()
        #expect(!reader.mayOpen)
        let sender = await BroadcastHarness(.companyRole, permissions: [.companySendNotificationList, .companySendNotificationAdd]).form()
        #expect(sender.mayOpen)
    }
}
