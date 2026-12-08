import Foundation
import MahamCore
@testable import MahamFeatures

final class StubLeaveRepository: LeaveRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case approve(String)
        case reject(String, reason: String?)
        case cancel(String)
        case bulk([LeaveBulkDecision])
    }

    let listQueries = Locked<[LeaveListQuery]>([])
    let siteQueries = Locked<[LeaveListQuery]>([])
    let pages = Locked<[Int: Result<LeavePage, APIError>]>([:])
    let exports = Locked<[LeaveListQuery]>([])
    let detailOutcome = Locked<Result<LeaveRecord, APIError>>(.failure(.noConnection))
    let detailReads = Locked(0)
    let saved = Locked<[LeaveDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let balanceRequests = Locked<[String]>([])
    let balanceOutcome = Locked<Result<LeaveBalances, APIError>>(.success(LeaveSample.balances()))
    let typeRequests = Locked<[String]>([])
    let typeOutcome = Locked<Result<[LeaveTypeOption], APIError>>(.success(LeaveSample.types))
    let holidayList = Locked<[Holiday]>([])
    let profileRequests = Locked<[String]>([])
    let employeeProfileOutcome = Locked<Result<LeaveSubjectProfile, APIError>>(.success(LeaveSubjectProfile()))
    let supervisorProfileOutcome = Locked<Result<LeaveSubjectProfile, APIError>>(.success(LeaveSubjectProfile()))
    let supervisors = Locked<[SiteSupervisorOption]>([SiteSupervisorOption(id: "ss-9", name: "Sami", email: "sami@x.com")])
    let scheduleRequests = Locked<[String]>([])
    let scheduleOutcome = Locked<Result<[LeaveScheduleWindow], APIError>>(.success([]))

    func leaves(_ query: LeaveListQuery, page: Int, limit: Int) async throws -> LeavePage {
        listQueries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? LeavePage()
    }

    func siteLeaves(_ query: LeaveListQuery, page: Int, limit: Int) async throws -> LeavePage {
        siteQueries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? LeavePage()
    }

    func exportLeaves(_ query: LeaveListQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append(query) }
        return Data("file".utf8)
    }

    func leave(id: String) async throws -> LeaveRecord {
        detailReads.update { $0 += 1 }
        return try detailOutcome.get().get()
    }

    func saveLeave(_ draft: LeaveDraft) async throws {
        saved.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func decideLeave(id: String, approve: Bool, rejectionReason: String?) async throws {
        calls.update { $0.append(approve ? .approve(id) : .reject(id, reason: rejectionReason)) }
        try callOutcome.get().get()
    }

    func bulkDecideLeaves(_ decisions: [LeaveBulkDecision]) async throws {
        calls.update { $0.append(.bulk(decisions)) }
        try callOutcome.get().get()
    }

    func cancelLeave(id: String) async throws {
        calls.update { $0.append(.cancel(id)) }
        try callOutcome.get().get()
    }

    func balances(personID: String) async throws -> LeaveBalances {
        balanceRequests.update { $0.append(personID) }
        return try balanceOutcome.get().get()
    }

    func leaveTypes(policyID: String, assigneeID: String?) async throws -> [LeaveTypeOption] {
        typeRequests.update { $0.append("\(policyID)|\(assigneeID ?? "-")") }
        return try typeOutcome.get().get()
    }

    func holidays() async throws -> [Holiday] {
        holidayList.get()
    }

    func employeeProfile(id: String) async throws -> LeaveSubjectProfile {
        profileRequests.update { $0.append("employee-\(id)") }
        return try employeeProfileOutcome.get().get()
    }

    func siteSupervisorProfile(id: String) async throws -> LeaveSubjectProfile {
        profileRequests.update { $0.append("supervisor-\(id)") }
        return try supervisorProfileOutcome.get().get()
    }

    func siteSupervisors() async throws -> [SiteSupervisorOption] {
        supervisors.get()
    }

    func employeeSchedules(employeeID: String) async throws -> [LeaveScheduleWindow] {
        scheduleRequests.update { $0.append(employeeID) }
        return try scheduleOutcome.get().get()
    }
}

enum LeaveSample {
    /// The tests' "today" is 15 November 2023 in Kuwait (`TestTime`).
    static let kuwait = TimeZone(identifier: "Asia/Kuwait") ?? .current

    /// Midnight in Kuwait at the start of a day, from `yyyy-MM-dd`.
    static func day(_ text: String) -> Date {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = kuwait
        let parts = text.split(separator: "-").compactMap { Int($0) }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) ?? Date(timeIntervalSince1970: 0)
    }

    static func record(
        _ id: String = "l-1",
        status: LeaveStatus = .pending,
        site: LeaveStepStatus? = .pending,
        company: LeaveStepStatus? = .pending,
        days: [String] = ["2023-11-20", "2023-11-21"],
        durations: [LeaveDuration]? = nil,
        person: LeavePerson? = LeavePerson(id: "g-1", name: "Ali Hassan", email: "ali@x.com"),
        leaveTypeID: String? = "t-1",
        leaveName: String? = "Casual Leave",
        reason: String? = "Family function",
        documents: [TaskDocument] = [],
        isCancelled: Bool? = nil,
        isSalaryReleased: Bool? = nil,
        isPolicyChanged: Bool? = nil
    ) -> LeaveRecord {
        let leaveDays = days.enumerated().map { index, text in
            LeaveDay(date: day(text), duration: durations?[index] ?? .fullDay)
        }
        return LeaveRecord(
            id: id,
            person: person,
            category: .paid,
            days: leaveDays,
            totalDays: leaveDays.reduce(0) { $0 + ($1.duration?.dayCount ?? 0) },
            reason: reason,
            status: status,
            siteStatus: site,
            companyStatus: company,
            appliedByType: 5,
            appliedBy: LeavePerson(id: "g-1", name: "Ali Hassan"),
            leaveName: leaveName,
            leaveCode: "CL",
            leaveTypeID: leaveTypeID,
            isCancelled: isCancelled,
            isPolicyChanged: isPolicyChanged,
            isSalaryReleased: isSalaryReleased,
            createdAt: HomeSample.date("2023-11-10T08:00:00Z"),
            documents: documents
        )
    }

    static func page(_ records: [LeaveRecord]) -> Result<LeavePage, APIError> {
        .success(LeavePage(records: records, total: records.count))
    }

    static let types: [LeaveTypeOption] = [
        LeaveTypeOption(id: "t-1", name: "Casual Leave", code: "CL", paidType: 1, daysPerYear: 12),
        LeaveTypeOption(id: "t-2", name: "Sick Leave", code: "SL", paidType: 1, daysPerYear: 10, medicalDocumentRequired: true),
        LeaveTypeOption(
            id: "t-3",
            name: "Annual Leave",
            code: "AL",
            paidType: 1,
            daysPerYear: 30,
            advanceNoticeRequired: true,
            advanceNoticeDays: [LeaveNoticeRule(leaveDays: 1, applyBeforeDays: 3), LeaveNoticeRule(leaveDays: 5, applyBeforeDays: 14)]
        ),
    ]

    static func balances(remaining: Double = 5, hasAssignment: Bool = true) -> LeaveBalances {
        LeaveBalances(
            hasAssignment: hasAssignment,
            policyID: hasAssignment ? "p-1" : nil,
            policyName: hasAssignment ? "Standard" : nil,
            balances: hasAssignment
                ? [
                    LeaveBalance(leaveTypeID: "t-1", leaveName: "Casual Leave", leaveCode: "CL", paidType: 1, allocatedDays: 12, takenDays: 12 - remaining, remainingDays: remaining),
                    LeaveBalance(leaveTypeID: "t-2", leaveName: "Sick Leave", leaveCode: "SL", paidType: 1, allocatedDays: 10, takenDays: 10, remainingDays: 0, medicalDocumentRequired: true),
                ]
                : []
        )
    }

    static func photo(_ name: String = "a.jpg", bytes: Int = 10) -> PickedFile {
        PickedFile(fileName: name, contentType: "image/jpeg", data: Data(repeating: 1, count: bytes))
    }
}

/// A signed-in session with the leave screens' models and what they talk to.
@MainActor
struct LeaveHarness {
    let menu: MenuHarness
    let leaves = StubLeaveRepository()
    let directory = StubDirectoryRepository()
    let uploads = StubUploadRepository()
    let changes = LeaveChangeLog()
    let files = StubExportFileStore()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = [], guardDetails: GuardDetails? = nil) async {
        var user = HomeSample.user(accountType)
        user.createdAt = HomeSample.date("2023-01-01T00:00:00Z")
        user.guardDetails = guardDetails
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }
    var userID: String { session.user?.id ?? "" }

    func list(initialSite: SiteOption? = nil) -> LeaveListModel {
        LeaveListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            leaves: leaves,
            counts: menu.counts,
            changes: changes,
            initialSite: initialSite,
            files: files,
            timekeeper: time.running
        )
    }

    func own(_ kind: OwnLeaveListModel.Kind = .pending) -> OwnLeaveListModel {
        OwnLeaveListModel(
            kind: kind,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            leaves: leaves,
            changes: changes,
            timekeeper: time.running
        )
    }

    func balances() -> LeaveBalancesModel {
        LeaveBalancesModel(session: session, navigation: navigation, leaves: leaves)
    }

    func details(_ id: String = "l-1") -> LeaveDetailsModel {
        LeaveDetailsModel(
            leaveID: id,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            leaves: leaves,
            counts: menu.counts,
            changes: changes,
            timekeeper: time.running
        )
    }

    func form(_ arguments: LeaveFormArguments) -> LeaveFormModel {
        LeaveFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            leaves: leaves,
            directory: directory,
            uploads: uploads,
            changes: changes,
            timekeeper: time.running
        )
    }

    var clock: CompanyClock { session.companyClock(now: { self.time.now }) }
}
