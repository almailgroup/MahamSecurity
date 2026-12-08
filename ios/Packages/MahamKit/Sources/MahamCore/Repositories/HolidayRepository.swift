import Foundation

/// One page of the company's holidays, latest day first.
public struct HolidayPage: Sendable, Hashable {
    public var holidays: [Holiday]
    public var total: Int?

    public init(holidays: [Holiday] = [], total: Int? = nil) {
        self.holidays = holidays
        self.total = total
    }
}

extension Holiday: Identifiable {}

/// The company's holidays under Settings. A Company role needs `holiday_setting_view` to
/// read them and `holiday_setting_update` on top to add or remove one.
public protocol HolidayRepository: Sendable {
    /// `GET /holiday-setting/get-holiday-setting`.
    func holidays(page: Int, limit: Int) async throws -> HolidayPage

    /// `POST /holiday-setting/add-holiday-setting` with one holiday. The server stores the
    /// day at midnight in the company's attendance zone, and silently leaves out a day in
    /// the past or a day that already is a holiday.
    ///
    /// - Parameter day: `yyyy-MM-dd`.
    func addHoliday(title: String, day: String) async throws

    /// The same call with the holiday's id under `removeHolidays`.
    func deleteHoliday(id: String) async throws
}

public struct LiveHolidayRepository: HolidayRepository {
    private static let path = "/holiday-setting/add-holiday-setting"

    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func holidays(page: Int, limit: Int) async throws -> HolidayPage {
        let request = APIRequest.get("/holiday-setting/get-holiday-setting", query: ["page": page, "limit": limit])
        let response = try await client.send(request, as: LossyList<Holiday>.self)
        return HolidayPage(holidays: response.data.elements, total: response.total)
    }

    public func addHoliday(title: String, day: String) async throws {
        // The Flutter request leaves `removeHolidays` out when it is empty.
        let body: JSONValue = .object([
            "holidays": .array([.object(["title": .string(title), "date": .string(day)])]),
        ])
        try await client.perform(APIRequest(.post, Self.path, body: .json(body)))
    }

    public func deleteHoliday(id: String) async throws {
        let body: JSONValue = .object([
            "removeHolidays": .array([.string(id)]),
            "holidays": .array([]),
        ])
        try await client.perform(APIRequest(.post, Self.path, body: .json(body)))
    }
}
