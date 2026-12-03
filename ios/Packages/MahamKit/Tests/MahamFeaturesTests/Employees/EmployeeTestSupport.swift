import Foundation
import MahamCore
@testable import MahamFeatures

final class StubEmployeeRepository: EmployeeRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case delete(String)
        case toggle(String)
        case notify(String)
        case createType(String)
        case updateType(id: String, title: String)
        case deleteType(String)
        case toggleType(String)
        case check(String)
        case preview(employee: String, policy: String)
        case confirm(employee: String, policy: String, overrides: [LeaveBalanceOverride])
    }

    let queries = Locked<[EmployeeQuery]>([])
    let pages = Locked<[Int: Result<EmployeePage, APIError>]>([:])
    let detailOutcome = Locked<Result<Employee, APIError>>(.success(EmployeeSample.employee()))
    let detailReads = Locked(0)
    let created = Locked<[EmployeeDraft]>([])
    let updated = Locked<[EmployeeDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let typeQueries = Locked<[EmployeeTypeQuery]>([])
    let typePages = Locked<[Int: Result<EmployeeTypePage, APIError>]>([:])
    let typeFilters = Locked<[Int?]>([])
    let types = Locked<[EmployeeType]>(EmployeeSample.types)
    let siteList = Locked<Result<[EmployeeSiteOption], APIError>>(.success(EmployeeSample.sites))
    let siteReads = Locked(0)
    let policies = Locked<[LeavePolicyOption]>(EmployeeSample.policies)
    let stateLists = Locked<[String: [PlaceOption]]>(EmployeeSample.states)
    let cityLists = Locked<[String: [PlaceOption]]>(EmployeeSample.cities)
    let defaults = Locked<Result<EmployeeFormDefaults, APIError>>(.success(EmployeeFormDefaults(assetReturnEnabled: true)))
    let selfieSettings = Locked<Result<SelfieReminderSettings, APIError>>(.success(SelfieReminderSettings()))
    let selfiePermissionSkips = Locked<[Bool]>([])
    let changeCheck = Locked<LeavePolicyChangeCheck>(LeavePolicyChangeCheck(canChange: true))
    let preview = Locked<LeavePolicyChangePreview>(EmployeeSample.preview)

    func employees(_ query: EmployeeQuery, page: Int, limit: Int) async throws -> EmployeePage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? EmployeePage()
    }

    func employee(id: String) async throws -> Employee {
        detailReads.update { $0 += 1 }
        return try detailOutcome.get().get()
    }

    func createEmployee(_ draft: EmployeeDraft) async throws {
        created.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateEmployee(id: String, _ draft: EmployeeDraft) async throws {
        updated.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func deleteEmployee(id: String) async throws {
        try record(.delete(id))
    }

    func toggleEmployeeStatus(id: String) async throws {
        try record(.toggle(id))
    }

    func sendDocumentNotification(employeeID: String) async throws {
        try record(.notify(employeeID))
    }

    func employeeTypes(_ query: EmployeeTypeQuery, page: Int, limit: Int) async throws -> EmployeeTypePage {
        typeQueries.update { $0.append(query) }
        return try typePages.get()[page]?.get() ?? EmployeeTypePage()
    }

    func allEmployeeTypes(activeStatus: Int?) async throws -> [EmployeeType] {
        typeFilters.update { $0.append(activeStatus) }
        return types.get().filter { activeStatus == nil || $0.isActive == activeStatus }
    }

    func createEmployeeType(title: String) async throws {
        try record(.createType(title))
    }

    func updateEmployeeType(_ type: EmployeeType, title: String) async throws {
        try record(.updateType(id: type.id, title: title))
    }

    func deleteEmployeeType(id: String) async throws {
        try record(.deleteType(id))
    }

    func toggleEmployeeTypeStatus(id: String) async throws {
        try record(.toggleType(id))
    }

    func sites() async throws -> [EmployeeSiteOption] {
        siteReads.update { $0 += 1 }
        return try siteList.get().get()
    }

    func leavePolicies() async throws -> [LeavePolicyOption] {
        policies.get()
    }

    func states(countryID: String) async throws -> [PlaceOption] {
        stateLists.get()[countryID] ?? []
    }

    func cities(stateID: String) async throws -> [PlaceOption] {
        cityLists.get()[stateID] ?? []
    }

    func formDefaults() async throws -> EmployeeFormDefaults {
        try defaults.get().get()
    }

    func selfieReminderSettings(skipsPermission: Bool) async throws -> SelfieReminderSettings {
        selfiePermissionSkips.update { $0.append(skipsPermission) }
        return try selfieSettings.get().get()
    }

    func leavePolicyChangeCheck(employeeID: String) async throws -> LeavePolicyChangeCheck {
        calls.update { $0.append(.check(employeeID)) }
        return changeCheck.get()
    }

    func previewLeavePolicyChange(employeeID: String, policyID: String) async throws -> LeavePolicyChangePreview {
        calls.update { $0.append(.preview(employee: employeeID, policy: policyID)) }
        return preview.get()
    }

    func confirmLeavePolicyChange(employeeID: String, policyID: String, overrides: [LeaveBalanceOverride]) async throws {
        try record(.confirm(employee: employeeID, policy: policyID, overrides: overrides))
    }

    private func record(_ call: Call) throws {
        calls.update { $0.append(call) }
        try callOutcome.get().get()
    }
}

final class StubAccountPasswordRepository: AccountPasswordRepository, @unchecked Sendable {
    struct Reset: Sendable, Equatable {
        let userID: String
        let password: String
        let confirmation: String
    }

    let resets = Locked<[Reset]>([])
    let outcome = Locked<Result<Void, APIError>>(.success(()))

    func resetPassword(userID: String, newPassword: String, confirmation: String) async throws {
        resets.update { $0.append(Reset(userID: userID, password: newPassword, confirmation: confirmation)) }
        try outcome.get().get()
    }
}

enum EmployeeSample {
    static let types = [
        EmployeeType(id: "t-1", title: "Security Guard", isActive: 1),
        EmployeeType(id: "t-2", title: "Supervisor", isActive: 2),
    ]

    static let sites = [
        EmployeeSiteOption(id: "s-1", name: "Tower A", email: "a@site.com", isActive: 1),
        EmployeeSiteOption(id: "s-2", name: "Tower B", isActive: 2),
    ]

    static let policies = [
        LeavePolicyOption(id: "p-1", policyName: "Standard"),
        LeavePolicyOption(id: "p-2", policyName: "Senior"),
    ]

    static let states: [String: [PlaceOption]] = [
        "c-kw": [PlaceOption(id: "st-1", name: "Hawalli"), PlaceOption(id: "st-2", name: "Ahmadi")],
        "c-in": [],
    ]

    static let cities: [String: [PlaceOption]] = [
        "st-1": [PlaceOption(id: "ci-1", name: "Salmiya")],
        "st-2": [],
    ]

    static let preview = LeavePolicyChangePreview(
        currentPolicyID: "p-1",
        newPolicyID: "p-2",
        newPolicyName: "Senior",
        currentSummary: [
            LeaveSummaryItem(leaveCode: "AL", leaveName: "Annual", allocated: 30, taken: 5, remaining: 25),
            LeaveSummaryItem(leaveCode: "SL", leaveName: "Sick", allocated: 10, taken: 0, remaining: 10),
        ],
        newSummary: [LeaveSummaryItem(leaveCode: "AL", leaveName: "Annual", allocated: 35, taken: 5, remaining: 30)],
        newBalances: [LeavePolicyNewBalance(leaveCode: "AL", leaveName: "Annual", leaveType: 1, allocatedDays: 35)]
    )

    static func employee(
        _ id: String = "g-1",
        isActive: Int = 1,
        email: String? = "ali@example.com",
        mobile: String? = "+965 55512345",
        siteID: String? = "s-1",
        expired: Bool = false
    ) -> Employee {
        Employee(
            id: id,
            name: "Ali Hassan",
            email: email,
            mobile: mobile,
            profileImage: "profile/ali.jpg",
            isActive: isActive,
            address: Address(fullAddress: "Block 4, Street 2", country: "Kuwait", state: "Hawalli", city: "Salmiya"),
            countryID: "c-kw",
            stateID: "st-1",
            cityID: "ci-1",
            details: GuardDetails(
                gender: .male,
                dateOfBirth: HomeSample.date("1990-05-01T00:00:00Z"),
                height: "175",
                weight: "80",
                guardTypeID: "t-1",
                joinDate: HomeSample.date("2023-01-09T21:00:00Z"),
                notes: "Night shifts",
                guardNumber: "EMP000123",
                nationalityID: "c-in",
                civilID: "123456789012",
                civilIDExpiryDate: HomeSample.date("2030-01-01T00:00:00Z"),
                presentAddress: Address(fullAddress: "Block 4, Street 2", country: "Kuwait", state: "Hawalli", city: "Salmiya"),
                qualification: "Diploma",
                experience: 5,
                siteManagementID: siteID,
                leavePolicyID: "p-1",
                weekOffDays: [5, 6],
                assetReturnEnabled: true
            ),
            employeeType: EmployeeType(id: "t-1", title: "Security Guard"),
            site: siteID.map { SiteOption(id: $0, name: "Tower A") },
            isDocumentExpired: expired,
            nationalityText: "Indian",
            documents: [TaskDocument(id: "d-1", name: "civil.pdf", fileURL: "document/civil.pdf", fileType: "document", fileSize: 120)],
            leavePolicy: LeavePolicyOption(id: "p-1", policyName: "Standard")
        )
    }
}

/// A signed-in session with the employee models and what they talk to.
@MainActor
struct EmployeeHarness {
    let menu: MenuHarness
    let employees = StubEmployeeRepository()
    let selfieRequests = StubSelfieRequestRepository()
    let profiles = StubProfileRepository()
    let uploads = StubUploadRepository()
    let faces = StubFaceDetector()
    let passwords = StubAccountPasswordRepository()
    let leaves = StubLeaveRepository()
    let changes = EmployeeChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = [], twoFactor: TwoFactorStatus = .disabled) async {
        var user = HomeSample.user(accountType)
        user.twoFactorStatus = twoFactor
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
        profiles.countries.set([
            NationalityOption(id: "c-kw", name: "Kuwait", nationality: "Kuwaiti"),
            NationalityOption(id: "c-in", name: "India", nationality: "Indian"),
        ])
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list(initialSite: SiteOption? = nil) -> EmployeeListModel {
        EmployeeListModel(
            initialSite: initialSite,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            employees: employees,
            users: menu.users,
            selfieRequests: selfieRequests,
            changes: changes,
            timekeeper: time.running
        )
    }

    func details(_ id: String = "g-1", initial: Employee? = nil) -> EmployeeDetailsModel {
        EmployeeDetailsModel(
            employeeID: id,
            initial: initial,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            employees: employees,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ arguments: EmployeeFormArguments = .add) -> EmployeeFormModel {
        EmployeeFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            employees: employees,
            profiles: profiles,
            uploads: uploads,
            faces: faces,
            changes: changes,
            timekeeper: time.running
        )
    }

    func passwordReset(_ arguments: AccountPasswordResetArguments = AccountPasswordResetArguments(userID: "g-1", name: "Ali")) -> AccountPasswordResetModel {
        AccountPasswordResetModel(
            arguments: arguments,
            navigation: navigation,
            messages: menu.messages,
            passwords: passwords,
            changes: changes
        )
    }

    func types() -> EmployeeTypeListModel {
        EmployeeTypeListModel(session: session, messages: menu.messages, employees: employees, timekeeper: time.running)
    }

    func typeForm(_ type: EmployeeType? = nil) -> EmployeeTypeFormModel {
        EmployeeTypeFormModel(type: type, messages: menu.messages, employees: employees)
    }
}
