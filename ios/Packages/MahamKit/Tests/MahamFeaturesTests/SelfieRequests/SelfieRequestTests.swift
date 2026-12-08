import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

final class StubSelfieRequestRepository: SelfieRequestRepository, @unchecked Sendable {
    let queries = Locked<[SelfieRequestQuery]>([])
    let pages = Locked<[Int: Result<SelfieRequestPage, APIError>]>([:])
    let exports = Locked<[SelfieRequestQuery]>([])
    let historyOutcome = Locked<Result<SelfieRequestHistory, APIError>>(.success(SelfieRequestHistory()))
    let reviews = Locked<[SelfieReviewDraft]>([])
    let revokes = Locked<[String]>([])
    let sent = Locked<[SelfieReminderTarget]>([])
    let outcome = Locked<Result<Void, APIError>>(.success(()))
    let employees = Locked<[EmployeeOption]>([EmployeeOption(id: "g-1", name: "Ali"), EmployeeOption(id: "g-2", name: "Bilal")])
    let options = Locked<[PenaltyOption]>([])
    let optionLoads = Locked(0)

    func requests(_ query: SelfieRequestQuery, page: Int, limit: Int) async throws -> SelfieRequestPage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? SelfieRequestPage()
    }

    func exportRequests(_ query: SelfieRequestQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append(query) }
        return Data("file".utf8)
    }

    func history(id: String) async throws -> SelfieRequestHistory {
        try historyOutcome.get().get()
    }

    func review(id: String, _ draft: SelfieReviewDraft) async throws {
        reviews.update { $0.append(draft) }
        try outcome.get().get()
    }

    func revoke(id: String, reason: String, attendance: SelfieRevokeAttendance?) async throws {
        revokes.update { $0.append("\(id)|\(reason)|\(attendance?.rawValue ?? "-")") }
        try outcome.get().get()
    }

    func sendReminder(to target: SelfieReminderTarget) async throws {
        sent.update { $0.append(target) }
        try outcome.get().get()
    }

    func checkedInEmployees() async throws -> [EmployeeOption] { employees.get() }

    func activePenaltyOptions() async throws -> [PenaltyOption] {
        optionLoads.update { $0 += 1 }
        return options.get()
    }
}

enum SelfieSample {
    static func request(
        _ id: String = "sr-1",
        status: SelfieRequestStatus = .missed,
        siteStatus: Int? = nil,
        companyStatus: Int? = nil,
        decision: SelfieReviewDecision? = nil,
        action: SelfieReviewAction? = nil,
        isDayFinal: Bool? = nil,
        revoked: Bool? = nil,
        hasPrevious: Bool? = nil
    ) -> SelfieRequest {
        SelfieRequest(
            id: id,
            sentAt: HomeSample.date("2023-11-14T18:00:00Z"),
            deadlineAt: HomeSample.date("2023-11-14T18:10:00Z"),
            graceDeadlineAt: HomeSample.date("2023-11-14T18:15:00Z"),
            guardReason: "Phone died",
            reviewNotes: decision == nil ? nil : "Checked",
            reviewedAt: decision == nil ? nil : HomeSample.date("2023-11-14T19:00:00Z"),
            source: 1,
            companyPenaltyAmount: action == .penalty ? 5 : nil,
            reviewDecision: decision?.rawValue,
            reviewAction: action?.rawValue,
            siteStatus: siteStatus,
            companyStatus: companyStatus,
            status: status.rawValue,
            employee: SelfieRequestParty(id: "g-1", name: "Ali"),
            site: SelfieRequestParty(id: "s-1", name: "Tower A"),
            shift: SelfieRequestShift(name: "Morning", startTime: "08:00", endTime: "16:00"),
            isDayFinalAttendanceAction: isDayFinal,
            dayFinalRevoked: revoked,
            hasPreviousDayFinalAction: hasPrevious
        )
    }
}

@MainActor
struct SelfieHarness {
    let menu: MenuHarness
    let requests = StubSelfieRequestRepository()
    let directory = StubDirectoryRepository()
    let changes = SelfieRequestChangeLog()
    let files = StubExportFileStore()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var pushed: [Route] { menu.pushed }

    func list() -> SelfieRequestListModel {
        SelfieRequestListModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            requests: requests,
            directory: directory,
            changes: changes,
            files: files,
            timekeeper: time.running
        )
    }

    func review(_ request: SelfieRequest = SelfieSample.request(), decision: SelfieReviewDecision) -> SelfieReviewModel {
        SelfieReviewModel(
            request: request,
            decision: decision,
            messages: menu.messages,
            requests: requests,
            reasons: menu.session.recentReasons
        )
    }

    func revoke(_ request: SelfieRequest) -> SelfieRevokeModel {
        SelfieRevokeModel(request: request, messages: menu.messages, requests: requests)
    }

    func send() -> SendSelfieReminderModel {
        SendSelfieReminderModel(messages: menu.messages, requests: requests, directory: directory)
    }

    func details(_ request: SelfieRequest) -> SelfieRequestDetailsModel {
        SelfieRequestDetailsModel(
            request: request,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            requests: requests,
            changes: changes,
            timekeeper: time.running
        )
    }
}

@Suite("Selfie requests: the review rules")
struct SelfieRequestRuleTests {
    @Test("the steps read missing values from the reviewers and the decision")
    func steps() {
        var request = SelfieSample.request()
        #expect(SelfieRequestRules.steps(of: request) == SelfieRequestSteps(site: 1, company: 1))
        request.siteReviewedBy = "ss-1"
        #expect(SelfieRequestRules.steps(of: request).site == 2)
        request.actionStatus = 2
        request.reviewDecision = 2
        #expect(SelfieRequestRules.steps(of: request).company == 3)
        request.companyStatus = 1
        #expect(SelfieRequestRules.steps(of: request).company == 1)
    }

    @Test("a site supervisor recommends first; the company decides after, or at once on a reason or escalation")
    func whoReviews() {
        let fresh = SelfieSample.request()
        #expect(SelfieRequestRules.mayReview(fresh, accountType: .siteSupervisor, listType: .missed))
        #expect(!SelfieRequestRules.mayReview(fresh, accountType: .company, listType: .missed))
        #expect(!SelfieRequestRules.mayReview(fresh, accountType: .siteSupervisor, listType: .resolved))

        let recommended = SelfieSample.request(siteStatus: 3)
        #expect(SelfieRequestRules.mayReview(recommended, accountType: .companyRole, listType: .missed))
        #expect(!SelfieRequestRules.mayReview(recommended, accountType: .siteSupervisor, listType: .missed))

        let escalated = SelfieSample.request(siteStatus: 4)
        #expect(SelfieRequestRules.mayReview(escalated, accountType: .company, listType: .missed))

        let reason = SelfieSample.request(status: .reasonSubmitted)
        #expect(SelfieRequestRules.mayReview(reason, accountType: .company, listType: .missed))

        let decided = SelfieSample.request(siteStatus: 2, companyStatus: 2)
        #expect(!SelfieRequestRules.mayReview(decided, accountType: .company, listType: .missed))
    }

    @Test("the day's final action is revoked only while current and rejected with an action")
    func revoke() {
        #expect(SelfieRequestRules.mayRevokeDayFinal(SelfieSample.request(decision: .rejected, action: .absent, isDayFinal: true)))
        #expect(!SelfieRequestRules.mayRevokeDayFinal(SelfieSample.request(decision: .rejected, action: .absent, isDayFinal: false)))
        #expect(!SelfieRequestRules.mayRevokeDayFinal(SelfieSample.request(decision: .accepted, isDayFinal: true)))
        #expect(!SelfieRequestRules.mayRevokeDayFinal(SelfieSample.request(decision: .rejected, action: .penalty, isDayFinal: true, revoked: true)))
        #expect(SelfieRequestRules.ownership(of: SelfieSample.request(isDayFinal: true)) == .current)
        #expect(SelfieRequestRules.ownership(of: SelfieSample.request(decision: .rejected, action: .halfDay)) == .replaced)
        #expect(SelfieRequestRules.ownership(of: SelfieSample.request(decision: .rejected, action: .halfDay, revoked: true)) == .revoked)
        #expect(SelfieRequestRules.ownership(of: SelfieSample.request(decision: .accepted)) == nil)
    }

    @Test("the server's English action labels are read in the user's language")
    func labels() {
        #expect(SelfieRequestText.legacyLabel("Half Day") == .key(.attendanceApprovalRejectHalfDayLeave))
        #expect(SelfieRequestText.legacyLabel("Rejected + Penalty 7.5") == .key(.attendanceApprovalActionRejectedPenaltyAmount, ["7.5"]))
        #expect(SelfieRequestText.legacyLabel("Something new") == .verbatim("Something new"))
        #expect(SelfieRequestText.rejection(3, amount: 5) == .key(.attendanceApprovalActionRejectedPenaltyAmount, ["5"]))
        #expect(SelfieRequestText.existingAction(SelfieExistingAction(rejectionActionType: 2, status: 3)) == .key(.selfieReminderActionHalfDay))
        #expect(SelfieRequestText.existingAction(SelfieExistingAction(companyStatus: 2)) == .key(.attendanceApprovalApproved))
        #expect(SelfieRequestText.existingAction(SelfieExistingAction(actionLabel: "Absent")) == .key(.attendanceApprovalRejectFullDayAbsent))
        #expect(SelfieRequestText.sentBy(SelfieSample.request()) == .key(.selfieReminderSentBySystem))
        #expect(SelfieRequestText.historyAction(SelfieHistoryEntry(eventType: 2, newReviewAction: 3)) == .selfieReminderActionPenalty)
        #expect(SelfieRequestText.historyAction(SelfieHistoryEntry(eventType: 6, newReviewAction: 3)) == nil)
    }
}

@Suite("Selfie requests: the list")
@MainActor
struct SelfieRequestListTests {
    @Test("staff need missed_selfie_list; sending and revoking have their own permissions")
    func access() async throws {
        let owner = await SelfieHarness(.company).list()
        #expect(owner.canView && owner.canSend && owner.canRevoke)
        let supervisor = await SelfieHarness(.siteSupervisor).list()
        #expect(supervisor.canView && supervisor.canSend && !supervisor.canRevoke)
        let staff = await SelfieHarness(.companyRole, permissions: [.missedSelfieList]).list()
        #expect(staff.canView && !staff.canSend && !staff.canRevoke)
        let reviewer = await SelfieHarness(.companyRole, permissions: [.missedSelfieList, .penaltyReview, .missedSelfieSend]).list()
        #expect(reviewer.canSend && reviewer.canRevoke)
        #expect(await !SelfieHarness(.guard).list().canView)
    }

    @Test("the list opens on Missed; tabs, the lower-cased search and the filters reach the query")
    func query() async throws {
        let harness = await SelfieHarness(.company)
        let model = harness.list()
        await model.start()
        #expect(harness.requests.queries.get().last?.listType == .missed)

        await model.search(" ALI ")
        await model.select(.resolved)
        var draft = await model.makeFilterDraft()
        #expect(draft.sites.map(\.id) == ["site-1", "site-2"])
        draft.siteID = "site-2"
        draft.dates.setFromDate(LeaveSample.day("2023-11-01"))
        await model.apply(draft)

        #expect(harness.requests.queries.get().last == SelfieRequestQuery(
            listType: .resolved, search: "ali", siteID: "site-2", fromDate: "2023-11-01"
        ))
        await model.clearFilters()
        #expect(harness.requests.queries.get().last == SelfieRequestQuery(listType: .resolved, search: "ali"))
    }

    @Test("a site supervisor's filter has no site")
    func supervisorFilter() async throws {
        let harness = await SelfieHarness(.siteSupervisor)
        let model = harness.list()
        var draft = await model.makeFilterDraft()
        draft.siteID = "site-1"
        #expect(draft.selection.siteID == nil)
        #expect(harness.directory.siteCalls.get() == 0)
    }

    @Test("cards follow the tab: steps on Missed, the outcome and the revoke on Resolved, no detail on Sent")
    func cards() async throws {
        let harness = await SelfieHarness(.company)
        let model = harness.list()
        let request = SelfieSample.request(
            status: .resolved, siteStatus: 3, companyStatus: 3, decision: .rejected, action: .penalty, isDayFinal: true
        )

        let missed = model.card(for: SelfieSample.request(siteStatus: 2), languageCode: "en")
        #expect(missed.steps == SelfieRequestSteps(site: 2, company: 1))
        #expect(missed.showsSiteRecommendation)
        #expect(missed.canReview)
        #expect(missed.outcome == nil)
        #expect(missed.deadline == "14 Nov 2023, 21:15")
        #expect(missed.shift == "Morning (08:00 - 16:00)")

        await model.select(.resolved)
        let resolved = model.card(for: request, languageCode: "en")
        #expect(resolved.outcome?.decision == .key(.rejected))
        #expect(resolved.outcome?.action == .key(.selfieReminderActionPenalty))
        #expect(resolved.outcome?.penaltyAmount == "5.00")
        #expect(resolved.outcome?.ownership == .current)
        #expect(resolved.canRevoke)
        #expect(!resolved.canReview)

        await model.select(.sent)
        let sent = model.card(for: request, languageCode: "en")
        #expect(!sent.canOpen)
        #expect(sent.steps == nil)
        model.open(request)
        #expect(harness.pushed.isEmpty)

        await model.select(.missed)
        model.open(request)
        #expect(harness.pushed == [.selfieRequestDetails(request)])
    }

    @Test("a reminder sent from the sheet shows the Sent tab")
    func reminderSent() async throws {
        let harness = await SelfieHarness(.company)
        let model = harness.list()
        await model.start()

        await model.reminderSent()

        #expect(model.listType == .sent)
        #expect(harness.requests.queries.get().last?.listType == .sent)
    }

    @Test("the export sends the tab's query and names the file")
    func export() async throws {
        let harness = await SelfieHarness(.company)
        harness.requests.pages.set([1: .success(SelfieRequestPage(requests: [SelfieSample.request()], total: 1))])
        let model = harness.list()
        await model.start()

        await model.export(.excel)

        #expect(harness.requests.exports.get() == [SelfieRequestQuery(listType: .missed)])
        #expect(harness.files.saved.get().first?.name.hasPrefix("missed-selfie-actions-") == true)
    }
}

@Suite("Selfie requests: approve, reject, revoke and send")
@MainActor
struct SelfieRequestActionTests {
    @Test("an approval needs a reason of five characters")
    func approve() async throws {
        let harness = await SelfieHarness(.company)
        let model = harness.review(decision: .accepted)
        model.notes = " ok  "

        #expect(model.notesError == nil)
        let refused = await model.submit()
        #expect(!refused)
        #expect(model.notesError == .key(.selfieReminderApproveReasonRequired))
        #expect(model.check.firstInvalidField == .notes)

        model.notes = "Was on patrol"
        let done = await model.submit()
        #expect(done)
        #expect(harness.requests.reviews.get() == [SelfieReviewDraft(decision: .accepted, notes: "Was on patrol")])
        #expect(harness.menu.successText == .key(.selfieReminderReviewedSuccessfully))
    }

    @Test("a rejection with a penalty needs an option and an amount above zero, each said under its field")
    func rejectWithPenalty() async throws {
        let harness = await SelfieHarness(.company)
        harness.requests.options.set([
            PenaltyOption(id: "po-1", title: LocalizedText(["en": "Late"]), amount: 7.5),
        ])
        let model = harness.review(decision: .rejected)
        model.notes = "No reason given"
        await model.choose(.penalty)
        await model.choose(.penalty)
        #expect(harness.requests.optionLoads.get() == 1)

        var done = await model.submit()
        #expect(!done)
        #expect(model.optionError == .key(.selfieReminderPenaltyOptionRequired))
        #expect(model.amountError == .key(.selfieReminderPenaltyAmountRequired))
        #expect(model.notesError == nil)
        #expect(model.check.firstInvalidField == .option)

        let option = try #require(model.penaltyOptions.first)
        model.choose(option)
        #expect(model.amount == "7.50")
        #expect(model.optionError == nil)
        model.amount = "0"
        done = await model.submit()
        #expect(!done)
        #expect(model.amountError == .key(.selfieReminderPenaltyAmountRequired))
        #expect(model.check.firstInvalidField == .amount)
        #expect(harness.requests.reviews.get().isEmpty)

        model.amount = "9a.25"
        #expect(model.amount == "9.25")
        done = await model.submit()
        #expect(done)
        #expect(harness.requests.reviews.get() == [SelfieReviewDraft(
            decision: .rejected, action: .penalty, notes: "No reason given", penaltyOptionID: "po-1", penaltyAmount: 9.25
        )])
    }

    @Test("a rejection with Absent sends its action only")
    func rejectAbsent() async throws {
        let harness = await SelfieHarness(.siteSupervisor)
        let model = harness.review(decision: .rejected)
        model.notes = "Not at post"

        let done = await model.submit()

        #expect(done)
        #expect(harness.requests.reviews.get() == [SelfieReviewDraft(decision: .rejected, action: .absent, notes: "Not at post")])
    }

    @Test("a rejection's notes are offered again on the next rejection, not on an approval")
    func recentReasons() async {
        let harness = await SelfieHarness(.siteSupervisor)
        let model = harness.review(decision: .rejected)
        #expect(model.recentReasons.isEmpty)
        model.notes = "Not at post"
        #expect(await model.submit())

        #expect(harness.review(decision: .rejected).recentReasons == ["Not at post"])
        #expect(harness.review(decision: .accepted).recentReasons.isEmpty)

        let approval = harness.review(decision: .accepted)
        approval.notes = "Phone was off"
        #expect(await approval.submit())
        #expect(harness.review(decision: .rejected).recentReasons == ["Not at post"])
    }

    @Test("without an earlier final action the day can only be approved")
    func revokeApproveOnly() async throws {
        let harness = await SelfieHarness(.company)
        let model = harness.revoke(SelfieSample.request(decision: .rejected, action: .absent, isDayFinal: true, hasPrevious: false))
        #expect(model.approvesOnly)
        #expect(model.attendance == .approve)
        model.choose(.keepPrevious)
        #expect(model.attendance == .approve)

        model.reason = "حذف"
        var done = await model.submit()
        #expect(!done)
        #expect(model.reasonError == .key(.revokeReasonInvalid))

        model.reason = " Wrong person "
        done = await model.submit()
        #expect(done)
        #expect(harness.requests.revokes.get() == ["sr-1|Wrong person|approve"])
        #expect(harness.menu.successText == .key(.actionRevokedSuccessfully))
    }

    @Test("with an earlier final action the choice is required and names it")
    func revokeKeepPrevious() async throws {
        let harness = await SelfieHarness(.company)
        var request = SelfieSample.request(decision: .rejected, action: .absent, isDayFinal: true, hasPrevious: true)
        request.previousDayFinalActionLabel = "Half Day"
        let model = harness.revoke(request)
        #expect(model.attendance == nil)
        #expect(model.previousActionLabel == .key(.attendanceApprovalRejectHalfDayLeave))
        model.reason = "Duplicate"

        var done = await model.submit()
        #expect(!done)
        #expect(model.attendanceError == .key(.attendanceActionRequired))

        model.choose(.keepPrevious)
        done = await model.submit()
        #expect(done)
        #expect(harness.requests.revokes.get() == ["sr-1|Duplicate|keep_previous"])
    }

    @Test("a reminder goes to one employee, a group, one site or several sites")
    func send() async throws {
        let harness = await SelfieHarness(.company)
        let model = harness.send()
        await model.load()
        #expect(model.choices.map(\.id) == ["g-1", "g-2"])

        #expect(model.targetError == nil)
        var done = await model.send()
        #expect(!done)
        #expect(model.targetError == .key(.selfieReminderSelectTarget))
        #expect(model.check.firstInvalidField == .target)
        #expect(harness.requests.sent.get().isEmpty)

        model.pick("g-2")
        #expect(model.targetError == nil)
        done = await model.send()
        #expect(done)

        await model.choose(.employeeGroup)
        model.toggle("g-1")
        model.toggle("g-2")
        model.toggle("g-1")
        _ = await model.send()

        await model.choose(.sites)
        #expect(model.choices.map(\.id) == ["site-1", "site-2"])
        model.toggle("site-2")
        _ = await model.send()

        #expect(harness.requests.sent.get() == [.employee("g-2"), .employees(["g-2"]), .sites(["site-2"])])
        #expect(harness.menu.successText == .key(.selfieReminderSentSuccessfully))
    }
}

@Suite("Selfie requests: one request")
@MainActor
struct SelfieRequestDetailsTests {
    @Test("the details show the steps, the recommendation, the decision and the history")
    func details() async throws {
        let harness = await SelfieHarness(.company)
        harness.requests.historyOutcome.set(.success(SelfieRequestHistory(
            history: [SelfieHistoryEntry(id: "h-1", eventType: 2, newReviewAction: 3, newPenaltyAmount: 5, performedByName: "Owner")],
            existingActions: [SelfieExistingAction(requestNumber: 1, type: 3, scheduledTime: HomeSample.date("2023-11-14T18:00:00Z"),
                                                   companyStatus: 2, performedByName: "Owner", performedByType: .company)],
            warningMessageKey: "attendance.Shift_action_warning_multiple"
        )))
        var request = SelfieSample.request(siteStatus: 3)
        request.siteReviewDecision = 2
        request.siteReviewAction = 1
        let model = harness.details(request)
        #expect(model.showsExistingActions)

        await model.load()

        let details = model.details(languageCode: "en")
        #expect(details.steps == SelfieRequestSteps(site: 3, company: 1))
        #expect(details.siteRecommendation == SelfieRecommendation(decision: .key(.rejected), action: .key(.selfieReminderActionAbsent)))
        #expect(details.decision == nil)
        #expect(details.sentAt == "14 Nov 2023, 21:00")
        let line = try #require(model.historyLines(languageCode: "en").first)
        #expect(line.event == .key(.selfieReminderHistoryRejected))
        #expect(line.action == .selfieReminderActionPenalty)
        #expect(line.penaltyAmount == "5.00")
        let row = try #require(model.existingActionRows(languageCode: "en").first)
        #expect(row.requestType == .selfieExistingActionMissedSelfie)
        #expect(row.scheduledTime == "14/11/2023 09:00 PM")
        #expect(row.action == .key(.attendanceApprovalApproved))
        #expect(row.actorRole == .companyLabel)
        #expect(model.existingActionsWarning == .selfieExistingActionWarningMultiple)
    }

    @Test("an answered request shows no steps")
    func answered() async throws {
        let harness = await SelfieHarness(.siteSupervisor)
        let model = harness.details(SelfieSample.request(status: .responded))
        #expect(model.details(languageCode: "en").steps == nil)
        #expect(!model.canRevoke)
    }

    @Test("after a revoke the list hears of it and the screen goes back")
    func revoked() async throws {
        let harness = await SelfieHarness(.company)
        let request = SelfieSample.request(decision: .rejected, action: .absent, isDayFinal: true)
        harness.menu.navigation.push(.missedSelfieActions)
        harness.menu.navigation.push(.selfieRequestDetails(request))
        let list = harness.list()
        let model = harness.details(request)
        #expect(model.canRevoke)

        model.revoked()
        await list.reappeared()

        #expect(harness.pushed == [.missedSelfieActions])
        #expect(harness.changes.revision == 1)
        #expect(harness.requests.queries.get().count == 1)
    }
}
