import Foundation

/// The numbers behind the dashboard cards and the menu badges.
public protocol DashboardRepository: Sendable {
    /// `GET /dashboard/today-attendance-summary`. Guards may not call it (HTTP 406).
    func summary() async throws -> DashboardSummary

    /// `GET /dashboard/get-dashboard`: the site and employee counts of the Home dashboard.
    func dashboard() async throws -> HomeDashboard
}

public struct LiveDashboardRepository: DashboardRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func summary() async throws -> DashboardSummary {
        try await client.send(.get("/dashboard/today-attendance-summary"), as: DashboardSummary.self).data
    }

    public func dashboard() async throws -> HomeDashboard {
        try await client.send(.get("/dashboard/get-dashboard"), as: HomeDashboard.self).data
    }
}
