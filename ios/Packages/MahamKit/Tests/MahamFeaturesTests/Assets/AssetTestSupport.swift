import Foundation
import MahamCore
@testable import MahamFeatures

final class StubAssetRepository: AssetRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case createCategory(String)
        case updateCategory(id: String, title: String)
        case toggleCategory(String)
        case setActive(id: String, isActive: Int)
        case delete(String)
        case returnAsset(id: String, destination: AssetReturnDestination?, notes: String?)
        case handOver(id: String, from: String, to: String, notes: String?)
    }

    let categoryQueries = Locked<[AssetCategoryQuery]>([])
    let categoryPages = Locked<[Int: Result<AssetCategoryPage, APIError>]>([:])
    let activeCategoriesOutcome = Locked<Result<[AssetCategory], APIError>>(.success(AssetSample.categories))
    let queries = Locked<[AssetQuery]>([])
    let pageRequests = Locked<[Int]>([])
    let pages = Locked<[Int: Result<AssetPage, APIError>]>([:])
    let heldSearches = Locked<[String?]>([])
    let detailOutcome = Locked<Result<Asset, APIError>>(.success(AssetSample.asset()))
    let created = Locked<[AssetDraft]>([])
    let updated = Locked<[AssetDraft]>([])
    let assignments = Locked<[AssetAssignmentDraft]>([])
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let handover = Locked<Result<[AssetRecipient], APIError>>(.success([
        AssetRecipient(id: "g-1", name: "Sara"), AssetRecipient(id: "g-2", name: "Bilal"),
    ]))
    let sites = Locked<Result<[SiteOption], APIError>>(.success(RecordSample.sites))
    let supervisorRequests = Locked<[String]>([])
    let supervisors = Locked<[AssetRecipient]>([
        AssetRecipient(id: "ss-1", name: "Omar", supervisorNumber: "SS-7"), AssetRecipient(id: "ss-2", name: "Huda"),
    ])
    let employeeRequests = Locked<[String?]>([])
    let employees = Locked<[AssetRecipient]>([
        AssetRecipient(id: "g-1", name: "Sara", siteName: "Tower A"), AssetRecipient(id: "g-2", name: "Bilal"),
    ])

    func categories(_ query: AssetCategoryQuery, page: Int, limit: Int) async throws -> AssetCategoryPage {
        categoryQueries.update { $0.append(query) }
        return try categoryPages.get()[page]?.get() ?? AssetCategoryPage()
    }

    func activeCategories() async throws -> [AssetCategory] {
        try activeCategoriesOutcome.get().get()
    }

    func createCategory(title: String) async throws {
        calls.update { $0.append(.createCategory(title)) }
        try callOutcome.get().get()
    }

    func updateCategory(id: String, title: String) async throws {
        calls.update { $0.append(.updateCategory(id: id, title: title)) }
        try callOutcome.get().get()
    }

    func toggleCategoryStatus(id: String) async throws {
        calls.update { $0.append(.toggleCategory(id)) }
        try callOutcome.get().get()
    }

    func assets(_ query: AssetQuery, page: Int, limit: Int) async throws -> AssetPage {
        queries.update { $0.append(query) }
        pageRequests.update { $0.append(limit) }
        return try pages.get()[page]?.get() ?? AssetPage()
    }

    func heldAssets(search: String?, page: Int, limit: Int) async throws -> AssetPage {
        heldSearches.update { $0.append(search) }
        return try pages.get()[page]?.get() ?? AssetPage()
    }

    func asset(id: String) async throws -> Asset {
        try detailOutcome.get().get()
    }

    func createAsset(_ draft: AssetDraft) async throws {
        created.update { $0.append(draft) }
        try callOutcome.get().get()
    }

    func updateAsset(id: String, _ draft: AssetDraft) async throws {
        updated.update { $0.append(draft) }
        try callOutcome.get().get()
    }

    func setAssetActive(id: String, isActive: Int) async throws {
        calls.update { $0.append(.setActive(id: id, isActive: isActive)) }
        try callOutcome.get().get()
    }

    func deleteAsset(id: String) async throws {
        calls.update { $0.append(.delete(id)) }
        try callOutcome.get().get()
    }

    func assign(_ draft: AssetAssignmentDraft) async throws {
        assignments.update { $0.append(draft) }
        try callOutcome.get().get()
    }

    func returnAsset(id: String, destination: AssetReturnDestination?, notes: String?) async throws {
        calls.update { $0.append(.returnAsset(id: id, destination: destination, notes: notes)) }
        try callOutcome.get().get()
    }

    func handOver(id: String, fromEmployeeID: String, toEmployeeID: String, notes: String?) async throws {
        calls.update { $0.append(.handOver(id: id, from: fromEmployeeID, to: toEmployeeID, notes: notes)) }
        try callOutcome.get().get()
    }

    func handoverEmployees() async throws -> [AssetRecipient] {
        try handover.get().get()
    }

    func activeSites() async throws -> [SiteOption] {
        try sites.get().get()
    }

    func activeSiteSupervisors(siteID: String) async throws -> [AssetRecipient] {
        supervisorRequests.update { $0.append(siteID) }
        return supervisors.get()
    }

    func activeEmployees(siteID: String?) async throws -> [AssetRecipient] {
        employeeRequests.update { $0.append(siteID) }
        return employees.get()
    }
}

enum AssetSample {
    static let categories = [
        AssetCategory(id: "c-1", title: "Device", isActive: 1),
        AssetCategory(id: "c-2", title: "Uniform", isActive: 1),
    ]

    static func asset(
        _ id: String = "a-1",
        status: AssetHolding = .available,
        isActive: Int = 1,
        guardID: String? = nil,
        supervisorID: String? = nil,
        siteID: String? = nil,
        assignment: AssetActiveAssignment? = nil
    ) -> Asset {
        Asset(
            id: id,
            name: "Radio",
            serialNumber: "RD-1",
            categoryID: "c-1",
            categoryName: "Device",
            condition: 2,
            description: "Handheld",
            photos: [TaskDocument(name: "radio.jpg", fileURL: "asset/radio.jpg", fileType: "image/jpeg", fileSize: 120)],
            status: status.rawValue,
            currentGuardID: guardID,
            currentGuardName: guardID == nil ? nil : "Sara",
            currentSupervisorID: supervisorID,
            currentSupervisorName: supervisorID == nil ? nil : "Omar",
            currentSiteID: siteID,
            currentSiteName: siteID == nil ? nil : "Tower A",
            isActive: isActive,
            addedByName: "Owner",
            createdAt: HomeSample.date("2023-11-14T06:30:00Z"),
            activeAssignment: assignment
        )
    }
}

/// A signed-in session with the asset models and what they talk to.
@MainActor
struct AssetHarness {
    let menu: MenuHarness
    let assets = StubAssetRepository()
    let uploads = StubUploadRepository()
    let changes = AssetChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = [], canReturn: Bool = false) async {
        var user = HomeSample.user(accountType)
        if canReturn {
            user.guardDetails = GuardDetails(assetReturnEnabled: true)
        }
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list() -> AssetListModel {
        AssetListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            assets: assets,
            changes: changes,
            timekeeper: time.running
        )
    }

    func details(_ asset: Asset = AssetSample.asset()) -> AssetDetailsModel {
        AssetDetailsModel(
            asset: asset,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            assets: assets,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ asset: Asset? = nil) -> AssetFormModel {
        AssetFormModel(asset: asset, messages: menu.messages, assets: assets, uploads: uploads)
    }

    func assign(_ asset: Asset? = nil, isReassignment: Bool = false) -> AssetAssignModel {
        AssetAssignModel(asset: asset, isReassignment: isReassignment, session: session, messages: menu.messages, assets: assets)
    }

    func handover(_ asset: Asset) -> AssetHandoverModel {
        AssetHandoverModel(asset: asset, messages: menu.messages, assets: assets)
    }

    func returning(_ asset: Asset, asksDestination: Bool = false) -> AssetReturnModel {
        AssetReturnModel(asset: asset, asksDestination: asksDestination, session: session, messages: menu.messages, assets: assets)
    }

    func history(_ asset: Asset = AssetSample.asset()) -> AssetHistoryModel {
        AssetHistoryModel(asset: asset, session: session, assets: assets, timekeeper: time.running)
    }

    func categories() -> AssetCategoryListModel {
        AssetCategoryListModel(session: session, messages: menu.messages, assets: assets, timekeeper: time.running)
    }

    func categoryForm(_ category: AssetCategory? = nil) -> AssetCategoryFormModel {
        AssetCategoryFormModel(category: category, messages: menu.messages, assets: assets)
    }
}
