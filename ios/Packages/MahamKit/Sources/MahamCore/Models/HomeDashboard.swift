import Foundation

/// The counts on the Home dashboard of a company, its staff and a site supervisor
/// (`GET /dashboard/get-dashboard`).
///
/// The server sends more than the app shows (site supervisors, active employees, visitors);
/// only what the dashboard cards draw is read. A site supervisor's answer has no `sites`.
public struct HomeDashboard: Sendable, Equatable, Decodable {
    public var totalSites: Int
    /// Sites created today.
    public var todaySites: Int
    public var totalEmployees: Int
    /// Employees created today.
    public var todayEmployees: Int
    /// False when the company has given nobody the CEO role yet. Nil when the server does
    /// not say, which the dashboard treats as "nothing to warn about".
    public var isCEOAssigned: Bool?

    public init(
        totalSites: Int = 0,
        todaySites: Int = 0,
        totalEmployees: Int = 0,
        todayEmployees: Int = 0,
        isCEOAssigned: Bool? = nil
    ) {
        self.totalSites = totalSites
        self.todaySites = todaySites
        self.totalEmployees = totalEmployees
        self.todayEmployees = todayEmployees
        self.isCEOAssigned = isCEOAssigned
    }

    private enum CodingKeys: String, CodingKey {
        case sites, `guard`, isCeoAssigned
    }

    private struct Sites: Decodable {
        let total: Int?
        let today: Int?

        private enum CodingKeys: String, CodingKey {
            case totalSites, todaySites
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            total = container.lenientInt(.totalSites)
            today = container.lenientInt(.todaySites)
        }
    }

    private struct Employees: Decodable {
        let total: Int?
        let today: Int?

        private enum CodingKeys: String, CodingKey {
            case totalGuards, todayGuards
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            total = container.lenientInt(.totalGuards)
            today = container.lenientInt(.todayGuards)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let sites = container.lenient(Sites.self, .sites)
        let employees = container.lenient(Employees.self, .guard)
        totalSites = sites?.total ?? 0
        todaySites = sites?.today ?? 0
        totalEmployees = employees?.total ?? 0
        todayEmployees = employees?.today ?? 0
        isCEOAssigned = container.lenientBool(.isCeoAssigned)
    }
}
