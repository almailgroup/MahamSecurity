import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubProfileUpdateRepository: ProfileUpdateRepository, @unchecked Sendable {
    struct Decision: Sendable, Equatable {
        let requestID: String
        let decision: ProfileUpdateDecision
    }

    let queries = Locked<[ProfileUpdateQuery]>([])
    let pages = Locked<[Int: Result<ProfileUpdatePage, APIError>]>([:])
    let single = Locked<Result<ProfileUpdateRequest, APIError>>(.failure(.noConnection))
    let fetched = Locked<[String]>([])
    let decisions = Locked<[Decision]>([])
    let decisionOutcome = Locked<Result<Void, APIError>>(.success(()))

    func requests(_ query: ProfileUpdateQuery, page: Int, limit: Int) async throws -> ProfileUpdatePage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? ProfileUpdatePage()
    }

    func request(id: String) async throws -> ProfileUpdateRequest {
        fetched.update { $0.append(id) }
        return try single.get().get()
    }

    func decide(requestID: String, _ decision: ProfileUpdateDecision) async throws {
        decisions.update { $0.append(Decision(requestID: requestID, decision: decision)) }
        try decisionOutcome.get().get()
    }
}

final class StubSiteDirectory: DirectoryRepository, @unchecked Sendable {
    let sitesOutcome = Locked<Result<[SiteOption], APIError>>(.success([SiteOption(id: "s-1", name: "Tower")]))

    func sites() async throws -> [SiteOption] { try sitesOutcome.get().get() }
    func employees() async throws -> [EmployeeOption] { [] }
    func siteSupervisors() async throws -> [SiteSupervisorOption] { [] }
}

@MainActor
struct ProfileUpdateHarness {
    let menu: MenuHarness
    let requests = StubProfileUpdateRepository()
    let directory = StubSiteDirectory()
    let changes = ProfileUpdateChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    func list() -> ProfileUpdateListModel {
        ProfileUpdateListModel(
            session: menu.session,
            navigation: menu.navigation,
            requests: requests,
            directory: directory,
            changes: changes,
            timekeeper: time.running
        )
    }

    func details(_ id: String = "p-1", initial: ProfileUpdateRequest? = nil) -> ProfileUpdateDetailsModel {
        ProfileUpdateDetailsModel(
            requestID: id,
            initial: initial,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            requests: requests,
            counts: menu.counts,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    static func request(siteStatus: Int? = 1, companyStatus: Int? = 0, changes: [ProfileUpdateChange] = []) -> ProfileUpdateRequest {
        ProfileUpdateRequest(
            id: "p-1",
            employee: ProfileUpdateParty(id: "g-1", name: "Ali Hassan", profileImage: "https://cdn.example/a.jpg"),
            site: ProfileUpdateParty(id: "s-1", name: "Tower"),
            companyStatus: companyStatus,
            siteStatus: siteStatus,
            changes: changes,
            createdAt: HomeSample.date("2023-11-14T22:30:00Z")
        )
    }
}

@Suite("Profile update requests: the list")
@MainActor
struct ProfileUpdateListTests {
    @Test("a staff role needs the list permission; the company filters by site")
    func access() async {
        #expect(!(await ProfileUpdateHarness(.companyRole)).list().canView)
        let staff = await ProfileUpdateHarness(.companyRole, permissions: [.profileUpdateRequestList])
        #expect(staff.list().canView)
        #expect(staff.list().showsSiteFilter)
        #expect(!(await ProfileUpdateHarness(.siteSupervisor)).list().showsSiteFilter)
    }

    @Test("the company loads the sites of the filter, and the filters and search reach the query")
    func filters() async {
        let harness = await ProfileUpdateHarness(.company)
        let model = harness.list()

        await model.start()
        #expect(model.sites.map(\.id) == ["s-1"])

        var draft = model.filterDraft()
        #expect(!draft.dates.canClear)
        draft.companyStatus = ProfileUpdateRequest.rejectedStatus
        draft.siteStatus = ProfileUpdateRequest.escalatedStatus
        draft.selectSite(model.sites.first)
        draft.dates.setFromDate(HomeSample.date("2023-11-01T00:00:00Z"))
        await model.apply(draft.selection)
        await model.search(" ali ")

        #expect(model.isFilterApplied)
        #expect(harness.requests.queries.get().last == ProfileUpdateQuery(
            search: "ali", companyStatus: 2, siteStatus: 3, siteID: "s-1", fromDate: "2023-11-01", toDate: nil
        ))

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.requests.queries.get().last == ProfileUpdateQuery(search: "ali"))
    }

    @Test("a site supervisor's filter has no site, and the steps read as the Flutter app reads them")
    func statuses() async {
        let model = await ProfileUpdateHarness(.siteSupervisor).list()
        var draft = model.filterDraft()
        draft.selectSite(SiteOption(id: "s-9"))
        #expect(draft.site == nil)

        #expect(ProfileUpdateStepStatus.company(nil) == .pending)
        #expect(ProfileUpdateStepStatus.company(9) == .pending)
        #expect(ProfileUpdateStepStatus.site(nil) == .pending)
        #expect(ProfileUpdateStepStatus.site(3) == .escalated)
        #expect(ProfileUpdateStepStatus.site(9) == .approved)
        let card = ProfileUpdateCard(request: ProfileUpdateHarness.request(siteStatus: 3, companyStatus: 2))
        #expect(card.siteStatus == .escalated && card.companyStatus == .rejected)
        #expect(card.name == "Ali Hassan" && card.siteName == "Tower")
    }

    @Test("a row opens the request, and an answered request reloads the list on return")
    func openAndReturn() async {
        let harness = await ProfileUpdateHarness(.company)
        let model = harness.list()
        await model.start()
        let loads = harness.requests.queries.get().count
        let entry = ProfileUpdateEntry(id: "p-1", request: ProfileUpdateHarness.request())

        model.open(entry)
        #expect(harness.menu.pushed == [.profileUpdateRequest(entry.request)])

        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.requests.queries.get().count == loads + 1)
    }
}

@Suite("Profile update requests: the details")
@MainActor
struct ProfileUpdateDetailsTests {
    @Test("the request is shown at once and fetched again; a missing one says so")
    func loading() async {
        let harness = await ProfileUpdateHarness(.company)
        harness.requests.single.set(.success(ProfileUpdateHarness.request(companyStatus: 1)))
        let model = harness.details(initial: ProfileUpdateHarness.request())
        #expect(model.summary?.companyStatus == .pending)

        await model.loadIfNeeded()
        #expect(harness.requests.fetched.get() == ["p-1"])
        #expect(model.summary?.companyStatus == .approved)

        let empty = harness.details("")
        await empty.load()
        #expect(empty.phase.failure != nil)
        #expect(harness.requests.fetched.get().count == 1)
    }

    @Test("the summary and each change read in words, a date as its day and a picture as two addresses")
    func rows() async {
        let harness = await ProfileUpdateHarness(.siteSupervisor)
        let request = ProfileUpdateHarness.request(changes: [
            ProfileUpdateChange(field: "dateOfBirth", currentValue: nil, requestedValue: "1990-05-01T21:00:00.000Z"),
            ProfileUpdateChange(field: "gender", currentValue: "male", requestedValue: "female"),
            ProfileUpdateChange(field: "profileImage", currentValue: "https://cdn.example/old.jpg", requestedValue: "https://cdn.example/new.jpg"),
            ProfileUpdateChange(field: "bloodGroup", currentValue: "", requestedValue: "O+"),
            ProfileUpdateChange(field: "mobile", currentValue: "+965 55512345", requestedValue: nil),
        ])
        let model = harness.details(initial: request)

        #expect(model.summary?.requestedText == "2023-11-15")
        #expect(model.summary?.imageURL?.absoluteString == "https://cdn.example/a.jpg")
        let rows = model.rows
        #expect(rows.map(\.title) == [.key(.dateOfBirth), .key(.gender), .verbatim("Profile Image"), .verbatim("Blood Group"), .key(.phoneNumber)])
        #expect(rows[0].current == .verbatim("—"))
        #expect(rows[0].requested == .verbatim("02 May 1990"))
        #expect(rows[1].requested == .key(.female))
        #expect(rows[2].isPicture)
        #expect(rows[2].requestedPicture?.absoluteString == "https://cdn.example/new.jpg")
        #expect(!rows[3].isPicture)
        #expect(rows[3].requested == .verbatim("O+"))
        // A mobile number keeps its order in Arabic and Urdu.
        #expect(rows[4].current == .verbatim("\u{2066}+965 55512345\u{2069}"))
        #expect(rows[4].requested == .verbatim("—"))
    }

    @Test("each reviewer answers while their step is open, a staff role with the manage permission")
    func whoDecides() async {
        let owner = await ProfileUpdateHarness(.company)
        #expect(owner.details(initial: ProfileUpdateHarness.request(companyStatus: 0)).canDecide)
        #expect(owner.details(initial: ProfileUpdateHarness.request(companyStatus: nil)).canDecide)
        #expect(!owner.details(initial: ProfileUpdateHarness.request(companyStatus: 1)).canDecide)

        let reader = await ProfileUpdateHarness(.companyRole, permissions: [.profileUpdateRequestList])
        #expect(!reader.details(initial: ProfileUpdateHarness.request()).canDecide)
        let manager = await ProfileUpdateHarness(.companyRole, permissions: [.profileUpdateRequestList, .profileUpdateRequestManage])
        #expect(manager.details(initial: ProfileUpdateHarness.request()).canDecide)

        let supervisor = await ProfileUpdateHarness(.siteSupervisor)
        #expect(supervisor.details(initial: ProfileUpdateHarness.request(siteStatus: 0, companyStatus: 0)).canDecide)
        #expect(!supervisor.details(initial: ProfileUpdateHarness.request(siteStatus: 1, companyStatus: 0)).canDecide)

        let employee = await ProfileUpdateHarness(.guard)
        #expect(employee.details(initial: ProfileUpdateHarness.request()).canView)
        #expect(!employee.details(initial: ProfileUpdateHarness.request()).canDecide)
    }

    @Test("approving goes back to the list, which loads again")
    func approve() async {
        let harness = await ProfileUpdateHarness(.company)
        harness.menu.navigation.push(.profileUpdateRequests)
        harness.menu.navigation.push(.profileUpdateRequest(ProfileUpdateHarness.request()))
        let model = harness.details(initial: ProfileUpdateHarness.request())

        await model.approve()

        #expect(harness.requests.decisions.get() == [.init(requestID: "p-1", decision: .approve)])
        #expect(harness.menu.successText == .key(.requestApprovedSuccess))
        #expect(harness.menu.pushed == [.profileUpdateRequests])
        #expect(harness.changes.revision == 1)
    }

    @Test("a rejection needs ten characters of reason, sent trimmed")
    func reject() async {
        let harness = await ProfileUpdateHarness(.siteSupervisor)
        let model = harness.details(initial: ProfileUpdateHarness.request(siteStatus: 0))

        #expect(ProfileUpdateDetailsModel.rejectionError(for: "  ") == .key(.rejectionReasonEmptyError))
        #expect(ProfileUpdateDetailsModel.rejectionError(for: "Too short") == .key(.rejectionReasonMinLengthError))
        await model.reject(reason: "Too short")
        #expect(harness.requests.decisions.get().isEmpty)

        await model.reject(reason: "  The photo is blurry  ")
        #expect(harness.requests.decisions.get() == [.init(requestID: "p-1", decision: .reject(reason: "The photo is blurry"))])
        #expect(harness.menu.successText == .key(.requestRejectedSuccess))
    }

    @Test("a failed answer stays on the request and says why")
    func failure() async {
        let harness = await ProfileUpdateHarness(.company)
        harness.requests.decisionOutcome.set(.failure(.noConnection))
        harness.menu.navigation.push(.profileUpdateRequestDetails(requestID: "p-1"))
        let model = harness.details(initial: ProfileUpdateHarness.request())

        await model.approve()

        #expect(harness.menu.errorText != nil)
        #expect(harness.menu.pushed.count == 1)
        #expect(!model.isSubmitting)
    }
}
