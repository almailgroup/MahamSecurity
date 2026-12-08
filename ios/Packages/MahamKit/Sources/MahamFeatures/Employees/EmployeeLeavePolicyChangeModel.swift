import Foundation
import Observation
import MahamCore

/// A leave type in the "Current balances" or "Removed from new policy" table.
public struct LeavePolicyBalanceRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let code: String
    public let taken: String
    /// "Remaining / Total".
    public let remainingOfTotal: String
}

/// A leave type of the new policy, with the days that can be changed before confirming.
public struct LeavePolicyAllocationRow: Sendable, Hashable, Identifiable {
    public let code: String
    public let name: String
    public let isPaid: Bool?

    public var id: String { code }
}

/// "Change Leave Policy" (Flutter `ChangeLeavePolicyDialog`): the employee's balances now,
/// the days each type of the new policy gives, which can be changed, and the types the
/// new policy drops. "Confirm Policy Change" moves the employee at once.
@MainActor
@Observable
public final class EmployeeLeavePolicyChangeModel {
    public let employeeID: String
    public let policy: LeavePolicyOption
    public let currentRows: [LeavePolicyBalanceRow]
    public let allocations: [LeavePolicyAllocationRow]
    public let removedRows: [LeavePolicyBalanceRow]
    public private(set) var isConfirming = false
    /// Counts the taps on "Confirm" while a number of days is too high, by leave code. The
    /// messages show as the user types, so this only brings the first into view and is
    /// felt.
    public private(set) var check = FormCheck<String>()
    /// True once the server moved the employee; the sheet closes then.
    public private(set) var isConfirmed = false
    private var days: [String: String]

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let employees: any EmployeeRepository

    public init(
        employeeID: String,
        policy: LeavePolicyOption,
        preview: LeavePolicyChangePreview,
        messages: MessageCenter,
        employees: any EmployeeRepository
    ) {
        self.employeeID = employeeID
        self.policy = policy
        self.messages = messages
        self.employees = employees
        currentRows = preview.currentSummary.enumerated().map { index, item in Self.balanceRow(item, index: index) }
        var allocations: [LeavePolicyAllocationRow] = []
        var days: [String: String] = [:]
        for balance in preview.newBalances {
            guard let code = EmployeeText.filled(balance.leaveCode), days[code] == nil else { continue }
            allocations.append(LeavePolicyAllocationRow(
                code: code,
                name: balance.leaveName ?? "",
                isPaid: balance.leaveType.map { $0 == 1 }
            ))
            days[code] = EmployeeText.number(balance.allocatedDays ?? 0)
        }
        self.allocations = allocations
        self.days = days
        let newCodes = Set(allocations.map(\.code))
        removedRows = preview.currentSummary.enumerated().compactMap { index, item in
            guard let code = EmployeeText.filled(item.leaveCode), !newCodes.contains(code) else { return nil }
            return Self.balanceRow(item, index: index)
        }
    }

    /// "Review balances before switching to Policy…".
    public var description: DisplayText {
        .key(.changeLeavePolicyDesc, [policy.policyName ?? ""])
    }

    public func days(for code: String) -> String {
        days[code] ?? ""
    }

    /// Digits and one point.
    public func setDays(_ text: String, for code: String) {
        guard days[code] != nil else { return }
        days[code] = EmployeeRules.daysInput(text)
    }

    /// The server takes 0 to 365 days.
    public func daysError(for code: String) -> DisplayText? {
        guard let value = Double(days[code] ?? ""), value > EmployeeRules.maxAllocatedDays else { return nil }
        return .key(.pleaseEnterAValueLessThanTheMaximumNumberOf)
    }

    public var canConfirm: Bool {
        isConfirmAvailable && invalidCodes.isEmpty
    }

    /// "Confirm" is tappable until the employee was moved, except while it is being sent.
    public var isConfirmAvailable: Bool {
        !isConfirming && !isConfirmed
    }

    private var invalidCodes: [String] {
        allocations.map(\.code).filter { (code: String) in daysError(for: code) != nil }
    }

    /// What is sent: each type of the new policy with its days; an empty field is 0, as in
    /// the Flutter dialog.
    var overrides: [LeaveBalanceOverride] {
        allocations.map { row in
            LeaveBalanceOverride(leaveCode: row.code, allocatedDays: Double(days[row.code] ?? "") ?? 0)
        }
    }

    public func confirm() async {
        guard isConfirmAvailable, check.attempt(invalidCodes) else { return }
        isConfirming = true
        defer { isConfirming = false }
        do {
            try await employees.confirmLeavePolicyChange(employeeID: employeeID, policyID: policy.id, overrides: overrides)
            isConfirmed = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    static func balanceRow(_ item: LeaveSummaryItem, index: Int) -> LeavePolicyBalanceRow {
        let allocated = item.allocated ?? 0
        let taken = item.taken ?? 0
        let remaining = item.remaining ?? max(0, allocated - taken)
        return LeavePolicyBalanceRow(
            id: (item.leaveCode ?? "") + "-\(index)",
            name: item.leaveName ?? "",
            code: item.leaveCode ?? "",
            taken: EmployeeText.number(taken),
            remainingOfTotal: EmployeeText.number(remaining) + " / " + EmployeeText.number(allocated)
        )
    }
}
