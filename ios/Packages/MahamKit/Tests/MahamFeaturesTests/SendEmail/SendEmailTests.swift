import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubSendEmailRepository: SendEmailRepository, @unchecked Sendable {
    let pages = Locked<[Int: SentEmailPage]>([:])
    let queries = Locked<[SentEmailQuery]>([])
    let sent = Locked<[SendEmailDraft]>([])
    let writeOutcome = Locked<Result<Void, APIError>>(.success(()))

    func sentEmails(_ query: SentEmailQuery, page: Int, limit: Int) async throws -> SentEmailPage {
        queries.update { $0.append(query) }
        return pages.get()[page] ?? SentEmailPage()
    }

    func sendEmail(_ draft: SendEmailDraft) async throws {
        sent.update { $0.append(draft) }
        try writeOutcome.get().get()
    }
}

enum SendEmailSample {
    static func email(_ id: String, target: String? = "company") -> SentEmail {
        SentEmail(
            id: id,
            targetType: target,
            subject: "Heat warning",
            description: "<p>Drink water <strong>often</strong>.</p><ul><li>Rest</li></ul>",
            selectedTargets: [BroadcastTargetName(id: "r-1", name: "Supervisor"), BroadcastTargetName(id: "r-2", name: nil)],
            recipients: [BroadcastRecipient(id: "u-1", name: "Ali"), BroadcastRecipient(id: "u-2", name: ""), BroadcastRecipient(id: "u-3", name: "Sara")],
            recipientCount: 3,
            contents: ["ar": SentEmailContent(subject: "تحذير الحرارة", description: "<p>اشرب الماء كثيرًا.</p>")],
            attachments: [
                SentEmailAttachment(path: "send-email/a.pdf", fileName: "a.pdf"),
                SentEmailAttachment(path: " ", fileName: "lost.pdf"),
                SentEmailAttachment(path: "https://files.example.com/b.png", fileName: nil),
            ],
            createdAt: ISO8601DateFormatter().date(from: "2026-01-19T15:30:00Z")
        )
    }

    static let subjects: [AppLanguage: String] = BroadcastSample.titles
    static let descriptions: [AppLanguage: RichTextDocument] = BroadcastSample.descriptions.mapValues {
        RichTextDocument(html: "<p>\($0)</p>")
    }
}

@MainActor
struct SendEmailHarness {
    let menu: MenuHarness
    let broadcasts = StubBroadcastRepository()
    let emails = StubSendEmailRepository()
    let uploads = StubUploadRepository()
    let changes = SendEmailChangeLog()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: BroadcastSample.user(accountType), permissions: PermissionSet(permissions))
    }

    func list() -> SentEmailListModel {
        SentEmailListModel(
            session: menu.session,
            navigation: menu.navigation,
            emails: emails,
            changes: changes,
            timekeeper: Timekeeper(now: { BroadcastSample.now }, sleep: { _ in }),
            now: { BroadcastSample.now }
        )
    }

    func form() -> SendEmailFormModel {
        SendEmailFormModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            broadcasts: broadcasts,
            emails: emails,
            uploads: uploads,
            changes: changes
        )
    }

    /// A form with every language filled in.
    func filledForm() -> SendEmailFormModel {
        let model = form()
        for language in SendEmailFormModel.languages {
            model.setSubject(SendEmailSample.subjects[language]!, for: language)
            model.setDescription(SendEmailSample.descriptions[language]!, for: language)
        }
        return model
    }
}

@MainActor
@Suite("Send email: the list")
struct SentEmailListTests {
    @Test("the owner may read and send; staff need the list key to read and the add key to send")
    func access() async {
        let owner = await SendEmailHarness(.company).list()
        #expect(owner.canView && owner.canSend)

        let reader = await SendEmailHarness(.companyRole, permissions: [.companySendEmailList]).list()
        #expect(reader.canView && !reader.canSend)

        let sender = await SendEmailHarness(.companyRole, permissions: [.companySendEmailList, .companySendEmailAdd])
        #expect(sender.list().canSend && sender.form().mayOpen)

        let blind = await SendEmailHarness(.companyRole, permissions: [.companySendEmailAdd])
        #expect(!blind.list().canView && !blind.list().canSend && blind.form().mayOpen)

        #expect(!(await SendEmailHarness(.guard).list()).canView)
        #expect(!(await SendEmailHarness(.siteSupervisor).form()).mayOpen)
    }

    @Test("a card numbers the row and shows the subject, the text's words, the files and the company's time")
    func card() async {
        let model = await SendEmailHarness(.company).list()
        let english = model.card(for: SendEmailSample.email("m-1"), at: 2, languageCode: "en")
        #expect(english.number == "#3")
        #expect(english.subject == "Heat warning")
        #expect(english.preview == "Drink water often. Rest")
        #expect(english.targetTitle == .companyLabel && english.attachmentCount == 3)
        #expect(english.sentAt == "19 Jan 2026, 06:30 PM")

        let arabic = model.card(for: SendEmailSample.email("m-1"), at: 0, languageCode: "ar")
        #expect(arabic.subject == "تحذير الحرارة" && arabic.preview == "اشرب الماء كثيرًا.")

        var blank = SendEmailSample.email("m-2", target: "site")
        blank.subject = nil
        blank.description = ""
        blank.attachments = []
        blank.createdAt = nil
        let dashes = model.card(for: blank, at: 0, languageCode: "en")
        #expect(dashes.subject == "-" && dashes.preview == "-" && dashes.sentAt == "-")
        #expect(dashes.targetTitle == .siteSupervisor && dashes.attachmentCount == 0)
    }

    @Test("the details name the groups, the people reached and the stored files, per language")
    func details() async {
        let model = await SendEmailHarness(.company).list()
        let details = model.details(for: SendEmailSample.email("m-1"), languageCode: "en")
        #expect(details.targetTitle == .companyLabel && details.groupTitle == .roles)
        #expect(details.groupNames == "Supervisor, r-2")
        #expect(details.recipientNames == "Ali, Sara" && details.recipientCount == 3)
        #expect(details.subject(in: .arabic) == "تحذير الحرارة")
        #expect(details.subject(in: .hindi) == "Heat warning")
        #expect(details.description(in: .arabic)?.plainText == "اشرب الماء كثيرًا.")
        #expect(details.description(in: .urdu)?.hasText == true)
        #expect(details.sentAt == "19 Jan 2026, 06:30 PM")
        #expect(details.attachments.map(\.name) == ["a.pdf", "b.png"])
        #expect(details.attachments.map(\.kind) == [.document, .image])

        var employees = SendEmailSample.email("m-2", target: "guard")
        employees.selectedTargets = []
        employees.description = nil
        let other = model.details(for: employees, languageCode: "en")
        #expect(other.groupTitle == .employee && other.groupNames == nil)
        #expect(other.description(in: .english) == nil)
    }

    @Test("search, the audience and the days reach the list; clear drops the filters but keeps the search")
    func filters() async {
        let harness = await SendEmailHarness(.company)
        let model = harness.list()
        await model.start()
        await model.search("heat")
        var draft = model.makeFilterDraft()
        #expect(!draft.dates.canClear && draft.target == nil)
        #expect(SentEmailFilterDraft.targets.map(SentEmailFilterDraft.title) == [.all, .companyLabel, .sitesManagement, .siteSupervisor, .employee])
        draft.target = .siteSupervisor
        draft.dates.setFromDate(ISO8601DateFormatter().date(from: "2026-01-05T09:00:00Z"))
        await model.apply(draft)
        #expect(model.isFilterApplied && model.makeFilterDraft().dates.canClear)
        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.emails.queries.get() == [
            SentEmailQuery(),
            SentEmailQuery(search: "heat"),
            SentEmailQuery(search: "heat", target: .siteSupervisor, fromDate: "2026-01-05"),
            SentEmailQuery(search: "heat"),
        ])
    }

    @Test("add opens the form; a send loads the list again")
    func add() async {
        let harness = await SendEmailHarness(.company)
        let model = harness.list()
        await model.start()
        model.add()
        #expect(harness.menu.pushed == [.sendEmailForm])

        await model.reappeared()
        #expect(harness.emails.queries.get().count == 1)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.emails.queries.get().count == 2)

        let reader = await SendEmailHarness(.companyRole, permissions: [.companySendEmailList])
        reader.list().add()
        #expect(reader.menu.pushed.isEmpty)
    }
}

@MainActor
@Suite("Send email: the form")
struct SendEmailFormTests {
    @Test("every audience lists names; employees include the inactive ones; the site choice empties on a change")
    func audiences() async {
        let harness = await SendEmailHarness(.company)
        harness.broadcasts.roles.set(.success([PolicyRole(id: "SUPERVISOR", name: "Supervisor", code: "SUPERVISOR")]))
        harness.broadcasts.sites.set([BroadcastOption(id: "s-1", name: "Tower", email: "tower@example.com")])
        harness.broadcasts.supervisors.set([BroadcastOption(id: "v-1", name: "Omar"), BroadcastOption(id: "v-2")])
        harness.broadcasts.employees.set([BroadcastOption(id: "e-1", name: "Ravi", email: "ravi@example.com")])
        let model = harness.form()
        await model.start()
        #expect(model.choices == [BroadcastChoice(id: "SUPERVISOR", label: "Supervisor")])
        #expect(model.choiceFieldTitle == .roles && model.choicePrompt == .selectRoles)

        await model.selectTarget(.siteManagement)
        #expect(model.choices.map(\.label) == ["Tower"])
        model.setSelection(["s-1"])
        #expect(model.selectionSummary == "Tower")

        await model.selectTarget(.siteSupervisor)
        #expect(model.selectedIDs.isEmpty && model.choices.map(\.label) == ["Omar", "-"])
        #expect(model.noChoicesText == .siteSupervisorList)

        await model.selectTarget(.employee)
        #expect(model.choices.map(\.label) == ["Ravi"])
        #expect(model.choiceFieldTitle == .selectEmployee && model.noChoicesText == .noEmployeesFound)
        #expect(harness.broadcasts.employeeActiveOnly.get() == [false])
    }

    @Test("a typed subject needs five characters and a letter, the text's words ten")
    func rules() async {
        let model = await SendEmailHarness(.company).form()
        #expect(model.subjectError(for: .english) == nil && !model.hasError(in: .english))
        model.setSubject("Hey", for: .english)
        #expect(model.subjectError(for: .english) == .key(.subjectMinLengthError, ["5"]))
        model.setDescription(RichTextDocument(html: "<p><strong>Short</strong></p>"), for: .arabic)
        #expect(model.descriptionError(for: .arabic) == .key(.descriptionMinLengthError, ["10"]))
        #expect(model.hasError(in: .arabic) && !model.hasError(in: .hindi))
        model.setDescription(RichTextDocument(html: "<p>" + String(repeating: "a", count: 5001) + "</p>"), for: .arabic)
        #expect(model.descriptionError(for: .arabic) != nil)
        model.setDescription(RichTextDocument(html: "<p>Long enough text</p>"), for: .arabic)
        #expect(model.descriptionError(for: .arabic) == nil)
    }

    @Test("files keep to six of the allowed kinds and can be taken off")
    func files() async {
        let harness = await SendEmailHarness(.company)
        let model = harness.form()
        model.addFiles([PickedFile(fileName: "a.doc", contentType: "application/msword", data: Data([1]))])
        #expect(model.files.isEmpty && harness.menu.errorText == .key(.filesUnsupportedTypeDesc))
        let pictures = (1...7).map { PickedFile(fileName: "p\($0).png", contentType: "image/png", data: Data([1])) }
        model.addFiles(pictures)
        #expect(model.files.count == 6 && model.remainingFiles == 0)
        #expect(model.addFilesRefusal() == FilePickRules.countLimit(6))
        model.removeFile(id: model.files[0].id)
        #expect(model.files.count == 5 && model.addFilesRefusal() == nil)
    }

    @Test("send stores the files, then posts every language as HTML with the roles' codes")
    func send() async throws {
        let harness = await SendEmailHarness(.company)
        harness.broadcasts.roles.set(.success([
            PolicyRole(id: "SUPERVISOR", name: "Supervisor", code: "SUPERVISOR"),
            PolicyRole(id: "r-2", name: "Other", code: nil),
        ]))
        harness.uploads.outcome.set(.success(UploadedFile(key: "send-email/1_a.pdf")))
        let model = harness.filledForm()
        await model.start()
        #expect(!model.canSend)
        model.setSelection(["SUPERVISOR", "r-2"])
        model.setSubject("  Heat warning ", for: .english)
        #expect(model.canSend)
        model.setSubject("", for: .urdu)
        #expect(!model.canSend)
        model.setSubject(SendEmailSample.subjects[.urdu]!, for: .urdu)
        model.addFiles([PickedFile(fileName: "a.pdf", contentType: "application/pdf", data: Data([1, 2, 3]))])

        await model.send()

        #expect(harness.uploads.requests.get().map(\.folder) == ["send-email"])
        let draft = try #require(harness.emails.sent.get().first)
        #expect(draft.target == .company && draft.roleCodes == ["SUPERVISOR", "r-2"])
        #expect(draft.siteIDs.isEmpty && draft.employeeIDs.isEmpty)
        #expect(draft.contents["en"] == SentEmailContent(subject: "Heat warning", description: SendEmailSample.descriptions[.english]!.html))
        #expect(draft.contents.keys.sorted() == ["ar", "en", "hi", "ur"])
        #expect(draft.attachments == [SendEmailAttachmentDraft(path: "send-email/1_a.pdf", fileName: "a.pdf", mimeType: "application/pdf", size: 3)])
        #expect(harness.menu.successText == .key(.emailSentSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("Send on an unfinished email shows what is missing and opens the language that needs it")
    func sendShowsWhatIsMissing() async {
        let empty = await SendEmailHarness(.company).form()
        await empty.send()
        #expect(empty.check.firstInvalidField == .audience)
        #expect(empty.audienceError == .key(.errorExtraInputRequired))
        #expect(empty.subjectError(for: .arabic) == .key(.errorExtraInputRequired))

        let harness = await SendEmailHarness(.company)
        harness.broadcasts.roles.set(.success([PolicyRole(id: "SUPERVISOR", name: "Supervisor", code: "SUPERVISOR")]))
        let model = harness.filledForm()
        await model.start()
        model.setSelection(["SUPERVISOR"])
        model.setSubject("", for: .hindi)

        await model.send()

        #expect(harness.emails.sent.get().isEmpty)
        #expect(model.language == .hindi)
        #expect(model.check.firstInvalidField == .title)
    }

    @Test("a failed upload sends nothing and says why; supervisors travel as site ids")
    func failures() async throws {
        let harness = await SendEmailHarness(.company)
        harness.broadcasts.supervisors.set([BroadcastOption(id: "v-1", name: "Omar")])
        harness.uploads.outcome.set(.failure(.noConnection))
        let model = harness.filledForm()
        await model.start()
        await model.selectTarget(.siteSupervisor)
        model.setSelection(["v-1"])
        model.addFiles([PickedFile(fileName: "a.pdf", contentType: "application/pdf", data: Data([1]))])
        await model.send()
        #expect(harness.emails.sent.get().isEmpty)
        #expect(harness.menu.errorText == .key(.internetErrorDescription))

        model.removeFile(id: model.files[0].id)
        await model.send()
        let draft = try #require(harness.emails.sent.get().first)
        #expect(draft.target == .siteSupervisor && draft.siteIDs == ["v-1"] && draft.attachments.isEmpty)
        #expect(harness.changes.revision == 1)
    }
}
