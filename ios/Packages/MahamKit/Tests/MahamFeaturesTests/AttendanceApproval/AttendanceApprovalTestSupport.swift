import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// Plays the approval and manual entry routes: each call is written down, and one outcome
/// answers every change.
final class StubAttendanceApprovalRepository: AttendanceApprovalRepository, @unchecked Sendable {
    let approvalQueries = Locked<[AttendanceApprovalQuery]>([])
    let approvalPage = Locked<Result<AttendanceApprovalPage, APIError>>(.success(AttendanceApprovalPage()))
    let approvalDetailOutcome = Locked<Result<AttendanceApprovalDetail, APIError>?>(nil)
    let manualQueries = Locked<[ManualEntryQuery]>([])
    let manualPage = Locked<Result<ManualEntryPage, APIError>>(.success(ManualEntryPage()))
    /// When set, these answer the list calls by query and limit instead of the pages.
    let approvalAnswer = Locked<(@Sendable (AttendanceApprovalQuery, Int) throws -> AttendanceApprovalPage)?>(nil)
    let manualAnswer = Locked<(@Sendable (ManualEntryQuery, Int) throws -> ManualEntryPage)?>(nil)
    let manualDetailOutcome = Locked<Result<ManualEntryDetail, APIError>?>(nil)
    let shiftContextOutcome = Locked<Result<ManualShiftContext?, APIError>>(.success(nil))
    let shiftContextRequests = Locked<[String]>([])
    let options = Locked<[PenaltyOption]>([])
    let optionLoads = Locked(0)

    /// Every change sent, in order: "approve ap-1", "reject ap-1", "cancel me-1" and so on.
    let calls = Locked<[String]>([])
    let rejections = Locked<[ApprovalRejectionDraft]>([])
    let manualApprovals = Locked<[ManualEntryApprovalDraft]>([])
    let manualRejections = Locked<[String]>([])
    let revokes = Locked<[String]>([])
    let created = Locked<[ManualEntryCreateDraft]>([])
    let visits = Locked<[ManualVisitDraft]>([])
    let timeChanges = Locked<[ManualTimeChange]>([])
    let outcome = Locked<Result<Void, APIError>>(.success(()))

    private func record(_ call: String) throws {
        calls.update { $0.append(call) }
        try outcome.get().get()
    }

    func approvals(_ query: AttendanceApprovalQuery, page: Int, limit: Int) async throws -> AttendanceApprovalPage {
        approvalQueries.update { $0.append(query) }
        if let answer = approvalAnswer.get() {
            return try answer(query, limit)
        }
        return try approvalPage.get().get()
    }

    func approvalDetail(id: String) async throws -> AttendanceApprovalDetail {
        calls.update { $0.append("detail \(id)") }
        guard let answer = approvalDetailOutcome.get() else {
            return AttendanceApprovalDetail(approval: AttendanceApproval(id: id))
        }
        return try answer.get()
    }

    func approve(approvalID: String) async throws {
        try record("approve \(approvalID)")
    }

    func reject(approvalID: String, _ draft: ApprovalRejectionDraft) async throws {
        rejections.update { $0.append(draft) }
        try record("reject \(approvalID)")
    }

    func revokeApproval(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws {
        revokes.update { $0.append("\(id)|\(reason)|\(attendance?.rawValue ?? "-")") }
        try record("revoke approval \(id)")
    }

    func manualEntries(_ query: ManualEntryQuery, page: Int, limit: Int) async throws -> ManualEntryPage {
        manualQueries.update { $0.append(query) }
        if let answer = manualAnswer.get() {
            return try answer(query, limit)
        }
        return try manualPage.get().get()
    }

    func manualEntryDetail(id: String) async throws -> ManualEntryDetail {
        calls.update { $0.append("manual detail \(id)") }
        guard let answer = manualDetailOutcome.get() else {
            return ManualEntryDetail(request: ManualEntryRequest(id: id))
        }
        return try answer.get()
    }

    func approveManualEntry(id: String, _ draft: ManualEntryApprovalDraft) async throws {
        manualApprovals.update { $0.append(draft) }
        try record("approve manual \(id)")
    }

    func rejectManualEntry(id: String, reason: String) async throws {
        manualRejections.update { $0.append(reason) }
        try record("reject manual \(id)")
    }

    func cancelManualEntry(id: String) async throws {
        try record("cancel \(id)")
    }

    func revokeManualEntry(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws {
        revokes.update { $0.append("\(id)|\(reason)|\(attendance?.rawValue ?? "-")") }
        try record("revoke manual \(id)")
    }

    func manualShiftContext(guardID: String, schedulingID: String, date: String) async throws -> ManualShiftContext? {
        shiftContextRequests.update { $0.append("\(guardID)|\(schedulingID)|\(date)") }
        return try shiftContextOutcome.get().get()
    }

    func createManualEntry(_ draft: ManualEntryCreateDraft) async throws {
        created.update { $0.append(draft) }
        try record("create")
    }

    func addManualVisit(_ draft: ManualVisitDraft) async throws {
        visits.update { $0.append(draft) }
        try record("times")
    }

    func changeManualTime(_ change: ManualTimeChange) async throws {
        timeChanges.update { $0.append(change) }
        try record("update \(change.side == .checkIn ? "in" : "out")")
    }

    func activePenaltyOptions() async throws -> [PenaltyOption] {
        optionLoads.update { $0 += 1 }
        return options.get()
    }
}

enum ApprovalSample {
    static let person = ApprovalPerson(id: "g-1", name: "Ali", email: "ali@x.com", profileImage: "users/ali.jpg")

    /// A late check-in 25 minutes after an 08:00 start in Kuwait, waiting at both steps.
    static func approval(
        _ id: String = "ap-1",
        type: AttendanceApprovalType = .lateCheckIn,
        siteStatus: AttendanceApprovalStatus? = .pending,
        companyStatus: AttendanceApprovalStatus? = .pending,
        rejection: AttendanceRejectionAction? = nil,
        isDayFinal: Bool? = nil,
        revoked: Bool? = nil
    ) -> AttendanceApproval {
        AttendanceApproval(
            id: id,
            attendanceID: "att-1",
            guardID: "g-1",
            schedulingID: "sch-1",
            type: type.rawValue,
            siteStatus: siteStatus?.rawValue,
            companyStatus: companyStatus?.rawValue,
            scheduledTime: HomeSample.date("2023-11-14T05:00:00Z"),
            actualTime: HomeSample.date("2023-11-14T05:25:00Z"),
            graceMinutes: 10,
            minutesDeviation: 25,
            rejectionReason: rejection == nil ? nil : "Late again",
            rejectionActionType: rejection?.rawValue,
            penaltyAmount: rejection == .penalty ? 2.5 : nil,
            penaltyRevoked: revoked,
            person: person,
            isDayFinalAttendanceAction: isDayFinal
        )
    }

    /// A late check-in the site approved, waiting for the company: the company's turn.
    static var siteAnswered: AttendanceApproval { approval(siteStatus: .approved) }

    /// A site supervisor's request for a past day, waiting for the company.
    static func manual(
        _ id: String = "me-1",
        action: ManualEntryAction? = .penalty,
        status: ManualEntryStatus = .pending,
        applied: ManualEntryAction? = nil,
        isDayFinal: Bool? = nil
    ) -> ManualEntryRequest {
        ManualEntryRequest(
            id: id,
            guardID: "g-1",
            siteID: "s-1",
            schedulingID: "sch-1",
            date: HomeSample.date("2023-11-13T21:00:00Z"),
            actionType: action?.rawValue,
            checkInTime: "08:00",
            checkOutTime: "16:00",
            penaltyAmount: action == .penalty ? 3 : nil,
            appliedActionType: applied?.rawValue,
            appliedPenaltyAmount: applied == .penalty ? 4 : nil,
            reason: "Forgot to punch",
            status: status.rawValue,
            createdAt: HomeSample.date("2023-11-14T06:00:00Z"),
            person: person,
            siteName: "Tower A",
            shift: SelfieRequestShift(name: "Morning", startTime: "08:00", endTime: "16:00"),
            isDayFinalAttendanceAction: isDayFinal
        )
    }

    static let option = PenaltyOption(id: "po-1", title: LocalizedText(["en": "Late"]), amount: 5)
}

/// A signed-in session with the approval and manual entry models and what they talk to.
@MainActor
struct ApprovalHarness {
    let menu: MenuHarness
    let approvals = StubAttendanceApprovalRepository()
    let approvalChanges = ApprovalChangeLog()
    let attendanceChanges = AttendanceChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var pushed: [Route] { menu.pushed }
    var changes: AttendanceRequestChanges {
        AttendanceRequestChanges(approvals: approvalChanges, attendance: attendanceChanges, counts: menu.counts)
    }

    /// Both logs moved once and the counts were asked for again.
    var recordedOnce: Bool {
        approvalChanges.revision == 1 && attendanceChanges.revision == 1 && menu.dashboard.calls.get() == 1
    }

    func approvalList() -> AttendanceApprovalListModel {
        AttendanceApprovalListModel(
            session: session,
            navigation: menu.navigation,
            approvals: approvals,
            changes: approvalChanges,
            counts: menu.counts,
            timekeeper: time.running
        )
    }

    func decision(
        _ approval: AttendanceApproval? = ApprovalSample.approval(),
        requestID: String = "ap-1",
        approves: Bool,
        closesScreen: Bool = false
    ) -> AttendanceApprovalDecisionModel {
        AttendanceApprovalDecisionModel(
            requestID: requestID,
            approval: approval,
            approves: approves,
            closesScreen: closesScreen,
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            approvals: approvals,
            changes: changes,
            timekeeper: time.frozen
        )
    }

    func approvalDetails(_ approval: AttendanceApproval) -> AttendanceApprovalDetailsModel {
        AttendanceApprovalDetailsModel(
            approval: approval,
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            approvals: approvals,
            changes: changes,
            timekeeper: time.frozen
        )
    }

    func manualList(_ arguments: ManualEntryListArguments = ManualEntryListArguments()) -> ManualEntryListModel {
        ManualEntryListModel(
            arguments: arguments,
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            approvals: approvals,
            changes: changes,
            counts: menu.counts,
            timekeeper: time.running
        )
    }

    func manualDetails(_ request: ManualEntryRequest) -> ManualEntryDetailsModel {
        ManualEntryDetailsModel(
            request: request,
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            approvals: approvals,
            changes: changes,
            timekeeper: time.frozen
        )
    }

    func manualApprove(_ request: ManualEntryRequest) -> ManualEntryApproveModel {
        ManualEntryApproveModel(
            request: request,
            session: session,
            messages: menu.messages,
            approvals: approvals,
            changes: changes,
            timekeeper: time.frozen
        )
    }

    func manualReject(_ request: ManualEntryRequest) -> ManualEntryRejectModel {
        ManualEntryRejectModel(request: request, session: session, messages: menu.messages, approvals: approvals, changes: changes)
    }

    func form(_ arguments: ManualAttendanceArguments) -> ManualAttendanceFormModel {
        ManualAttendanceFormModel(
            arguments: arguments,
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            approvals: approvals,
            changes: changes,
            timekeeper: time.frozen
        )
    }
}
