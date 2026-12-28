import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubRoleRepository: RoleRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case toggleRole(String)
        case deleteRole(String)
        case toggleStaff(String)
        case deleteStaff(String)
    }

    struct RoleWrite: Sendable, Equatable {
        let id: String?
        let name: String
        let permissionIDs: [String]
    }

    let roleQueries = Locked<[(query: CompanyRoleQuery, page: Int, limit: Int)]>([])
    let rolePages = Locked<[Int: Result<CompanyRolePage, APIError>]>([:])
    let details = Locked<Result<CompanyRoleDetails, APIError>>(.success(CompanyRoleDetails()))
    let detailReads = Locked<[String]>([])
    let catalog = Locked<Result<PermissionCatalog, APIError>>(.success(RoleSample.catalog))
    let roleWrites = Locked<[RoleWrite]>([])
    let staffQueries = Locked<[StaffQuery]>([])
    let staffPages = Locked<[Int: Result<StaffPage, APIError>]>([:])
    let created = Locked<[StaffDraft]>([])
    let updated = Locked<[(id: String, draft: StaffDraft)]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))

    func roles(_ query: CompanyRoleQuery, page: Int, limit: Int) async throws -> CompanyRolePage {
        roleQueries.update { $0.append((query, page, limit)) }
        return try rolePages.get()[page]?.get() ?? CompanyRolePage()
    }

    func roleDetails(id: String) async throws -> CompanyRoleDetails {
        detailReads.update { $0.append(id) }
        return try details.get().get()
    }

    func permissionCatalog() async throws -> PermissionCatalog {
        try catalog.get().get()
    }

    func createRole(name: String, permissionIDs: [String]) async throws {
        roleWrites.update { $0.append(RoleWrite(id: nil, name: name, permissionIDs: permissionIDs)) }
        try saveOutcome.get().get()
    }

    func updateRole(id: String, name: String, permissionIDs: [String]) async throws {
        roleWrites.update { $0.append(RoleWrite(id: id, name: name, permissionIDs: permissionIDs)) }
        try saveOutcome.get().get()
    }

    func toggleRoleStatus(id: String) async throws {
        calls.update { $0.append(.toggleRole(id)) }
        try callOutcome.get().get()
    }

    func deleteRole(id: String) async throws {
        calls.update { $0.append(.deleteRole(id)) }
        try callOutcome.get().get()
    }

    func staff(_ query: StaffQuery, page: Int, limit: Int) async throws -> StaffPage {
        staffQueries.update { $0.append(query) }
        return try staffPages.get()[page]?.get() ?? StaffPage()
    }

    func createStaff(_ draft: StaffDraft) async throws {
        created.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateStaff(id: String, _ draft: StaffDraft) async throws {
        updated.update { $0.append((id, draft)) }
        try saveOutcome.get().get()
    }

    func deleteStaff(id: String) async throws {
        calls.update { $0.append(.deleteStaff(id)) }
        try callOutcome.get().get()
    }

    func toggleStaffStatus(id: String) async throws {
        calls.update { $0.append(.toggleStaff(id)) }
        try callOutcome.get().get()
    }
}

enum RoleSample {
    static let catalog = PermissionCatalog(groups: [
        PermissionGroup(name: "Employee", permissions: [
            PermissionChoice(id: "p-1", showName: "Employee list"),
            PermissionChoice(id: "p-2", showName: "Add employee"),
        ]),
        PermissionGroup(name: "Site", permissions: [PermissionChoice(id: "p-3", showName: "Site list")]),
    ])

    static func role(_ id: String = "r-1", status: Int = 1) -> CompanyRole {
        CompanyRole(id: id, roleName: "Dispatch", status: status)
    }

    static func member(_ id: String = "u-1", isActive: Int = 1) -> StaffMember {
        StaffMember(
            id: id,
            name: "Mona Saleh",
            email: "mona@example.com",
            mobile: "+965 55512345",
            isActive: isActive,
            roleID: "r-1",
            roleName: "Dispatch"
        )
    }

    /// A staff member who holds role `r-1`.
    static func staffUser(id: String = "u-1") -> User {
        var user = HomeSample.user(.companyRole)
        user.id = id
        user.roleID = "r-1"
        return user
    }
}

@MainActor
struct RoleHarness {
    let menu: MenuHarness
    let roles = StubRoleRepository()
    let changes = RoleChangeLog()
    let passwordChanges = EmployeeChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    init(user: User, permissions: [PermissionKey]) async {
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
    }

    var pushed: [Route] { menu.pushed }

    func roleList() -> RoleListModel {
        RoleListModel(session: menu.session, navigation: menu.navigation, messages: menu.messages, roles: roles, changes: changes, timekeeper: time.running)
    }

    func roleForm(_ arguments: RoleFormArguments = .add) -> RoleFormModel {
        RoleFormModel(arguments: arguments, session: menu.session, navigation: menu.navigation, messages: menu.messages, roles: roles, changes: changes)
    }

    func staffList() -> StaffListModel {
        StaffListModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            roles: roles,
            users: menu.users,
            changes: changes,
            passwordChanges: passwordChanges,
            timekeeper: time.running
        )
    }

    func staffForm(_ arguments: StaffFormArguments = .add) -> StaffFormModel {
        StaffFormModel(arguments: arguments, session: menu.session, navigation: menu.navigation, messages: menu.messages, roles: roles, changes: changes)
    }
}

@MainActor
@Suite("Roles: the hub")
struct RoleHubTests {
    @Test("the owner sees both lists; staff see the lists of their keys")
    func entries() async {
        let owner = await RoleHarness(.company)
        #expect(RolePermissionHub.entries(for: owner.menu.session.access).map(\.route) == [.staffList, .roleList])

        let staff = await RoleHarness(.companyRole, permissions: [.supervisorRoleList])
        #expect(RolePermissionHub.entries(for: staff.menu.session.access).map(\.route) == [.roleList])
        #expect(staff.menu.session.access.allows(RoleRules.hub))

        let none = await RoleHarness(.companyRole, permissions: [.employeeList])
        #expect(RolePermissionHub.entries(for: none.menu.session.access).isEmpty)
        #expect(!none.menu.session.access.allows(RoleRules.hub))

        let guardHarness = await RoleHarness(.guard)
        #expect(!guardHarness.menu.session.access.allows(RoleRules.hub))
    }
}

@MainActor
@Suite("Roles: the role list")
struct RoleListTests {
    @Test("the owner gets every action; staff get the actions of their keys and none on their own role")
    func actions() async {
        let owner = await RoleHarness(.company)
        let ownerList = owner.roleList()
        #expect(ownerList.canView && ownerList.canAdd)
        #expect(ownerList.actions(for: RoleSample.role()) == [.toggleStatus, .edit, .delete])

        let staff = await RoleHarness(user: RoleSample.staffUser(), permissions: [.supervisorRoleList, .supervisorRoleUpdate])
        let staffList = staff.roleList()
        #expect(staffList.canView && !staffList.canAdd)
        #expect(staffList.actions(for: RoleSample.role("r-2")) == [.toggleStatus, .edit])
        #expect(staffList.actions(for: RoleSample.role("r-1")).isEmpty)

        let adder = await RoleHarness(.companyRole, permissions: [.supervisorRoleAdd])
        #expect(!adder.roleList().canView && !adder.roleList().canAdd)
    }

    @Test("the search is trimmed and lower-cased and sent with the status")
    func filters() async {
        let harness = await RoleHarness(.company)
        let model = harness.roleList()

        await model.start()
        await model.search(" Disp ")
        await model.apply(.inactive)
        #expect(model.isFilterApplied)
        await model.clearFilters()

        #expect(harness.roles.roleQueries.get().map(\.query) == [
            CompanyRoleQuery(),
            CompanyRoleQuery(search: "disp"),
            CompanyRoleQuery(search: "disp", status: 2),
            CompanyRoleQuery(search: "disp"),
        ])
    }

    @Test("the switch asks with the role's words and flips the row; delete removes it and says so")
    func perform() async {
        let harness = await RoleHarness(.company)
        harness.roles.rolePages.set([1: .success(CompanyRolePage(roles: [RoleSample.role(), RoleSample.role("r-2")], total: 2))])
        let model = harness.roleList()
        await model.start()

        let question = model.question(for: .toggleStatus, on: RoleSample.role())
        #expect(question?.title == .key(.inactiveRole) && question?.message == .key(.inactiveRoleDesc) && question?.isDestructive == true)
        #expect(model.question(for: .toggleStatus, on: RoleSample.role(status: 2))?.confirmTitle == .active)
        #expect(model.question(for: .edit, on: RoleSample.role()) == nil)

        await model.perform(.toggleStatus, on: RoleSample.role())
        await model.perform(.delete, on: RoleSample.role("r-2"))

        #expect(harness.roles.calls.get() == [.toggleRole("r-1"), .deleteRole("r-2")])
        #expect(model.list.items.map(\.id) == ["r-1"])
        #expect(model.list.items.first?.status == 2)
        #expect(harness.menu.successText == .key(.roleDeletedSuccessfully))
    }

    @Test("add and edit open the form; the list loads again after a save")
    func opening() async {
        let harness = await RoleHarness(.company)
        let model = harness.roleList()
        await model.start()

        model.add()
        model.edit(RoleSample.role())
        #expect(harness.pushed == [.roleForm(.add), .roleForm(.edit(RoleSample.role()))])

        await model.reappeared()
        #expect(harness.roles.roleQueries.get().count == 1)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.roles.roleQueries.get().count == 2)
    }

    @Test("a failed action is reported and leaves the row")
    func failure() async {
        let harness = await RoleHarness(.company)
        harness.roles.rolePages.set([1: .success(CompanyRolePage(roles: [RoleSample.role()], total: 1))])
        harness.roles.callOutcome.set(.failure(.noConnection))
        let model = harness.roleList()
        await model.start()

        await model.perform(.delete, on: RoleSample.role())

        #expect(model.list.items.map(\.id) == ["r-1"])
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
    }
}

@MainActor
@Suite("Roles: the role form")
struct RoleFormTests {
    @Test("a new role needs a valid name and a permission before it can be created")
    func create() async {
        let harness = await RoleHarness(.company)
        let model = harness.roleForm()
        await model.start()
        #expect(model.phase == .loaded && model.showsPermissions)
        #expect(harness.roles.detailReads.get().isEmpty)
        #expect(!model.canSave)

        model.setRoleName("D")
        #expect(model.nameError == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.setRoleName("  Dispatch ")
        #expect(model.nameError == nil)
        #expect(!model.canSave)

        model.toggle(PermissionChoice(id: "p-3", showName: "Site list"))
        model.toggle(PermissionChoice(id: "p-1", showName: "Employee list"))
        #expect(model.canSave)

        await model.save()

        #expect(harness.roles.roleWrites.get() == [.init(id: nil, name: "Dispatch", permissionIDs: ["p-1", "p-3"])])
        #expect(harness.menu.successText == .key(.roleCreatedSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("Create on an empty form names the role and the permissions, and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await RoleHarness(.company)
        let model = harness.roleForm()
        await model.start()
        #expect(model.isSaveAvailable)
        #expect(model.permissionsError == nil)

        await model.save()

        #expect(model.nameError == .key(.errorExtraInputRequired))
        #expect(model.permissionsError == .key(.roleSelectAtLeastOnePermission))
        #expect(model.check.firstInvalidField == .name)
        model.setRoleName("Dispatch")
        await model.save()
        #expect(model.check.firstInvalidField == .permissions)
        #expect(harness.roles.roleWrites.get().isEmpty)
    }

    @Test("module ticks and select all follow the ticks below them")
    func ticks() async {
        let harness = await RoleHarness(.company)
        let model = harness.roleForm()
        await model.start()
        let employee = RoleSample.catalog.groups[0]
        let site = RoleSample.catalog.groups[1]
        #expect(model.hasModuleToggle(employee) && !model.hasModuleToggle(site))

        model.toggleModule(employee)
        #expect(model.isModuleSelected(employee) && !model.isAllSelected)
        model.toggle(employee.permissions[0])
        #expect(!model.isModuleSelected(employee))
        model.toggleAll()
        #expect(model.isAllSelected && model.selectedIDs == ["p-1", "p-2", "p-3"])
        model.toggleAll()
        #expect(model.selectedIDs.isEmpty)
        model.toggleModule(employee)
        model.toggleModule(employee)
        #expect(model.selectedIDs.isEmpty)
    }

    @Test("a change reads the role's permissions, keeps its name and sends its id")
    func edit() async {
        let harness = await RoleHarness(.company)
        harness.roles.details.set(.success(CompanyRoleDetails(roleName: "Dispatch", status: 1, permissionIDs: ["p-2", "p-9"])))
        let model = harness.roleForm(.edit(RoleSample.role()))
        await model.start()

        #expect(harness.roles.detailReads.get() == ["r-1"])
        #expect(model.roleName == "Dispatch" && model.titleKey == .editRole && model.saveTitle == .update)
        #expect(model.canSave)

        await model.save()

        // A permission the catalogue no longer lists stays on the role.
        #expect(harness.roles.roleWrites.get() == [.init(id: "r-1", name: "Dispatch", permissionIDs: ["p-2", "p-9"])])
        #expect(harness.menu.successText == .key(.roleUpdatedSuccessfully))
    }

    @Test("the form needs the add or the update key; a failed load can be tried again")
    func accessAndFailure() async {
        let viewer = await RoleHarness(.companyRole, permissions: [.supervisorRoleList, .supervisorRoleAdd])
        #expect(viewer.roleForm().canUse)
        #expect(!viewer.roleForm(.edit(RoleSample.role())).canUse)

        let harness = await RoleHarness(.company)
        harness.roles.catalog.set(.failure(.noConnection))
        let model = harness.roleForm()
        await model.start()
        #expect(model.phase.failure != nil)

        harness.roles.catalog.set(.success(RoleSample.catalog))
        await model.load()
        #expect(model.phase == .loaded)
    }
}

@MainActor
@Suite("Roles: the staff list")
struct StaffListTests {
    @Test("the owner gets every action and the card shows the role")
    func owner() async {
        let harness = await RoleHarness(.company)
        let model = harness.staffList()
        #expect(model.canView && model.canAdd)
        let card = model.card(for: RoleSample.member())
        #expect(card.actions == [.toggleStatus, .edit, .changePassword, .delete])
        #expect(card.roleName == "Dispatch" && card.mobile == "+965 55512345")
    }

    @Test("staff get the actions of their keys and never set their own password")
    func staff() async {
        let harness = await RoleHarness(
            user: RoleSample.staffUser(id: "u-1"),
            permissions: [.supervisorList, .supervisorSupervisorChangesPassword, .supervisorDelete]
        )
        let model = harness.staffList()
        #expect(model.canView && !model.canAdd)
        #expect(model.card(for: RoleSample.member("u-2")).actions == [.changePassword, .delete])
        #expect(model.card(for: RoleSample.member("u-1")).actions == [.delete])

        let adder = await RoleHarness(.companyRole, permissions: [.supervisorList, .supervisorAdd])
        #expect(adder.staffList().canAdd)
    }

    @Test("filters, switching, deleting and opening")
    func actions() async {
        let harness = await RoleHarness(.company)
        harness.roles.staffPages.set([1: .success(StaffPage(members: [RoleSample.member(), RoleSample.member("u-2")], total: 2))])
        let model = harness.staffList()
        await model.start()
        await model.search(" Mona ")
        await model.apply(.active)
        #expect(harness.roles.staffQueries.get() == [StaffQuery(), StaffQuery(search: "mona"), StaffQuery(search: "mona", activeStatus: 1)])

        #expect(model.question(for: .toggleStatus, on: RoleSample.member())?.message
            == .format(.activeInactiveEmployeeDesc, [.key(.inActiveThisSupervisor)]))
        await model.perform(.toggleStatus, on: RoleSample.member())
        await model.perform(.delete, on: RoleSample.member("u-2"))
        #expect(harness.roles.calls.get() == [.toggleStaff("u-1"), .deleteStaff("u-2")])
        #expect(model.list.items.map(\.id) == ["u-1"] && model.list.items.first?.isActive == 2)
        #expect(harness.menu.successText == .key(.supervisorDeletedSuccessfully))

        model.add()
        model.open(.edit, for: RoleSample.member())
        #expect(harness.pushed == [.staffForm(.add), .staffForm(.edit(RoleSample.member()))])

        model.open(.changePassword, for: RoleSample.member())
        #expect(model.passwordGate.step == .needsTwoFactor)
    }

    @Test("a new password set above the list loads it again")
    func reload() async {
        let harness = await RoleHarness(.company)
        let model = harness.staffList()
        await model.start()
        harness.passwordChanges.recordChange()
        await model.reappeared()
        #expect(harness.roles.staffQueries.get().count == 2)
    }
}

@MainActor
@Suite("Roles: the staff form")
struct StaffFormTests {
    @Test("a staff member's name follows the server's person-name rule: hyphens, never first")
    func personName() async {
        let harness = await RoleHarness(.company)
        let model = harness.staffForm()
        for name in PersonNameSamples.accepted {
            model.name = name
            #expect(model.error(for: .name) == nil, "\(name)")
        }
        for name in PersonNameSamples.refused {
            model.name = name
            #expect(model.error(for: .name) == .key(.errorInvalidFullName), "\(name)")
        }
    }

    @Test("a new account reads every active role at once and checks every field")
    func create() async {
        let harness = await RoleHarness(.company)
        harness.roles.rolePages.set([0: .success(CompanyRolePage(roles: [RoleSample.role(), RoleSample.role("r-2", status: 2)]))])
        let model = harness.staffForm()
        await model.start()

        #expect(harness.roles.roleQueries.get().map(\.page) == [0])
        #expect(harness.roles.roleQueries.get().map(\.limit) == [0])
        #expect(harness.roles.roleQueries.get().first?.query == CompanyRoleQuery())
        #expect(model.roles.map(\.id) == ["r-1"])
        #expect(model.showsPassword && !model.canSave)

        model.name = "Mona 2"
        model.email = "mona@example.org"
        model.mobileNumber = "555"
        model.password = "weak"
        #expect(model.error(for: .name) == .key(.errorInvalidFullName))
        #expect(model.error(for: .email) == .key(.errorEmailAddressInvalidFormat))
        #expect(model.error(for: .mobile) == .key(.errorMobileInvalidFormat))
        #expect(model.error(for: .password) == .key(.errorPasswordInvalidPattern))

        model.name = "Mona Saleh"
        model.email = " mona@example.com"
        model.email = "mona@example.com"
        model.mobileNumber = "55512345"
        model.password = "Secret@123"
        #expect(!model.canSave)
        model.selectRole(id: "r-2")
        #expect(model.roleID == nil)
        model.selectRole(id: "r-1")
        #expect(model.canSave)

        await model.save()

        #expect(harness.roles.created.get() == [
            StaffDraft(name: "Mona Saleh", email: "mona@example.com", mobile: "+965 55512345", password: "Secret@123", roleID: "r-1"),
        ])
        #expect(harness.menu.successText == .key(.supervisorCreatedSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("Create on an empty form shows every field's message, the role's too")
    func createShowsWhatIsMissing() async {
        let harness = await RoleHarness(.company)
        harness.roles.rolePages.set([0: .success(CompanyRolePage(roles: [RoleSample.role()]))])
        let model = harness.staffForm()
        await model.start()
        #expect(model.isSaveAvailable)
        #expect(model.error(for: .role) == nil)

        await model.save()

        #expect(model.error(for: .name) == .key(.errorExtraInputRequired))
        #expect(model.error(for: .password) == .key(.errorPasswordRequired))
        #expect(model.error(for: .role) == .key(.roleIsRequired))
        #expect(model.check.firstInvalidField == .name)
        #expect(harness.roles.created.get().isEmpty)
    }

    @Test("a change starts from the row, sends no password, and is not sent when nothing changed")
    func edit() async {
        let harness = await RoleHarness(.company)
        let model = harness.staffForm(.edit(RoleSample.member()))
        await model.start()
        #expect(model.name == "Mona Saleh" && model.mobileNumber == "55512345" && model.mobileCountry == .kuwait)
        #expect(!model.showsPassword)
        // The list held no role; the account's own still shows.
        #expect(model.roleTitle == "Dispatch")
        #expect(model.canSave)

        await model.save()
        #expect(harness.roles.updated.get().isEmpty)
        #expect(harness.menu.successText == .key(.supervisorUpdatedSuccessfully))
        #expect(harness.changes.revision == 0)

        model.name = "Mona S"
        await model.save()
        #expect(harness.roles.updated.get().map(\.id) == ["u-1"])
        #expect(harness.roles.updated.get().first?.draft.password == nil)
        #expect(harness.changes.revision == 1)
    }

    @Test("the form needs the add or the update key")
    func access() async {
        let harness = await RoleHarness(.companyRole, permissions: [.supervisorList, .supervisorUpdate])
        #expect(!harness.staffForm().canUse)
        #expect(harness.staffForm(.edit(RoleSample.member())).canUse)
    }
}
