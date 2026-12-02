import Foundation

/// Deliveries and their types: the lists, a guard's steps (report, accept, receive, pass
/// on), and the company's types in four languages.
public protocol DeliveryRepository: Sendable {
    /// `GET /delivery/list`. The server keeps each user to the sites they may see.
    func deliveries(_ query: DeliveryQuery, page: Int, limit: Int) async throws -> DeliveryPage

    /// `GET /delivery/details`.
    func delivery(id: String) async throws -> Delivery

    /// `POST /delivery/create`: a guard reports a parcel that has arrived, with proof.
    func createDelivery(typeID: String, comment: String, documents: [DeliveryDocument]) async throws -> Delivery

    /// `POST /delivery/accept`: a guard takes an expected delivery.
    func acceptDelivery(id: String, comment: String) async throws -> Delivery

    /// `POST /delivery/received`: the assigned guard records that the parcel arrived.
    func markReceived(id: String, comment: String, documents: [DeliveryDocument]) async throws -> Delivery

    /// `GET /delivery/assignable-guards`: who an expected delivery can be passed on to.
    func assignableGuards(deliveryID: String) async throws -> [DeliveryPerson]

    /// `POST /delivery/assign`: passes an expected delivery to another guard of the site.
    /// An empty comment is not sent.
    func assignDelivery(id: String, toGuardID: String, comment: String) async throws -> Delivery

    /// `GET /delivery/types`.
    func deliveryTypes(_ query: DeliveryTypeQuery, page: Int, limit: Int) async throws -> DeliveryTypePage

    /// Every active type, read in pages of 200 as the Flutter repository does.
    func activeDeliveryTypes() async throws -> [DeliveryType]

    /// `POST /delivery/types`. The name in every language.
    func createDeliveryType(titles: [String: String]) async throws

    /// `PUT /delivery/types`.
    func updateDeliveryType(id: String, titles: [String: String]) async throws

    /// `PATCH /delivery/types/status`: switches a type between active and inactive.
    func toggleDeliveryTypeStatus(id: String) async throws

    /// `GET /site/site-list`: the active sites of the list's filter, at most 500.
    func filterSites() async throws -> [SiteOption]
}

public struct LiveDeliveryRepository: DeliveryRepository {
    private let client: APIClient

    /// The Flutter repository's page size and page limit when it reads every active type.
    static let typePageSize = 200
    static let typePageLimit = 20

    public init(client: APIClient) {
        self.client = client
    }

    public func deliveries(_ query: DeliveryQuery, page: Int, limit: Int) async throws -> DeliveryPage {
        let request = APIRequest.get("/delivery/list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Delivery>.self)
        return DeliveryPage(deliveries: response.data.elements, total: response.total)
    }

    public func delivery(id: String) async throws -> Delivery {
        try await record(APIRequest.get("/delivery/details", query: ["deliveryId": id]))
    }

    public func createDelivery(typeID: String, comment: String, documents: [DeliveryDocument]) async throws -> Delivery {
        let body: JSONValue = [
            "deliveryType": .string(typeID),
            "comment": .string(comment),
            "documents": .array(documents.map(\.jsonValue)),
        ]
        return try await record(APIRequest(.post, "/delivery/create", body: .json(body)))
    }

    public func acceptDelivery(id: String, comment: String) async throws -> Delivery {
        let body: JSONValue = ["deliveryId": .string(id), "comment": .string(comment)]
        return try await record(APIRequest(.post, "/delivery/accept", body: .json(body)))
    }

    public func markReceived(id: String, comment: String, documents: [DeliveryDocument]) async throws -> Delivery {
        let body: JSONValue = [
            "deliveryId": .string(id),
            "comment": .string(comment),
            "documents": .array(documents.map(\.jsonValue)),
        ]
        return try await record(APIRequest(.post, "/delivery/received", body: .json(body)))
    }

    public func assignableGuards(deliveryID: String) async throws -> [DeliveryPerson] {
        let request = APIRequest.get("/delivery/assignable-guards", query: ["deliveryId": deliveryID])
        return try await client.send(request, as: LossyList<DeliveryPerson>.self).data.elements.filter { !$0.id.isEmpty }
    }

    public func assignDelivery(id: String, toGuardID: String, comment: String) async throws -> Delivery {
        var body: [String: JSONValue] = ["deliveryId": .string(id), "toGuardId": .string(toGuardID)]
        let trimmed = comment.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            body["comment"] = .string(trimmed)
        }
        return try await record(APIRequest(.post, "/delivery/assign", body: .json(.object(body))))
    }

    public func deliveryTypes(_ query: DeliveryTypeQuery, page: Int, limit: Int) async throws -> DeliveryTypePage {
        let request = APIRequest.get("/delivery/types", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<DeliveryType>.self)
        return DeliveryTypePage(types: response.data.elements, total: response.total)
    }

    public func activeDeliveryTypes() async throws -> [DeliveryType] {
        var types: [DeliveryType] = []
        var seen: Set<String> = []
        for page in 1...Self.typePageLimit {
            let batch = try await deliveryTypes(DeliveryTypeQuery(activeStatus: 1), page: page, limit: Self.typePageSize).types
            for type in batch where seen.insert(type.id).inserted {
                types.append(type)
            }
            if batch.count < Self.typePageSize { break }
        }
        return types
    }

    public func createDeliveryType(titles: [String: String]) async throws {
        let body: JSONValue = ["title": Self.titles(titles)]
        try await client.perform(APIRequest(.post, "/delivery/types", body: .json(body)))
    }

    public func updateDeliveryType(id: String, titles: [String: String]) async throws {
        let body: JSONValue = ["_id": .string(id), "title": Self.titles(titles)]
        try await client.perform(APIRequest(.put, "/delivery/types", body: .json(body)))
    }

    public func toggleDeliveryTypeStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/delivery/types/status", query: ["typeId": id]))
    }

    public func filterSites() async throws -> [SiteOption] {
        let request = APIRequest.get(
            "/site/site-list",
            query: ["isPermission": true, "page": 1, "limit": 500, "isActive": 1]
        )
        return try await client.send(request, as: LossyList<SiteOption>.self).data.elements
    }

    private func record(_ request: APIRequest) async throws -> Delivery {
        let response = try await client.send(request, as: DeliveryAnswer.self)
        guard let delivery = response.data.delivery else {
            throw APIError.invalidResponse(.undecodable("delivery"))
        }
        return delivery
    }

    private static func titles(_ titles: [String: String]) -> JSONValue {
        .object(titles.mapValues { JSONValue.string($0.trimmingCharacters(in: .whitespacesAndNewlines)) })
    }
}

/// A delivery as an action answers it; nothing readable when the server sent none.
private struct DeliveryAnswer: Decodable, Sendable {
    let delivery: Delivery?

    init(from decoder: any Decoder) throws {
        delivery = try? Delivery(from: decoder)
    }
}
