import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Permission checks")
struct PermissionTests {
    @Test(
        "the owner, site supervisors and guards are allowed by account type alone",
        arguments: [AccountType.company, .siteSupervisor, .guard]
    )
    func notLimitedByPermissions(accountType: AccountType) async {
        let harness = await SessionHarness.signedIn(as: accountType)
        let access = harness.session.access

        #expect(access.accountType == accountType)
        #expect(access.allows(.employeeList))
        #expect(access.allows(PermissionRequirement.key(.supervisorRoleAdd)))
        #expect(access.allows(PermissionRequirement.all([.employeeList, .employeeAdd])))
        #expect(access.allows(PermissionRequirement.any([.policyList, .policyListAlt])))
        #expect(access.allows(PermissionRequirement.none))
    }

    @Test("company staff are allowed what the keys of their role say")
    func companyRole() async {
        let harness = await SessionHarness.signedIn(
            as: .companyRole,
            permissions: PermissionSet([.employeeList, .employeeAdd, .policyListAlt])
        )
        let access = harness.session.access

        #expect(access.allows(.employeeList))
        #expect(access.allows(.employeeDelete) == false)
        #expect(access.allows(PermissionRequirement.none))
        #expect(access.allows(PermissionRequirement.key(.employeeAdd)))
        #expect(access.allows(PermissionRequirement.key(.shiftingList)) == false)
        #expect(access.allows(PermissionRequirement.all([.employeeList, .employeeAdd])))
        #expect(access.allows(PermissionRequirement.all([.employeeList, .employeeUpdate])) == false)
        #expect(access.allows(PermissionRequirement.any([.policyList, .policyListAlt])))
        #expect(access.allows(PermissionRequirement.any([.policyList, .policyCreateList])) == false)
    }

    @Test("company staff without any key are allowed only what needs none")
    func companyRoleWithoutKeys() async {
        let harness = await SessionHarness.signedIn(as: .companyRole)
        let access = harness.session.access

        #expect(access.allows(.companyDashboard) == false)
        #expect(access.allows(PermissionRequirement.none))
        // An empty any-of list requires nothing, as the Flutter PermissionGuard treats it.
        #expect(access.allows(PermissionRequirement.any([])))
        #expect(access.allows(PermissionRequirement.all([])))
    }

    @Test("a permission the server sends that this app has no name for does not allow anything else")
    func unknownKeys() {
        let access = AccessControl(accountType: .companyRole, permissions: PermissionSet(keys: ["guard_list"]))
        #expect(access.allows(.employeeList) == false)
    }

    @Test("an access rule first asks who the thing exists for")
    func accessRules() {
        let owner = AccessControl(accountType: .company)
        let staff = AccessControl(accountType: .companyRole, permissions: PermissionSet([.shiftingList]))
        let supervisor = AccessControl(accountType: .siteSupervisor)
        let employee = AccessControl(accountType: .guard)

        // The Site card: owner and staff, staff need `site_list`.
        let sites = AccessRule.company(.key(.siteList))
        #expect(owner.allows(sites))
        #expect(staff.allows(sites) == false)
        #expect(supervisor.allows(sites) == false)
        #expect(employee.allows(sites) == false)

        // The Shifting card: also site supervisors, staff need `shifting_list`.
        let shifting = AccessRule.managers(.key(.shiftingList))
        #expect(owner.allows(shifting))
        #expect(staff.allows(shifting))
        #expect(supervisor.allows(shifting))
        #expect(employee.allows(shifting) == false)

        // The Task Penalties card: site supervisors only.
        #expect(supervisor.allows(AccessRule.siteSupervisors))
        #expect(owner.allows(AccessRule.siteSupervisors) == false)
        #expect(staff.allows(AccessRule.siteSupervisors) == false)

        // The SOS button: site supervisors and guards.
        #expect(supervisor.allows(AccessRule.fieldStaff))
        #expect(employee.allows(AccessRule.fieldStaff))
        #expect(owner.allows(AccessRule.fieldStaff) == false)

        #expect(employee.allows(AccessRule.guards))
        #expect(supervisor.allows(AccessRule.guards) == false)

        for access in [owner, staff, supervisor, employee] {
            #expect(access.allows(AccessRule.everyone))
        }
    }

    @Test("nobody is signed in: no rule that names account types allows anything")
    func signedOut() {
        let harness = SessionHarness()
        let access = harness.session.access

        #expect(access.accountType == .unknown)
        #expect(access.allows(AccessRule.everyone) == false)
        #expect(access.allows(AccessRule.company()) == false)
    }

    @Test(
        "account types that cannot use the app pass no rule",
        arguments: [AccountType.admin, .subAdmin, .siteManagement, .unknown]
    )
    func unsupportedAccountTypes(accountType: AccountType) {
        let access = AccessControl(accountType: accountType)
        #expect(access.allows(AccessRule.everyone) == false)
        #expect(access.allows(AccessRule.managers()) == false)
    }

    @Test("permissions that change while signed in change the answers")
    func liveChange() async {
        let harness = await SessionHarness.signedIn(as: .companyRole, permissions: PermissionSet([.employeeList]))
        #expect(harness.session.access.allows(.leaveList) == false)

        harness.users.permissionScript.set(Script([.success(PermissionSet([.employeeList, .leaveList]))]))
        await harness.session.refreshPermissions()

        #expect(harness.session.access.allows(.leaveList))
    }

    @Test("a refresh that changes the keys is reported; one that brings the same keys, and a sign-out, are not")
    func changeReported() async throws {
        let harness = await SessionHarness.signedIn(as: .companyRole, permissions: PermissionSet([.employeeList]))
        let reports = Locked(0)
        harness.session.onPermissionsChange { reports.update { $0 += 1 } }

        harness.users.permissionScript.set(Script([.success(PermissionSet([.employeeList]))]))
        await harness.session.refreshPermissions()
        #expect(reports.get() == 0)

        harness.users.permissionScript.set(Script([.success(PermissionSet([.employeeList, .leaveList]))]))
        await harness.session.refreshPermissions()
        #expect(reports.get() == 1)

        try await harness.session.signOut()
        #expect(harness.session.permissions == .empty)
        #expect(reports.get() == 1)
    }
}
