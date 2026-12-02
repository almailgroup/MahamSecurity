import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubAccountDeletionRepository: AccountDeletionRepository, @unchecked Sendable {
    struct Decision: Sendable, Equatable {
        let requestID: String
        let decision: AccountDeletionDecision
    }

    let queries = Locked<[AccountDeletionQuery]>([])
    let pages = Locked<[Int: Result<AccountDeletionPage, APIError>]>([:])
    let decisions = Locked<[Decision]>([])
    let decisionOutcome = Locked<Result<Void, APIError>>(.success(()))

    func requests(_ query: AccountDeletionQuery, page: Int, limit: Int) async throws -> AccountDeletionPage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? AccountDeletionPage()
    }

    func decide(requestID: String, _ decision: AccountDeletionDecision) async throws {
        decisions.update { $0.append(Decision(requestID: requestID, decision: decision)) }
        try decisionOutcome.get().get()
    }
}

@MainActor
struct AccountDeletionHarness {
    let menu: MenuHarness
    let deletions = StubAccountDeletionRepository()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    func list(requester: AccountType? = nil) -> AccountDeletionListModel {
        AccountDeletionListModel(
            requester: requester,
            session: menu.session,
            messages: menu.messages,
            deletions: deletions,
            counts: menu.counts,
            timekeeper: time.running
        )
    }

    static func request(
        _ id: String = "r-1",
        requesterType: Int? = nil,
        siteStatus: Int? = 1,
        companyStatus: Int? = 1
    ) -> AccountDeletionRequest {
        AccountDeletionRequest(
            id: id,
            name: "Ali Hassan",
            requesterType: requesterType,
            siteName: "Tower",
            companyStatus: companyStatus,
            siteStatus: siteStatus,
            companyRejectReason: "  ",
            siteRejectReason: "Still on shift",
            reason: "Leaving Kuwait",
            createdAt: HomeSample.date("2023-11-14T06:30:00Z")
        )
    }
}

@Suite("Account deletion requests: reviewing")
@MainActor
struct AccountDeletionTests {
    @Test("the company's menu opens the list for one kind of requester")
    func queryAndTitle() async {
        let harness = await AccountDeletionHarness(.company)
        let model = harness.list(requester: .siteSupervisor)

        await model.start()
        await model.search(" ali ")

        #expect(harness.deletions.queries.get() == [
            AccountDeletionQuery(requesterType: .siteSupervisor),
            AccountDeletionQuery(search: "ali", requesterType: .siteSupervisor),
        ])
        #expect(model.title == .joined([.key(.siteSupervisor), .verbatim(" — "), .key(.accountDeleteRequest)]))
        #expect(harness.list().title == .key(.accountDeleteRequest))
    }

    @Test("a staff role needs the list permission to read and the answer permission to act")
    func permissions() async {
        let reader = await AccountDeletionHarness(.companyRole, permissions: [.accountDeleteRequestList])
        let model = reader.list()
        #expect(model.canView)
        #expect(!model.canDecide(AccountDeletionHarness.request()))

        let reviewer = await AccountDeletionHarness(
            .companyRole,
            permissions: [.accountDeleteRequestList, .accountDeleteRequestApproveReject]
        )
        #expect(reviewer.list().canDecide(AccountDeletionHarness.request(requesterType: 5)))
        // Only the owner answers a staff member's own request.
        #expect(!reviewer.list().canDecide(AccountDeletionHarness.request(requesterType: 4)))

        let blocked = await AccountDeletionHarness(.companyRole)
        #expect(!blocked.list().canView)
    }

    @Test("each reviewer acts on their own open step")
    func steps() async {
        let owner = await AccountDeletionHarness(.company).list()
        #expect(owner.canDecide(AccountDeletionHarness.request(companyStatus: 1)))
        #expect(!owner.canDecide(AccountDeletionHarness.request(companyStatus: 2)))

        let supervisor = await AccountDeletionHarness(.siteSupervisor).list()
        #expect(supervisor.canDecide(AccountDeletionHarness.request(siteStatus: 1, companyStatus: 2)))
        #expect(!supervisor.canDecide(AccountDeletionHarness.request(siteStatus: 4)))
        #expect(!supervisor.canDecide(AccountDeletionHarness.request(requesterType: 8, siteStatus: 1)))
    }

    @Test("an employee's card shows the site's step; a site supervisor's has no site")
    func card() async {
        let model = await AccountDeletionHarness(.company).list()

        let employee = model.card(for: AccountDeletionEntry(id: "r-1", request: AccountDeletionHarness.request(siteStatus: 4, companyStatus: 3)))
        #expect(employee.name == "Ali Hassan")
        #expect(employee.siteName == "Tower")
        #expect(employee.requestedText == "14/11/2023 09:30")
        #expect(employee.siteStatus == .pending)
        #expect(employee.companyStatus == .rejected)
        #expect(employee.reasons.map(\.label) == [.accountDeleteReason, .siteRejectReason])
        #expect(!employee.canDecide)

        let supervisor = model.card(for: AccountDeletionEntry(id: "r-2", request: AccountDeletionHarness.request(requesterType: 8)))
        #expect(supervisor.siteName == nil)
        #expect(supervisor.siteStatus == nil)
        #expect(supervisor.canDecide)
    }

    @Test("approving sends the answer, says so and loads the list again")
    func approve() async {
        let harness = await AccountDeletionHarness(.company)
        harness.deletions.pages.update {
            $0[1] = .success(AccountDeletionPage(requests: [AccountDeletionHarness.request()], total: 1))
        }
        let model = harness.list()
        await model.start()
        let loads = harness.deletions.queries.get().count

        await model.approve(model.list.items[0])

        #expect(harness.deletions.decisions.get() == [.init(requestID: "r-1", decision: .approve)])
        #expect(harness.menu.successText == .key(.accountDeleteRequestApprovedSuccess))
        #expect(harness.deletions.queries.get().count == loads + 1)
    }

    @Test("a rejection needs a reason, which is sent trimmed")
    func reject() async {
        let harness = await AccountDeletionHarness(.siteSupervisor)
        let model = harness.list()
        let entry = AccountDeletionEntry(id: "r-1", request: AccountDeletionHarness.request())

        #expect(AccountDeletionListModel.rejectionError(for: "   ") == .key(.rejectReasonCannotBeEmpty))
        await model.reject(entry, reason: "  ")
        #expect(harness.deletions.decisions.get().isEmpty)

        await model.reject(entry, reason: " Needed for the audit ")
        #expect(harness.deletions.decisions.get() == [.init(requestID: "r-1", decision: .reject(reason: "Needed for the audit"))])
        #expect(harness.menu.successText == .key(.accountDeleteRequestRejectedSuccess))
    }

    @Test("a failed answer is reported and frees the row")
    func failure() async {
        let harness = await AccountDeletionHarness(.company)
        harness.deletions.decisionOutcome.set(.failure(.noConnection))
        let model = harness.list()

        await model.approve(AccountDeletionEntry(id: "r-1", request: AccountDeletionHarness.request()))

        #expect(harness.menu.errorText != nil)
        #expect(model.busyRequestID == nil)
    }
}
