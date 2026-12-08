import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubCompanyLeavePolicyRepository: CompanyLeavePolicyRepository, @unchecked Sendable {
    let pages = Locked<Result<CompanyLeavePolicyPage, APIError>>(.success(CompanyLeavePolicyPage(
        policies: [LeavePolicySample.staff, LeavePolicySample.calendar], total: 2
    )))
    let queries = Locked<[CompanyLeavePolicyQuery]>([])
    let types = Locked<Result<[CompanyLeaveType], APIError>>(.success([LeavePolicySample.annual, LeavePolicySample.unpaid]))
    let typeRequests = Locked<[String]>([])
    let mayAdd = Locked(true)
    let checks = Locked<[String]>([])
    let addedPolicies = Locked<[CompanyLeavePolicyDraft]>([])
    let addedTypes = Locked<[String]>([])
    let addedTypeDrafts = Locked<[CompanyLeaveTypeDraft]>([])
    let updatedTypes = Locked<[CompanyLeaveTypeDraft]>([])
    let toggled = Locked<[String]>([])
    let writeOutcome = Locked<Result<Void, APIError>>(.success(()))

    func policies(_ query: CompanyLeavePolicyQuery, page: Int, limit: Int) async throws -> CompanyLeavePolicyPage {
        queries.update { $0.append(query) }
        return try pages.get().get()
    }

    func leaveTypes(policyID: String) async throws -> [CompanyLeaveType] {
        typeRequests.update { $0.append(policyID) }
        return try types.get().get()
    }

    func canAddPolicy(yearType: LeaveYearType, audience: LeavePolicyAudience) async -> Bool {
        checks.update { $0.append("\(yearType.rawValue)/\(audience.rawValue)") }
        return mayAdd.get()
    }

    func addPolicy(_ draft: CompanyLeavePolicyDraft) async throws {
        addedPolicies.update { $0.append(draft) }
        try writeOutcome.get().get()
    }

    func addLeaveType(_ draft: CompanyLeaveTypeDraft, policyID: String) async throws {
        addedTypes.update { $0.append(policyID) }
        addedTypeDrafts.update { $0.append(draft) }
        try writeOutcome.get().get()
    }

    func updateLeaveType(_ draft: CompanyLeaveTypeDraft, id: String) async throws {
        updatedTypes.update { $0.append(draft) }
        try writeOutcome.get().get()
    }

    func toggleLeaveTypeStatus(id: String) async throws {
        toggled.update { $0.append(id) }
        try writeOutcome.get().get()
    }
}

enum LeavePolicySample {
    static let annual = CompanyLeaveType(
        id: "t-1", name: "Annual", code: "AL", isActive: true, isPaid: true, eligibleAfterDays: 90, daysPerYear: 21,
        carryForwardDays: 5, medicalDocumentRequired: false, advanceNoticeRequired: true,
        noticeRules: [LeaveNoticeRule(leaveDays: 3, applyBeforeDays: 7)]
    )

    static let unpaid = CompanyLeaveType(id: "t-2", name: "Unpaid", code: "", isActive: false, isPaid: false, daysPerYear: 10)

    /// 1 April 2026 at midnight in UTC, as the server keeps a financial year's first day.
    static let staff = CompanyLeavePolicy(
        id: "p-1", policyName: "Staff 2026", yearType: .financial, audience: .both,
        financialYearStart: Date(timeIntervalSince1970: 1_775_001_600), totalLeaves: 31
    )

    static let calendar = CompanyLeavePolicy(id: "p-2", policyName: "Supervisors", yearType: .calendar, audience: .site, totalLeaves: 0,
                                             leaveTypes: [annual, unpaid])
}

@MainActor
struct LeavePolicyHarness {
    let menu: MenuHarness
    let policies = StubCompanyLeavePolicyRepository()
    let changes = LeavePolicyChangeLog()

    init(_ accountType: AccountType = .company, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: BroadcastSample.user(accountType), permissions: PermissionSet(permissions))
    }

    func list() -> LeavePolicyListModel {
        menu.navigation.push(.leavePolicies)
        return LeavePolicyListModel(
            session: menu.session,
            navigation: menu.navigation,
            policies: policies,
            changes: changes,
            timekeeper: Timekeeper(now: { BroadcastSample.now }, sleep: { _ in })
        )
    }

    func details(_ policy: CompanyLeavePolicy = LeavePolicySample.staff) -> LeavePolicyDetailsModel {
        menu.navigation.push(.leavePolicyDetails(policy))
        return LeavePolicyDetailsModel(policy: policy, session: menu.session, messages: menu.messages, policies: policies, changes: changes)
    }

    func form() -> LeavePolicyFormModel {
        menu.navigation.push(.leavePolicies)
        menu.navigation.push(.leavePolicyForm)
        return LeavePolicyFormModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            policies: policies,
            changes: changes,
            timekeeper: Timekeeper(now: { BroadcastSample.now }, sleep: { _ in })
        )
    }
}

@MainActor
@Suite("Leave policy list")
struct LeavePolicyListTests {
    @Test("staff read policies with the list key and change them with the list and upsert keys")
    func access() async {
        let owner = await LeavePolicyHarness().list()
        #expect(owner.canView && owner.canManage)

        let reader = await LeavePolicyHarness(.companyRole, permissions: [.leavePolicyList]).list()
        #expect(reader.canView && !reader.canManage)
        #expect(reader.emptyMessage == .companyHasNotAddedLeavePolicyYet)

        let writer = await LeavePolicyHarness(.companyRole, permissions: [.leavePolicyList, .leavePolicyUpsert]).list()
        // The empty list offers "Add Leave Policy" itself; the old words pointed to a button.
        #expect(writer.canManage && writer.emptyMessage == nil)

        let upsertOnly = await LeavePolicyHarness(.companyRole, permissions: [.leavePolicyUpsert]).list()
        #expect(!upsertOnly.canView && !upsertOnly.canManage)

        let guardUser = await LeavePolicyHarness(.guard).list()
        #expect(!guardUser.canView)
    }

    @Test("cards number the policies and show the year, audience, days and a financial year's first day")
    func cards() async {
        let harness = await LeavePolicyHarness()
        let model = harness.list()

        await model.start()

        #expect(model.list.items.map(\.id) == ["p-1", "p-2"])
        let staff = model.card(for: model.list.items[0])
        #expect(staff.number == "#1" && staff.name == "Staff 2026")
        #expect(staff.yearTitle == .financialYear && staff.audienceTitle == .both)
        #expect(staff.totalDays == "31" && staff.startDate == "01/04/2026")
        let supervisors = model.card(for: model.list.items[1])
        #expect(supervisors.number == "#2" && supervisors.yearTitle == .calendarYear && supervisors.audienceTitle == .site)
        #expect(supervisors.totalDays == "31" && supervisors.startDate == nil)
    }

    @Test("the search and the year filter ask the server again")
    func searchAndFilter() async {
        let harness = await LeavePolicyHarness()
        let model = harness.list()
        await model.start()

        await model.search("  staff ")
        await model.filter(by: .anniversary)
        await model.filter(by: .anniversary)

        #expect(harness.policies.queries.get() == [
            CompanyLeavePolicyQuery(),
            CompanyLeavePolicyQuery(search: "staff"),
            CompanyLeavePolicyQuery(search: "staff", yearType: .anniversary),
        ])
        #expect(model.yearFilter == .anniversary)
        #expect(LeavePolicyListModel.yearFilters == [nil, .calendar, .financial, .anniversary])
    }

    @Test("a card opens the policy, Add opens the form, and a save elsewhere reloads the list")
    func navigation() async {
        let harness = await LeavePolicyHarness()
        let model = harness.list()
        await model.start()

        model.open(LeavePolicySample.staff)
        #expect(harness.menu.pushed.last == .leavePolicyDetails(LeavePolicySample.staff))
        model.add()
        #expect(harness.menu.pushed.last == .leavePolicyForm)

        await model.reappeared()
        #expect(harness.policies.queries.get().count == 1)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.policies.queries.get().count == 2)
    }

    @Test("a reader cannot open the form")
    func readerCannotAdd() async {
        let harness = await LeavePolicyHarness(.companyRole, permissions: [.leavePolicyList])
        let model = harness.list()

        model.add()

        #expect(harness.menu.pushed == [.leavePolicies])
    }
}

@MainActor
@Suite("Leave type form")
struct LeaveTypeFormTests {
    @Test("a new type starts paid with zero days and one empty notice rule")
    func newType() {
        let form = LeaveTypeFormModel()

        #expect(!form.isEditing && form.title == .addLeaveType && form.submitTitle == .addType)
        #expect(form.isPaid && form.daysPerYear == "0" && form.eligibleAfterDays == "0" && form.carryForwardDays == "0")
        #expect(form.rules.count == 1 && !form.canRemoveRules)
        #expect(form.rules[0].preview == .key(.enterNoticeRulePrompt))
        #expect(form.nameError == nil && form.daysError == nil)
    }

    @Test("the name takes English letters and spaces, the code six letters, the days digits")
    func filters() {
        let form = LeaveTypeFormModel()

        form.setName("Sick 2 leave!")
        form.setCode("ab1cdefgh")
        form.setDaysPerYear("1a2")

        #expect(form.name == "Sick  leave")
        #expect(form.code == "abcdef")
        #expect(form.daysPerYear == "12")
    }

    @Test("submitting without a name or with zero days shows the messages and gives nothing")
    func required() {
        let form = LeaveTypeFormModel()
        form.setDaysPerYear("0")

        #expect(form.submit() == nil)
        #expect(form.nameError == .key(.required))
        #expect(form.daysError == .key(.enterValidDays))
        #expect(form.check.firstInvalidField == .name)
    }

    @Test("a finished type trims the name, capitalises the code and keeps whole notice rules only while notice is on")
    func submit() throws {
        let form = LeaveTypeFormModel()
        form.setName(" Annual ")
        form.setCode("al")
        form.isPaid = false
        form.setDaysPerYear("21")
        form.setEligibleAfterDays("90")
        form.setCarryForwardDays("")
        form.medicalDocumentRequired = true
        form.advanceNoticeRequired = true
        form.setRuleLeaveDays("3", id: form.rules[0].id)
        form.setRuleApplyBeforeDays("7", id: form.rules[0].id)
        form.addRule()
        form.setRuleLeaveDays("5", id: form.rules[1].id)
        #expect(form.rules[0].preview == .key(.noticeRulePreviewText, ["3", "7"]))
        #expect(form.canRemoveRules)

        let type = try #require(form.submit())

        #expect(type.name == "Annual" && type.code == "AL" && !type.isPaid && type.isActive)
        #expect(type.daysPerYear == 21 && type.eligibleAfterDays == 90 && type.carryForwardDays == 0)
        #expect(type.medicalDocumentRequired && type.advanceNoticeRequired)
        #expect(type.noticeRules == [LeaveNoticeRule(leaveDays: 3, applyBeforeDays: 7)])

        form.advanceNoticeRequired = false
        #expect(try #require(form.submit()).noticeRules.isEmpty)
    }

    @Test("editing starts from the stored type and keeps its id and status")
    func edit() throws {
        let form = LeaveTypeFormModel(leaveType: LeavePolicySample.unpaid)

        #expect(form.isEditing && form.title == .editLeaveType && form.submitTitle == .saveType)
        #expect(form.name == "Unpaid" && !form.isPaid && form.daysPerYear == "10")

        let type = try #require(form.submit())
        #expect(type.id == "t-2" && !type.isActive)
        #expect(type.hasSameDetails(as: LeavePolicySample.unpaid))

        let annual = LeaveTypeFormModel(leaveType: LeavePolicySample.annual)
        #expect(annual.rules.map(\.leaveDays) == ["3"] && annual.rules.map(\.applyBeforeDays) == ["7"])
        annual.removeRule(id: annual.rules[0].id)
        #expect(annual.rules.count == 1)
    }
}

@MainActor
@Suite("Leave policy details")
struct LeavePolicyDetailsTests {
    @Test("the details card lists the policy and counts its types once they load")
    func info() async {
        let harness = await LeavePolicyHarness()
        let model = harness.details()

        #expect(model.infoRows.first { $0.id == "types" }?.value == .verbatim("0"))
        await model.start()

        #expect(harness.policies.typeRequests.get() == ["p-1"])
        #expect(model.infoRows.map(\.title) == [.policyName, .appliesTo, .leaveYearType, .startDate, .totalLeaveTypes, .totalLeave])
        #expect(model.infoRows.map(\.value) == [
            .verbatim("Staff 2026"), .key(.both), .key(.financialYear), .verbatim("01/04/2026"), .verbatim("2"), .verbatim("31"),
        ])
        #expect(model.leaveTypesTitle == .joined([.key(.leaveTypesInThisPolicy), .verbatim(" (2)")]))

        let calendar = harness.details(LeavePolicySample.calendar)
        #expect(!calendar.infoRows.contains { $0.id == "start" })
    }

    @Test("a card shows the code, pay, figures and notice rules")
    func card() {
        let annual = LeavePolicyDetailsModel.card(for: LeavePolicySample.annual)
        #expect(annual.code == "AL" && annual.payTitle == .paidLabel && annual.isActive)
        #expect(annual.metrics.map(\.value) == [
            .verbatim("21"),
            .joined([.verbatim("90 "), .key(.days)]),
            .joined([.verbatim("5 "), .key(.days)]),
            .key(.noLabel),
            .key(.yesLabel),
        ])
        #expect(annual.noticeRules.map(\.label) == [.key(.leaveNoticeRuleValue, ["3", "7"])])

        let unpaid = LeavePolicyDetailsModel.card(for: LeavePolicySample.unpaid)
        #expect(unpaid.code == nil && unpaid.payTitle == .unpaidLabel && unpaid.noticeRules.isEmpty)
    }

    @Test("the search matches a name or code and the filters narrow by status and pay")
    func searchAndFilters() async {
        let harness = await LeavePolicyHarness()
        let model = harness.details()
        await model.start()

        model.searchText = " al "
        #expect(model.visibleTypes.map(\.id) == ["t-1"])
        model.searchText = "unp"
        #expect(model.visibleTypes.map(\.id) == ["t-2"])
        model.searchText = ""

        model.applyFilters(status: .inactive, pay: .all)
        #expect(model.visibleTypes.map(\.id) == ["t-2"] && model.hasFilters)
        model.applyFilters(status: .all, pay: .paid)
        #expect(model.visibleTypes.map(\.id) == ["t-1"])
        model.applyFilters(status: .active, pay: .unpaid)
        #expect(model.visibleTypes.isEmpty)
        model.clearFilters()
        #expect(model.visibleTypes.count == 2 && !model.hasFilters)
    }

    @Test("a failed load shows the failure")
    func failedLoad() async {
        let harness = await LeavePolicyHarness()
        harness.policies.types.set(.failure(.noConnection))
        let model = harness.details()

        await model.start()

        #expect(model.phase.failure != nil)
        #expect(model.leaveTypes.isEmpty)
    }

    @Test("switching a type flips it once the server agrees")
    func toggle() async {
        let harness = await LeavePolicyHarness()
        let model = harness.details()
        await model.start()

        await model.toggleStatus(of: "t-2")

        #expect(harness.policies.toggled.get() == ["t-2"])
        #expect(model.leaveTypes.first { $0.id == "t-2" }?.isActive == true)
        #expect(harness.menu.successText == .key(.leaveTypeStatusUpdated))
        #expect(harness.changes.revision == 1)

        harness.policies.writeOutcome.set(.failure(.noConnection))
        await model.toggleStatus(of: "t-1")
        #expect(model.leaveTypes.first { $0.id == "t-1" }?.isActive == true)
        #expect(harness.menu.errorText != nil)
    }

    @Test("adding posts the type without an id and reads the types again")
    func add() async throws {
        let harness = await LeavePolicyHarness()
        let model = harness.details()
        await model.start()
        let form = model.makeAddForm()
        form.setName("Hajj")
        form.setDaysPerYear("15")
        let type = try #require(form.submit())

        await model.add(type)

        #expect(harness.policies.addedTypes.get() == ["p-1"])
        #expect(harness.policies.addedTypeDrafts.get().first?.id == nil)
        #expect(harness.policies.addedTypeDrafts.get().first?.name == "Hajj")
        #expect(harness.policies.typeRequests.get().count == 2)
        #expect(harness.menu.successText == .key(.leaveTypeStatusUpdated))
    }

    @Test("saving an unchanged type sends nothing; a changed one is put with its id")
    func update() async throws {
        let harness = await LeavePolicyHarness()
        let model = harness.details()
        await model.start()

        let same = try #require(model.makeEditForm(for: LeavePolicySample.annual).submit())
        await model.update(same)
        #expect(harness.policies.updatedTypes.get().isEmpty)
        #expect(harness.menu.successText == .key(.leaveTypeStatusUpdated))

        let form = model.makeEditForm(for: LeavePolicySample.annual)
        form.setDaysPerYear("25")
        await model.update(try #require(form.submit()))
        #expect(harness.policies.updatedTypes.get().map(\.id) == ["t-1"])
        #expect(harness.policies.updatedTypes.get().first?.daysPerYear == 25)
        #expect(harness.policies.typeRequests.get().count == 2)
    }

    @Test("a reader cannot change types")
    func reader() async {
        let harness = await LeavePolicyHarness(.companyRole, permissions: [.leavePolicyList])
        let model = harness.details()
        await model.start()

        await model.toggleStatus(of: "t-1")
        await model.add(LeavePolicySample.annual)

        #expect(model.canView && !model.canManage)
        #expect(harness.policies.toggled.get().isEmpty && harness.policies.addedTypes.get().isEmpty)
    }
}

@MainActor
@Suite("Add leave policy")
struct LeavePolicyFormTests {
    @Test("saving needs a name, an audience, a year, a financial year's first day and a type")
    func canSave() async {
        let model = await LeavePolicyHarness().form()
        #expect(!model.canSave)

        model.policyName = "  Staff  "
        model.audience = .employee
        model.selectYearType(.financial)
        model.addLeaveType(LeavePolicySample.annual)
        #expect(model.asksStartDate && !model.canSave)

        model.setStartDate(Date(timeIntervalSince1970: 1_775_001_600))
        #expect(model.canSave)

        model.removeLeaveType(id: "t-1")
        #expect(!model.canSave)
    }

    @Test("the button on an empty form names every missing part and checks nothing with the server")
    func saveShowsWhatIsMissing() async {
        let harness = await LeavePolicyHarness()
        let model = harness.form()
        #expect(model.isSaveAvailable)
        #expect(model.audienceError == nil && model.leaveTypesError == nil)

        await model.save()

        #expect(model.policyNameError == .key(.errorExtraInputRequired))
        #expect(model.audienceError == .key(.selectAppliesTo))
        #expect(model.yearTypeError == .key(.selectYearType))
        #expect(model.startDateError == nil)
        #expect(model.leaveTypesError == .key(.noLeaveTypesAddedYet))
        #expect(model.check.firstInvalidField == .name)
        #expect(harness.policies.checks.get().isEmpty)

        model.policyName = "Staff"
        model.audience = .employee
        model.selectYearType(.financial)
        await model.save()
        #expect(model.startDateError == .key(.pleaseSelectDate))
        #expect(model.check.firstInvalidField == .startDate)
    }

    @Test("a name of spaces only cannot be saved")
    func blankName() async {
        let model = await LeavePolicyHarness().form()
        model.policyName = "   "
        model.audience = .employee
        model.selectYearType(.calendar)
        model.addLeaveType(LeavePolicySample.annual)
        #expect(!model.canSave)

        model.policyName = " Staff "
        #expect(model.canSave)
        #expect(model.trimmedPolicyName == "Staff")
    }

    @Test("the end of a financial year is a year after its first day less one, and another year clears both")
    func dates() async throws {
        let model = await LeavePolicyHarness().form()
        model.selectYearType(.financial)
        let calendar = model.clock.calendar
        let first = try #require(calendar.date(from: DateComponents(year: 2026, month: 4, day: 1, hour: 15)))

        model.setStartDate(first)

        #expect(model.startDate == calendar.startOfDay(for: first))
        #expect(model.startDateText == "01/04/2026")
        #expect(model.endDateText == "31/03/2027")
        #expect(model.financialYearStart == "2026-04-01T00:00:00.000")

        model.selectYearType(.calendar)
        #expect(model.startDate == nil && model.endDateText == nil && model.financialYearStart == nil)
        #expect(model.suggestedStartDate == calendar.startOfDay(for: BroadcastSample.now))
    }

    @Test("a year the company already has for the audience is refused")
    func taken() async {
        let harness = await LeavePolicyHarness()
        harness.policies.mayAdd.set(false)
        let model = harness.form()
        model.policyName = "Staff"
        model.audience = .site
        model.selectYearType(.anniversary)
        model.addLeaveType(LeavePolicySample.annual)

        await model.save()

        #expect(harness.policies.checks.get() == ["3/2"])
        #expect(harness.policies.addedPolicies.get().isEmpty)
        #expect(harness.menu.errorText == .key(.anniversaryPolicyAlreadyExists))
        #expect(harness.menu.pushed.last == .leavePolicyForm)
    }

    @Test("saving sends the policy with its types, then closes and reloads the list")
    func save() async throws {
        let harness = await LeavePolicyHarness()
        let model = harness.form()
        model.policyName = " Staff 2026 "
        model.audience = .both
        model.selectYearType(.financial)
        let calendar = model.clock.calendar
        model.setStartDate(try #require(calendar.date(from: DateComponents(year: 2026, month: 4, day: 1))))
        model.addLeaveType(LeavePolicySample.annual)

        await model.save()

        let sent = try #require(harness.policies.addedPolicies.get().first)
        #expect(sent.policyName == "Staff 2026")
        #expect(sent.yearType == .financial && sent.audience == .both)
        #expect(sent.financialYearStart == "2026-04-01T00:00:00.000")
        #expect(sent.leaveTypes.map(\.id) == [nil])
        #expect(sent.leaveTypes.map(\.name) == ["Annual"])
        #expect(harness.menu.successText == .key(.leavePolicySavedSuccess))
        #expect(harness.menu.pushed == [.leavePolicies])
        #expect(harness.changes.revision == 1)
    }

    @Test("a reader cannot open or save the form")
    func reader() async {
        let harness = await LeavePolicyHarness(.companyRole, permissions: [.leavePolicyList])
        let model = harness.form()
        model.policyName = "Staff"
        model.audience = .employee
        model.selectYearType(.calendar)
        model.addLeaveType(LeavePolicySample.annual)

        await model.save()

        #expect(!model.mayOpen && !model.canSave)
        #expect(harness.policies.checks.get().isEmpty)
    }
}
