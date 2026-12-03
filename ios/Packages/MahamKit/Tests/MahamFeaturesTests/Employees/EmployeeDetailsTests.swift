import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Employees: details")
struct EmployeeDetailsTests {
    @Test("the record is read again behind the list's row and shown in sections")
    func sections() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.details(initial: EmployeeSample.employee())
        #expect(model.showsContent)
        await model.start()
        #expect(harness.employees.detailReads.get() == 1)

        let header = model.header
        #expect(header?.name == "Ali Hassan" && header?.typeTitle == "Security Guard")
        #expect(header?.employeeNumber == "EMP000123" && header?.isActive == true)
        #expect(header?.location == "Salmiya, Kuwait")

        let personal = model.sections.first { $0.kind == .personal }
        #expect(personal?.rows.map(\.field) == [.dateOfBirth, .nationality, .gender, .qualification, .employeeNumber, .phone, .email])
        #expect(personal?.rows.first?.value == .verbatim("01 May 1990"))
        #expect(personal?.rows[2].value == .key(.male))
        let professional = model.sections.first { $0.kind == .professional }
        #expect(professional?.rows.first { $0.field == .weekOff }?.value
            == .joined([.key(.friday), .verbatim(", "), .key(.saturday)]))
        #expect(professional?.rows.first { $0.field == .joinDate }?.value == .verbatim("10 Jan 2023"))
        #expect(professional?.rows.first { $0.field == .leavePolicy }?.value == .verbatim("Standard"))
        #expect(model.sections.map(\.kind) == [.personal, .professional, .identification, .physical, .permanentAddress, .presentAddress, .notes])
        #expect(model.stats.map(\.value) == [.verbatim("5"), .verbatim("Tower A"), .joined([.key(.friday), .verbatim(", "), .key(.saturday)]), .verbatim("Standard")])
    }

    @Test("the document tiles only say whether each number is filled in")
    func documentTiles() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.details(initial: EmployeeSample.employee())
        #expect(model.documentTiles.map(\.status) == [.verified, .notUploaded, .pending])
        #expect(model.documentTiles.map(\.status.title) == [.verified, .documentNotUploaded, .pending])
        #expect(model.attachments.map(\.name) == ["civil.pdf"])
    }

    @Test("a record that names its site by id only finds the name in the site list")
    func siteName() async {
        let harness = await EmployeeHarness(.siteSupervisor)
        var employee = EmployeeSample.employee()
        employee.site = nil
        harness.employees.detailOutcome.set(.success(employee))
        let model = harness.details()
        #expect(!model.showsContent)
        await model.start()
        #expect(model.phase == .loaded)
        #expect(model.siteName == "Tower A")
        #expect(harness.employees.siteReads.get() == 1)
    }

    @Test("a first load that fails replaces the screen; staff without employee_view are kept out")
    func failureAndAccess() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.detailOutcome.set(.failure(.noConnection))
        let model = harness.details()
        await model.start()
        #expect(model.phase.failure != nil)
        #expect(!(await EmployeeHarness(.companyRole, permissions: [.employeeList])).details().canView)
        #expect((await EmployeeHarness(.companyRole, permissions: [.employeeView])).details().canView)
    }

    @Test("the number is copied, and payroll opens its own screen")
    func actions() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.details(initial: EmployeeSample.employee())
        let clipboard = RecordingClipboard()
        model.copyEmployeeNumber(with: clipboard)
        #expect(clipboard.copied == ["EMP000123"])
        #expect(harness.menu.successText == .key(.copiedToClipboard))
        model.openPayrollHistory()
        #expect(harness.pushed == [.employeePayrollHistory(employeeID: "g-1")])
    }

    @Test("the leave balances read each type's figures and rules")
    func leaveBalances() async {
        let harness = await EmployeeHarness(.company)
        harness.leaves.balanceOutcome.set(.success(LeaveBalances(hasAssignment: true, policyName: "Standard", balances: [
            LeaveBalance(
                leaveTypeID: "lt-1", leaveName: "Annual", leaveCode: "AL", paidType: 1, allocatedDays: 30, takenDays: 4.5,
                advanceNoticeRequired: true, advanceNoticeDays: [LeaveNoticeRule(leaveDays: 3, applyBeforeDays: 7)],
                carryForwardDays: 5, eligibleAfterDays: 90
            ),
            LeaveBalance(leaveTypeID: "lt-2", leaveName: "Unpaid", paidType: 0, allocatedDays: 10, takenDays: 12),
        ])))
        let model = harness.details(initial: EmployeeSample.employee()).makeLeaveBalances(leaves: harness.leaves)
        #expect(model.title == .joined([.key(.leaveBalances), .verbatim(" - Standard")]))
        await model.start()
        #expect(harness.leaves.balanceRequests.get() == ["g-1"])
        #expect(model.rows.count == 2)
        let annual = model.rows[0]
        #expect(annual.paidTitle == .leavePaidShort && annual.allocated == "30" && annual.taken == "4.5" && annual.remaining == "25.5")
        #expect(annual.carryForward == "5" && annual.eligibleAfter == "90")
        #expect(annual.noticeRules == [.key(.advanceNoticeRuleHint, ["3", "7"])])
        #expect(model.rows[1].paidTitle == .leaveUnpaidShort && model.rows[1].remaining == "0")
    }
}

final class RecordingClipboard: TextClipboard, @unchecked Sendable {
    private(set) var copied: [String] = []

    func copy(_ text: String) {
        copied.append(text)
    }
}
