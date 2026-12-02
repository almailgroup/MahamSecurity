import Foundation
import MahamCore
@testable import MahamFeatures

final class StubDeliveryRepository: DeliveryRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case create(type: String, comment: String, documents: [DeliveryDocument])
        case accept(id: String, comment: String)
        case receive(id: String, comment: String, documents: [DeliveryDocument])
        case assign(id: String, guardID: String, comment: String)
        case createType([String: String])
        case updateType(id: String, titles: [String: String])
        case toggleType(id: String)
    }

    let queries = Locked<[DeliveryQuery]>([])
    let pages = Locked<[Int: Result<DeliveryPage, APIError>]>([:])
    let detailRequests = Locked<[String]>([])
    let detailOutcome = Locked<Result<Delivery, APIError>>(.success(DeliverySample.delivery()))
    let calls = Locked<[Call]>([])
    /// What an action answers.
    let actionOutcome = Locked<Result<Delivery, APIError>>(.success(DeliverySample.delivery(status: .received)))
    let changeOutcome = Locked<Result<Void, APIError>>(.success(()))
    let guardsOutcome = Locked<Result<[DeliveryPerson], APIError>>(.success([DeliveryPerson(id: "g-2", name: "Bilal")]))
    let typeQueries = Locked<[DeliveryTypeQuery]>([])
    let typePages = Locked<[Int: Result<DeliveryTypePage, APIError>]>([:])
    let activeTypes = Locked<Result<[DeliveryType], APIError>>(.success(DeliverySample.types))
    let sitesOutcome = Locked<Result<[SiteOption], APIError>>(.success(RecordSample.sites))
    let siteCalls = Locked(0)

    func deliveries(_ query: DeliveryQuery, page: Int, limit: Int) async throws -> DeliveryPage {
        queries.update { $0.append(query) }
        return try pages.get()[page]?.get() ?? DeliveryPage()
    }

    func delivery(id: String) async throws -> Delivery {
        detailRequests.update { $0.append(id) }
        return try detailOutcome.get().get()
    }

    func createDelivery(typeID: String, comment: String, documents: [DeliveryDocument]) async throws -> Delivery {
        calls.update { $0.append(.create(type: typeID, comment: comment, documents: documents)) }
        return try actionOutcome.get().get()
    }

    func acceptDelivery(id: String, comment: String) async throws -> Delivery {
        calls.update { $0.append(.accept(id: id, comment: comment)) }
        return try actionOutcome.get().get()
    }

    func markReceived(id: String, comment: String, documents: [DeliveryDocument]) async throws -> Delivery {
        calls.update { $0.append(.receive(id: id, comment: comment, documents: documents)) }
        return try actionOutcome.get().get()
    }

    func assignableGuards(deliveryID: String) async throws -> [DeliveryPerson] {
        try guardsOutcome.get().get()
    }

    func assignDelivery(id: String, toGuardID: String, comment: String) async throws -> Delivery {
        calls.update { $0.append(.assign(id: id, guardID: toGuardID, comment: comment)) }
        return try actionOutcome.get().get()
    }

    func deliveryTypes(_ query: DeliveryTypeQuery, page: Int, limit: Int) async throws -> DeliveryTypePage {
        typeQueries.update { $0.append(query) }
        return try typePages.get()[page]?.get() ?? DeliveryTypePage()
    }

    func activeDeliveryTypes() async throws -> [DeliveryType] {
        try activeTypes.get().get()
    }

    func createDeliveryType(titles: [String: String]) async throws {
        calls.update { $0.append(.createType(titles)) }
        try changeOutcome.get().get()
    }

    func updateDeliveryType(id: String, titles: [String: String]) async throws {
        calls.update { $0.append(.updateType(id: id, titles: titles)) }
        try changeOutcome.get().get()
    }

    func toggleDeliveryTypeStatus(id: String) async throws {
        calls.update { $0.append(.toggleType(id: id)) }
        try changeOutcome.get().get()
    }

    func filterSites() async throws -> [SiteOption] {
        siteCalls.update { $0 += 1 }
        return try sitesOutcome.get().get()
    }
}

enum DeliverySample {
    static let types = [
        DeliveryType(id: "t-1", titles: ["en": "Parcel", "ar": "طرد"]),
        DeliveryType(id: "t-2", titles: ["en": "Food"]),
    ]

    static func delivery(
        _ id: String = "d-1",
        origin: DeliveryOrigin = .expected,
        status: DeliveryStatus = .expected,
        guardID: String? = "user-guard",
        comment: String = "Laptop box",
        expectedAt: String? = "2023-11-14T10:00:00Z",
        createdAt: String? = "2023-11-14T08:00:00Z",
        activities: [DeliveryActivity] = []
    ) -> Delivery {
        Delivery(
            id: id,
            origin: origin.rawValue,
            status: status.rawValue,
            type: types[0],
            comment: comment,
            expectedAt: expectedAt.map(HomeSample.date),
            createdAt: createdAt.map(HomeSample.date),
            activities: activities,
            assignedGuard: guardID.map { DeliveryPerson(id: $0, name: "Ali") },
            site: DeliveryPerson(id: "s-1", name: "Tower A")
        )
    }

    static func file(_ name: String) -> PickedFile {
        PickedFile(fileName: name, contentType: "image/jpeg", data: Data([1, 2, 3]))
    }
}

/// A signed-in session with the delivery models and what they talk to.
@MainActor
struct DeliveryHarness {
    let menu: MenuHarness
    let deliveries = StubDeliveryRepository()
    let uploads = StubUploadRepository()
    let changes = DeliveryChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list() -> DeliveryListModel {
        DeliveryListModel(
            session: session,
            navigation: navigation,
            deliveries: deliveries,
            changes: changes,
            timekeeper: time.running
        )
    }

    func details(_ id: String = "d-1", initial: Delivery? = nil, configuration: AppConfiguration? = nil) -> DeliveryDetailsModel {
        DeliveryDetailsModel(
            deliveryID: id,
            initial: initial,
            session: session,
            messages: menu.messages,
            deliveries: deliveries,
            changes: changes,
            configuration: configuration,
            timekeeper: time.running
        )
    }

    func proof(_ purpose: DeliveryProofModel.Purpose) -> DeliveryProofModel {
        DeliveryProofModel(purpose: purpose, messages: menu.messages, deliveries: deliveries, uploads: uploads)
    }

    func transfer() -> DeliveryTransferModel {
        DeliveryTransferModel(deliveryID: "d-1", messages: menu.messages, deliveries: deliveries)
    }

    func types() -> DeliveryTypeListModel {
        DeliveryTypeListModel(session: session, messages: menu.messages, deliveries: deliveries, timekeeper: time.running)
    }

    func typeForm(_ type: DeliveryType? = nil) -> DeliveryTypeFormModel {
        DeliveryTypeFormModel(type: type, session: session, messages: menu.messages, deliveries: deliveries)
    }
}
