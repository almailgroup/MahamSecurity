import Foundation
import MahamCore
@testable import MahamFeatures

/// Plays the shift calls.
final class StubShiftingRepository: ShiftingRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case delete(String)
        case toggle(String)
    }

    let queries = Locked<[ShiftingQuery]>([])
    let pages = Locked<[Int: Result<ShiftingPage, APIError>]>([:])
    let activeReads = Locked<[String]>([])
    let active = Locked<[String: Result<[Shifting], APIError>]>([:])
    let created = Locked<[ShiftingDraft]>([])
    let updated = Locked<[(id: String, draft: ShiftingDraft)]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))

    func shiftings(_ query: ShiftingQuery, page: Int, limit: Int) async throws -> ShiftingPage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? ShiftingPage()
    }

    func activeShiftings(siteID: String) async throws -> [Shifting] {
        activeReads.update { $0.append(siteID) }
        return try active.get()[siteID]?.get() ?? []
    }

    func createShifting(_ draft: ShiftingDraft) async throws {
        created.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateShifting(id: String, _ draft: ShiftingDraft) async throws {
        updated.update { $0.append((id, draft)) }
        try saveOutcome.get().get()
    }

    func deleteShifting(id: String) async throws {
        calls.update { $0.append(.delete(id)) }
        try callOutcome.get().get()
    }

    func toggleShiftingStatus(id: String) async throws {
        calls.update { $0.append(.toggle(id)) }
        try callOutcome.get().get()
    }
}

/// Plays the instruction calls.
final class StubInstructionRepository: InstructionRepository, @unchecked Sendable {
    let queries = Locked<[InstructionQuery]>([])
    let pages = Locked<[Int: Result<InstructionPage, APIError>]>([:])
    let siteReads = Locked<[String]>([])
    let siteLists = Locked<[String: Result<[Instruction], APIError>]>([:])
    let created = Locked<[InstructionDraft]>([])
    let updated = Locked<[(id: String, draft: InstructionDraft)]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let deleted = Locked<[String]>([])
    let deleteOutcome = Locked<Result<Void, APIError>>(.success(()))

    func instructions(_ query: InstructionQuery, page: Int, limit: Int) async throws -> InstructionPage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? InstructionPage()
    }

    func siteInstructions(siteID: String) async throws -> [Instruction] {
        siteReads.update { $0.append(siteID) }
        return try siteLists.get()[siteID]?.get() ?? []
    }

    func createInstruction(_ draft: InstructionDraft) async throws {
        created.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateInstruction(id: String, _ draft: InstructionDraft) async throws {
        updated.update { $0.append((id, draft)) }
        try saveOutcome.get().get()
    }

    func deleteInstruction(id: String) async throws {
        deleted.update { $0.append(id) }
        try deleteOutcome.get().get()
    }
}

/// Plays the schedule, availability and unstaffed-site calls.
final class StubScheduleRepository: ScheduleRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case cancel(String)
        case delete(String)
    }

    struct AvailabilityRequest: Sendable, Equatable {
        let search: String?
        let daysLeft: String?
        let workforce: Workforce
        let page: Int
    }

    struct SiteRequest: Sendable, Equatable {
        let withoutSupervisor: Bool
        let search: String?
        let page: Int
    }

    let queries = Locked<[CompanyScheduleQuery]>([])
    let pages = Locked<[Int: Result<CompanySchedulePage, APIError>]>([:])
    let supervisedQueries = Locked<[CompanyScheduleQuery]>([])
    let supervisedPages = Locked<[Int: Result<CompanySchedulePage, APIError>]>([:])
    let created = Locked<[ScheduleDraft]>([])
    let updated = Locked<[(id: String, draft: ScheduleDraft)]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let periodDrafts = Locked<[PeriodChangeDraft]>([])
    let periodOutcome = Locked<Result<PeriodChangeOutcome, APIError>>(.success(PeriodChangeOutcome(successCount: 1, total: 1)))
    let availabilityRequests = Locked<[AvailabilityRequest]>([])
    let availabilityPages = Locked<[Int: Result<EmployeeAvailabilityPage, APIError>]>([:])
    let siteRequests = Locked<[SiteRequest]>([])
    let sitesWithoutEmployeeOutcome = Locked<Result<UnstaffedSitePage, APIError>>(.success(UnstaffedSitePage()))
    let sitesWithoutSupervisorOutcome = Locked<Result<UnstaffedSitePage, APIError>>(.success(UnstaffedSitePage()))

    func schedules(_ query: CompanyScheduleQuery, page: Int, limit: Int) async throws -> CompanySchedulePage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? CompanySchedulePage()
    }

    func supervisedSchedules(_ query: CompanyScheduleQuery, page: Int, limit: Int) async throws -> CompanySchedulePage {
        supervisedQueries.update { $0.append(query) }
        return try supervisedPages.get()[page]?.get() ?? CompanySchedulePage()
    }

    func createSchedule(_ draft: ScheduleDraft) async throws {
        created.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateSchedule(id: String, _ draft: ScheduleDraft) async throws {
        updated.update { $0.append((id, draft)) }
        try saveOutcome.get().get()
    }

    func cancelSchedule(id: String) async throws {
        calls.update { $0.append(.cancel(id)) }
        try callOutcome.get().get()
    }

    func deleteSchedule(id: String) async throws {
        calls.update { $0.append(.delete(id)) }
        try callOutcome.get().get()
    }

    func changePeriod(_ draft: PeriodChangeDraft) async throws -> PeriodChangeOutcome {
        periodDrafts.update { $0.append(draft) }
        return try periodOutcome.get().get()
    }

    func availability(
        search: String?,
        daysLeft: String?,
        workforce: Workforce,
        page: Int,
        limit: Int
    ) async throws -> EmployeeAvailabilityPage {
        availabilityRequests.update {
            $0.append(AvailabilityRequest(search: search, daysLeft: daysLeft, workforce: workforce, page: page))
        }
        return try availabilityPages.get()[page]?.get() ?? EmployeeAvailabilityPage()
    }

    func sitesWithoutEmployee(search: String?, page: Int, limit: Int) async throws -> UnstaffedSitePage {
        siteRequests.update { $0.append(SiteRequest(withoutSupervisor: false, search: search, page: page)) }
        return try sitesWithoutEmployeeOutcome.get().get()
    }

    func sitesWithoutSupervisor(search: String?, page: Int, limit: Int) async throws -> UnstaffedSitePage {
        siteRequests.update { $0.append(SiteRequest(withoutSupervisor: true, search: search, page: page)) }
        return try sitesWithoutSupervisorOutcome.get().get()
    }
}

enum PlanningSample {
    /// Midnight in Kuwait of a day of November 2023; the tests' "now" is 01:13 on the 15th.
    static func day(_ day: Int) -> Date {
        Date(timeIntervalSince1970: 1_699_995_600 + TimeInterval((day - 15) * 86_400))
    }

    static let site = SiteOption(id: "s-1", name: "Tower A", email: "a@site.com")

    static func shifting(
        _ id: String = "sh-1",
        name: String? = "Morning",
        start: String? = "08:00",
        end: String? = "16:00",
        isActive: Int = 1,
        siteID: String = "s-1",
        siteActive: Int = 1,
        siteDeleted: Int = 0
    ) -> Shifting {
        Shifting(
            id: id,
            name: name,
            startTime: start,
            endTime: end,
            isActive: isActive,
            siteID: siteID,
            site: ShiftingSite(id: siteID, name: "Tower A", isActive: siteActive, isDeleted: siteDeleted)
        )
    }

    static func instruction(_ id: String = "in-1", title: String = "Keys", siteActive: Int = 1) -> Instruction {
        Instruction(
            id: id,
            title: title,
            details: "<p>Lock the <b>gate</b> at night</p>",
            site: InstructionSite(id: "s-1", name: "Tower A", email: "a@site.com", mobile: "+965 55512345", isActive: siteActive)
        )
    }

    static func schedule(
        _ id: String = "sc-1",
        from: Int = 16,
        to: Int = 30,
        isCancel: Int = 1,
        workforce: Workforce? = nil,
        assigneeID: String = "emp-1",
        siteActive: Int = 1,
        assigneeDeleted: Int = 0,
        shiftStart: String? = "08:00",
        shiftName: String? = "Morning"
    ) -> CompanySchedule {
        CompanySchedule(
            id: id,
            shiftID: "sh-1",
            assigneeID: assigneeID,
            workforce: workforce,
            siteID: "s-1",
            fromDate: day(from),
            toDate: day(to),
            isCancel: isCancel,
            instructions: [ShiftInstruction(id: "in-1", title: "Keys", details: "<p>Lock the gate</p>")],
            assignee: ScheduleParty(name: "Fahad", mobile: "+965 55512345", isActive: 1, isDeleted: assigneeDeleted),
            site: ScheduleParty(name: "Tower A", mobile: "+965 22212345", isActive: siteActive, isDeleted: 0),
            shift: ScheduleShift(name: shiftName, startTime: shiftStart, endTime: "16:30", isActive: 1, isDeleted: 0)
        )
    }

    /// Two active employees of two sites and one inactive one.
    static let employees = [
        EmployeeOption(id: "emp-1", name: "Fahad", email: "fahad@example.com", siteID: "s-1", isActive: 1),
        EmployeeOption(id: "emp-2", name: "Salem", siteID: "s-3", isActive: 1),
        EmployeeOption(id: "emp-3", name: "Old", siteID: "s-1", isActive: 2),
    ]

    /// Two active sites and one inactive one.
    static let sites = [
        EmployeeSiteOption(id: "s-1", name: "Tower A", email: "a@site.com", isActive: 1),
        EmployeeSiteOption(id: "s-2", name: "Tower B", isActive: 2),
        EmployeeSiteOption(id: "s-3", name: "Tower C", isActive: 1),
    ]
}

/// A signed-in session with every planning screen's stubs.
@MainActor
struct PlanningHarness {
    let menu: MenuHarness
    let shiftings = StubShiftingRepository()
    let instructions = StubInstructionRepository()
    let schedules = StubScheduleRepository()
    let employees = StubEmployeeRepository()
    let directory = StubDirectoryRepository()
    let supervisors = StubSiteSupervisorRepository()
    let shiftingChanges = ShiftingChangeLog()
    let instructionChanges = InstructionChangeLog()
    let scheduleChanges = ScheduleChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
        employees.siteList.set(.success(PlanningSample.sites))
        directory.employeeOutcome.set(.success(PlanningSample.employees))
        supervisors.pages.set([0: .success(SiteSupervisorPage(supervisors: [SupervisorSample.row("u-1")], total: 1))])
    }

    var pushed: [Route] { menu.pushed }
    var errorText: DisplayText? { menu.errorText }
    var successText: DisplayText? { menu.successText }

    func shiftingList(site: SiteOption? = nil) -> ShiftingListModel {
        ShiftingListModel(
            initialSite: site,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            shiftings: shiftings,
            employees: employees,
            changes: shiftingChanges,
            timekeeper: time.running
        )
    }

    func shiftingForm(_ arguments: ShiftingFormArguments = .add) -> ShiftingFormModel {
        ShiftingFormModel(
            arguments: arguments,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            shiftings: shiftings,
            employees: employees,
            changes: shiftingChanges
        )
    }

    func instructionList() -> InstructionListModel {
        InstructionListModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            instructions: instructions,
            employees: employees,
            changes: instructionChanges,
            timekeeper: time.running
        )
    }

    func instructionForm(_ arguments: InstructionFormArguments = .add) -> InstructionFormModel {
        InstructionFormModel(
            arguments: arguments,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            instructions: instructions,
            employees: employees,
            changes: instructionChanges
        )
    }

    func scheduleList(site: SiteOption? = nil) -> ScheduleListModel {
        ScheduleListModel(
            initialSite: site,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            schedules: schedules,
            employees: employees,
            people: directory,
            supervisors: supervisors,
            changes: scheduleChanges,
            timekeeper: time.running
        )
    }

    func scheduleForm(_ arguments: ScheduleFormArguments = .add) -> ScheduleFormModel {
        ScheduleFormModel(
            arguments: arguments,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            schedules: schedules,
            employees: employees,
            people: directory,
            supervisors: supervisors,
            shiftings: shiftings,
            instructions: instructions,
            changes: scheduleChanges,
            timekeeper: time.running
        )
    }

    func periodChange(_ arguments: PeriodChangeArguments) -> PeriodChangeModel {
        PeriodChangeModel(
            arguments: arguments,
            session: menu.session,
            messages: menu.messages,
            schedules: schedules,
            employees: employees,
            people: directory,
            supervisors: supervisors,
            shiftings: shiftings,
            changes: scheduleChanges,
            timekeeper: time.running
        )
    }

    func availability(_ tab: AvailabilityTab = .employees) -> EmployeeAvailabilityModel {
        EmployeeAvailabilityModel(initialTab: tab, session: menu.session, schedules: schedules, timekeeper: time.running)
    }
}
