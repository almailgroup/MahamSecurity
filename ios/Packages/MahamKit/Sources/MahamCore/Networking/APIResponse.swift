import Foundation

/// The paging counters of a list response. Each controller builds its own, so every member
/// is optional; `total` is the only one the app relies on.
public struct PaginationMeta: Sendable, Equatable, Decodable {
    public let total: Int?
    public let page: Int?
    /// `limit`, or `perPage` on the endpoints that use that name.
    public let limit: Int?
    public let totalPages: Int?

    public init(total: Int? = nil, page: Int? = nil, limit: Int? = nil, totalPages: Int? = nil) {
        self.total = total
        self.page = page
        self.limit = limit
        self.totalPages = totalPages
    }

    private enum CodingKeys: String, CodingKey {
        case total, page, limit, perPage, totalPages
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        total = Self.integer(in: container, .total)
        page = Self.integer(in: container, .page)
        limit = Self.integer(in: container, .limit) ?? Self.integer(in: container, .perPage)
        totalPages = Self.integer(in: container, .totalPages)
    }

    // The server is not strict about number types, so a count sent as `37`, `37.0` or `"37"`
    // is read the same way.
    private static func integer(in container: KeyedDecodingContainer<CodingKeys>, _ key: CodingKeys) -> Int? {
        if let value = try? container.decode(Int.self, forKey: key) { return value }
        if let value = try? container.decode(Double.self, forKey: key) { return Int(exactly: value) }
        if let value = try? container.decode(String.self, forKey: key) {
            return Int(value.trimmingCharacters(in: .whitespaces))
        }
        return nil
    }
}

/// A successful response after decryption, with the envelope taken apart.
public struct APIResponse<Value: Sendable>: Sendable {
    public let statusCode: Int
    /// Decoded from `data` when the body has a non-null `data` member, otherwise from the
    /// whole body.
    public let data: Value
    /// Whether the body had a non-null `data` member. Use this, never a translated message,
    /// to tell "nothing there yet" from a real payload.
    public let hasData: Bool
    /// The server's translated text for display. Only `2fa_enable` may be compared.
    public let message: String?
    public let meta: PaginationMeta?

    public init(statusCode: Int, data: Value, hasData: Bool, message: String?, meta: PaginationMeta?) {
        self.statusCode = statusCode
        self.data = data
        self.hasData = hasData
        self.message = message
        self.meta = meta
    }

    /// The number of records on the server across all pages.
    public var total: Int? { meta?.total }

    public func map<Other: Sendable>(_ transform: (Value) throws -> Other) rethrows -> APIResponse<Other> {
        APIResponse<Other>(
            statusCode: statusCode,
            data: try transform(data),
            hasData: hasData,
            message: message,
            meta: meta
        )
    }
}

extension APIResponse: Equatable where Value: Equatable {}

/// For calls whose response carries nothing the caller needs. Decodes from any JSON.
public struct EmptyPayload: Decodable, Sendable, Equatable {
    public init() {}
    public init(from decoder: any Decoder) throws {}
}

struct Envelope<Value: Decodable>: Decodable {
    let data: Value
    let hasData: Bool
    let message: String?
    let meta: PaginationMeta?

    private enum CodingKeys: String, CodingKey {
        case data, message, meta
    }

    init(from decoder: any Decoder) throws {
        // Two endpoints answer with a bare document or array instead of an envelope.
        guard let container = try? decoder.container(keyedBy: CodingKeys.self) else {
            data = try Value(from: decoder)
            hasData = false
            message = nil
            meta = nil
            return
        }
        message = try? container.decodeIfPresent(String.self, forKey: .message)
        meta = try? container.decodeIfPresent(PaginationMeta.self, forKey: .meta)
        if container.contains(.data), (try? container.decodeNil(forKey: .data)) == false {
            data = try container.decode(Value.self, forKey: .data)
            hasData = true
        } else {
            data = try Value(from: decoder)
            hasData = false
        }
    }
}
