import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("The only choice is chosen by itself")
@MainActor
struct OnlyChoiceTests {
    @Test("one option is chosen when nothing is; a choice already made is kept")
    func rule() {
        #expect(OnlyChoice.pick(["a"], current: nil) == "a")
        #expect(OnlyChoice.pick(["a", "b"], current: nil) == nil)
        #expect(OnlyChoice.pick([String](), current: nil) == nil)
        #expect(OnlyChoice.pick(["a"], current: "z") == "z")

        #expect(OnlyChoice.isFixed(["a"], chosen: "a"))
        #expect(!OnlyChoice.isFixed(["a"], chosen: nil))
        // A stored value that is no longer on offer keeps its picker.
        #expect(!OnlyChoice.isFixed(["a"], chosen: "z"))
        #expect(!OnlyChoice.isFixed(["a", "b"], chosen: "a"))
    }

    @Test("a complaint's only role is chosen; two roles still ask")
    func complaintRole() async {
        let harness = await ComplaintHarness(.guard)
        harness.complaints.rolesOutcome.set(.success([AssignableRole(id: "r-1", roleName: "Supervisors")]))
        let model = harness.form()
        await model.start()
        #expect(model.selectedRole?.id == "r-1")
        #expect(model.isRoleFixed)

        let two = await ComplaintHarness(.guard)
        let asks = two.form()
        await asks.start()
        #expect(asks.selectedRole == nil)
        #expect(!asks.isRoleFixed)
    }

    @Test("a support ticket's only role is chosen")
    func ticketRole() async {
        let harness = await SupportHarness(.guard)
        harness.tickets.roleList.set([AssignableRole(id: "r-1", roleName: "Support")])
        let model = harness.form()
        await model.start()
        #expect(model.selectedRole?.id == "r-1")
        #expect(model.isRoleFixed)
    }

    @Test("a new leave with one leave type takes it, and keeps the balance hint")
    func leaveType() async {
        let harness = await LeaveHarness(.guard, guardDetails: GuardDetails(leavePolicyID: "p-1", weekOffDays: [5, 6]))
        harness.leaves.typeOutcome.set(.success([LeaveSample.types[0]]))
        let model = harness.form(.applyOwn)
        await model.start()
        #expect(model.leaveTypeID == "t-1")
        #expect(model.isLeaveTypeFixed)
        #expect(model.balanceHint != nil)

        let several = await LeaveHarness(.guard, guardDetails: GuardDetails(leavePolicyID: "p-1", weekOffDays: [5, 6]))
        let asks = several.form(.applyOwn)
        await asks.start()
        #expect(asks.leaveTypeID == nil)
        #expect(!asks.isLeaveTypeFixed)
    }

    @Test("a site supervisor with one site has it chosen on the penalty form; with two, or as the company, nothing is")
    func penaltySite() async {
        let harness = await PenaltyHarness(.siteSupervisor)
        harness.penalties.sites.set(.success([SiteOption(id: "site-1", name: "Tower A")]))
        let model = harness.form()
        await model.start()
        #expect(model.site?.id == "site-1")
        #expect(model.isSiteFixed)
        #expect(model.personPicker != nil)

        let two = await PenaltyHarness(.siteSupervisor)
        let asks = two.form()
        await asks.start()
        #expect(asks.site == nil)
        #expect(!asks.isSiteFixed)

        let company = await PenaltyHarness(.company)
        company.penalties.sites.set(.success([SiteOption(id: "site-1", name: "Tower A")]))
        let owner = company.form()
        await owner.start()
        #expect(owner.site == nil)
        #expect(company.penalties.siteSearches.get().isEmpty)
    }

    @Test("a new employee takes the only active type, site and leave policy; a change keeps its own")
    func employeeForm() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.policies.set([LeavePolicyOption(id: "p-1", policyName: "Standard")])
        let model = harness.form()
        await model.start()
        // One active type and one active site in the samples.
        #expect(model.employeeTypeID == "t-1")
        #expect(model.employeeTypeTitle == "Security Guard")
        #expect(model.isEmployeeTypeFixed)
        #expect(model.siteID == "s-1")
        #expect(model.isSiteFixed)
        #expect(model.leavePolicyID == "p-1")
        #expect(model.isLeavePolicyFixed)

        let two = await EmployeeHarness(.company)
        let asks = two.form()
        await asks.start()
        #expect(asks.leavePolicyID == nil)
        #expect(!asks.isLeavePolicyFixed)
    }

    @Test("a site with one active shift has it chosen on a new schedule")
    func scheduleShift() async {
        let harness = await PlanningHarness(.company)
        harness.shiftings.active.set([
            "s-1": .success([
                PlanningSample.shifting("sh-1"),
                PlanningSample.shifting("sh-2", isActive: 2),
            ]),
        ])
        let model = harness.scheduleForm()
        await model.start()

        await model.selectSite(id: "s-1")

        #expect(model.shiftID == "sh-1")
        #expect(model.isShiftFixed)
    }
}
