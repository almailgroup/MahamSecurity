import Foundation
import Observation
import MahamCore

/// One leave type of an employee's policy, told in sentences.
public struct LeavePolicyTypeSummary: Sendable, Hashable, Identifiable {
    public let id: Int
    /// The type's name, with its code in brackets when it has one.
    public let title: String
    /// The allocation and the balance.
    public let sentences: [ComposedText]
    /// Carrying forward, eligibility, documents, notice and each notice rule.
    public let callouts: [ComposedText]
}

/// An employee's leave policy as "Leave Policy" tells it.
public struct LeavePolicySummary: Sendable, Hashable {
    /// The introduction, the policy and its start, and its leave year.
    public let sentences: [ComposedText]
    public let leaveTypes: [LeavePolicyTypeSummary]
}

/// "Leave Policy" under Settings for an employee the company lets see it (Flutter
/// `GuardLeavePolicyView`): the assigned policy and, for each leave type, its allocation,
/// balance and rules, in sentences.
@MainActor
@Observable
public final class MyLeavePolicyModel {
    public private(set) var phase: LoadPhase = .idle
    /// Nil once loaded when no policy is assigned or it has no leave types.
    public private(set) var summary: LeavePolicySummary?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let leaves: any LeaveRepository
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasStarted = false

    public init(session: SessionStore, leaves: any LeaveRepository, timekeeper: Timekeeper = .system) {
        self.session = session
        self.leaves = leaves
        self.timekeeper = timekeeper
    }

    /// An employee whose company shows them their leave policy, as the Settings row asks.
    public var canView: Bool {
        session.access.accountType == .guard && session.user?.guardLeavePolicyVisible == true
    }

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the employee's own balances, which carry the assignment.
    public func load() async {
        guard canView, let ownID = session.user?.id else { return }
        if summary == nil { phase = .loading }
        do {
            let answer = try await leaves.balances(personID: ownID)
            summary = Self.summary(of: answer, clock: session.companyClock(now: timekeeper.now))
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                if summary == nil { phase = .idle }
                hasStarted = summary != nil
                return
            }
            summary = nil
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    public func refresh() async {
        await load()
    }

    static func summary(of answer: LeaveBalances, clock: CompanyClock) -> LeavePolicySummary? {
        guard answer.hasAssignment, let policyName = answer.policyName, !policyName.isEmpty, !answer.balances.isEmpty else {
            return nil
        }
        let effective = answer.effectiveFrom.map { clock.text($0, pattern: "d MMM yyyy") } ?? "—"
        return LeavePolicySummary(
            sentences: [
                .key(.leavePolicyIntro),
                .format(.leavePolicyEffectiveSentence, [.verbatim(policyName), .verbatim(effective)]),
                .format(.leavePolicyYearTypeSentence, [yearLabel(answer.leaveYearType)]),
            ],
            leaveTypes: answer.balances.enumerated().map { index, balance in typeSummary(balance, id: index) }
        )
    }

    private static func yearLabel(_ type: Int?) -> DisplayText {
        switch type {
        case 1: return .key(.calendarYear)
        case 2: return .key(.financialYear)
        case 3: return .key(.anniversaryYear)
        default: return .verbatim("—")
        }
    }

    private static func typeSummary(_ balance: LeaveBalance, id: Int) -> LeavePolicyTypeSummary {
        let name = balance.leaveName ?? ""
        let code = balance.leaveCode ?? ""
        let allocated = number(balance.allocatedDays)
        let carryForward = balance.carryForwardDays ?? 0
        let eligibleAfter = balance.eligibleAfterDays ?? 0
        var callouts: [ComposedText] = [
            carryForward > 0
                ? .text(.key(.leaveTypeCarryForwardSentence, [String(carryForward)]))
                : .key(.leaveTypeNoCarryForwardSentence),
            eligibleAfter > 0
                ? .text(.key(.leaveTypeEligibleAfterSentence, [String(eligibleAfter)]))
                : .key(.leaveTypeEligibleImmediatelySentence),
            .key(balance.medicalDocumentRequired ? .leaveTypeDocumentRequiredSentence : .leaveTypeDocumentNotRequiredSentence),
            .key(balance.advanceNoticeRequired ? .leaveTypeAdvanceNoticeRequiredSentence : .leaveTypeAdvanceNoticeNotRequiredSentence),
        ]
        if balance.advanceNoticeRequired {
            callouts += balance.advanceNoticeDays.map { rule in
                .text(.key(.leaveTypeNoticeRuleSentence, [number(rule.leaveDays), number(Double(rule.applyBeforeDays))]))
            }
        }
        return LeavePolicyTypeSummary(
            id: id,
            title: code.isEmpty ? name : "\(name) (\(code))",
            sentences: [
                .text(.key(balance.paidType == 1 ? .leaveTypePaidAllocationSentence : .leaveTypeUnpaidAllocationSentence, [name, code, allocated])),
                .text(.key(.leaveTypeBalanceSentence, [number(balance.takenDays), number(balance.remainingDays)])),
            ],
            callouts: callouts
        )
    }

    /// A whole number without decimals and any other as it is; zero when there is none.
    nonisolated static func number(_ value: Double?) -> String {
        guard let value, value.isFinite else { return "0" }
        if value == value.rounded(), abs(value) < 1e15 { return String(Int(value)) }
        return String(value)
    }
}
