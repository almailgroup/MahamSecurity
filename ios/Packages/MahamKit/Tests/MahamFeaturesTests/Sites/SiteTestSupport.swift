import Foundation
import MahamCore
@testable import MahamFeatures

final class StubSiteRepository: SiteRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case delete(String)
        case toggle(String)
        case qrCode(String)
        case regenerate(String)
    }

    let queries = Locked<[SiteQuery]>([])
    let pages = Locked<[Int: Result<SitePage, APIError>]>([:])
    let created = Locked<[SiteDraft]>([])
    let updated = Locked<[(id: String, draft: SiteDraft)]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let stored = Locked<Result<SiteQRCode, APIError>>(.success(SiteSample.storedCode))
    let fresh = Locked<Result<SiteQRCode, APIError>>(.success(SiteSample.freshCode))

    func sites(_ query: SiteQuery, page: Int, limit: Int) async throws -> SitePage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? SitePage()
    }

    func createSite(_ draft: SiteDraft) async throws {
        created.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateSite(id: String, _ draft: SiteDraft) async throws {
        updated.update { $0.append((id, draft)) }
        try saveOutcome.get().get()
    }

    func deleteSite(id: String) async throws {
        try record(.delete(id))
    }

    func toggleSiteStatus(id: String) async throws {
        try record(.toggle(id))
    }

    func qrCode(siteID: String) async throws -> SiteQRCode {
        calls.update { $0.append(.qrCode(siteID)) }
        return try stored.get().get()
    }

    func regenerateQRCode(siteID: String) async throws -> SiteQRCode {
        calls.update { $0.append(.regenerate(siteID)) }
        return try fresh.get().get()
    }

    private func record(_ call: Call) throws {
        calls.update { $0.append(call) }
        try callOutcome.get().get()
    }
}

final class StubPlaceSearch: PlaceSearch, @unchecked Sendable {
    let answer = Locked<[PlaceSuggestion]>([SiteSample.suggestion])
    let asked = Locked<[String]>([])

    func places(matching text: String, near position: DevicePosition?) async throws -> [PlaceSuggestion] {
        asked.update { $0.append(text) }
        return answer.get()
    }
}

enum SiteSample {
    static let storedCode = SiteQRCode(key: "czE.abc", generatedAt: HomeSample.date("2026-12-01T08:00:00Z"))
    static let freshCode = SiteQRCode(key: "czE.def", generatedAt: HomeSample.date("2026-12-07T09:30:00Z"))

    static let suggestion = PlaceSuggestion(
        id: "p-1",
        title: "Marina Mall",
        subtitle: "Salmiya, Kuwait",
        latitude: 29.34,
        longitude: 48.09
    )

    static func site(
        _ id: String = "s-1",
        name: String? = "Tower A",
        isActive: Int = 1,
        location: GeoPoint? = GeoPoint(longitude: 47.9776, latitude: 29.3763)
    ) -> Site {
        Site(
            id: id,
            name: name,
            email: "a@site.com",
            mobile: "+965 55512345",
            isActive: isActive,
            address: Address(
                fullAddress: "Block 4, Street 2",
                displayAddress: "Gate 2, Salmiya",
                country: "Kuwait",
                state: "Hawalli",
                city: "Salmiya"
            ),
            location: location,
            allowedRadius: 0.5,
            createdAt: HomeSample.date("2023-11-14T21:00:00Z"),
            updatedAt: HomeSample.date("2023-11-20T21:00:00Z")
        )
    }
}

/// A signed-in session with the site models and what they talk to.
@MainActor
struct SiteHarness {
    let menu: MenuHarness
    let sites = StubSiteRepository()
    let employees = StubEmployeeRepository()
    let profiles = StubProfileRepository()
    let files = StubExportFileStore()
    let location = FakeLocation()
    let addresses = FakeAddresses()
    let search = StubPlaceSearch()
    let changes = EmployeeChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
        profiles.countries.set([
            NationalityOption(id: "c-kw", name: "Kuwait", nationality: "Kuwaiti"),
            NationalityOption(id: "c-in", name: "India", nationality: "Indian"),
        ])
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list() -> SiteListModel {
        SiteListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            sites: sites,
            users: menu.users,
            changes: changes,
            timekeeper: time.running
        )
    }

    func form(_ arguments: SiteFormArguments = .add) -> SiteFormModel {
        SiteFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            sites: sites,
            places: employees,
            profiles: profiles,
            changes: changes
        )
    }

    func details(_ site: Site = SiteSample.site()) -> SiteDetailsModel {
        SiteDetailsModel(
            site: site,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            sites: sites,
            files: files,
            timekeeper: time.running
        )
    }

    func picker(_ initial: SiteLocationChoice? = nil) -> SiteLocationPickerModel {
        SiteLocationPickerModel(
            initial: initial,
            location: location,
            addresses: addresses,
            search: search,
            sleep: time.running.sleep
        )
    }
}
