#if DEBUG
import Foundation
import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Answers every request of the app from the sample data, in the process, without a
/// network. It takes the place of `URLSessionTransport` under the real `APIClient`, so the
/// requests are built, and the answers read, by the same code as with the server.
///
/// The answers are plain JSON envelopes (`message`, `data`, `meta`); the client reads a
/// body without the `mac`/`value` wrapper as it is. Request bodies are encrypted by the
/// client as usual and never read: the demo answers by method, path and query.
public struct DemoTransport: HTTPTransport {
    public let scenario: DemoScenario
    private let now: @Sendable () -> Date

    /// - Parameter now: The moment the sample data is placed around; the device's clock.
    public init(scenario: DemoScenario, now: @escaping @Sendable () -> Date = { Date() }) {
        self.scenario = scenario
        self.now = now
    }

    public func perform(_ request: URLRequest) async throws -> HTTPResponse {
        guard let url = request.url else { throw URLError(.badURL) }
        let call = DemoCall(
            method: request.httpMethod ?? "GET",
            host: url.host ?? "",
            path: DemoEnvironment.endpointPath(of: url),
            query: Self.query(of: url),
            languageCode: request.value(forHTTPHeaderField: "lang") ?? scenario.language.code
        )
        let answer = DemoServer(scenario: scenario, calendar: DemoCalendar(now: now())).answer(call)
        return HTTPResponse(
            statusCode: answer.status,
            headers: ["Content-Type": "application/json; charset=utf-8"],
            body: try answer.body.serialized()
        )
    }

    private static func query(of url: URL) -> [String: String] {
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        var query: [String: String] = [:]
        for item in items where query[item.name] == nil {
            query[item.name] = item.value ?? ""
        }
        return query
    }
}

/// One request as the demo server reads it.
struct DemoCall: Sendable, Equatable {
    let method: String
    let host: String
    /// The path after the API's base, for example `/user/get-profile`.
    let path: String
    let query: [String: String]
    let languageCode: String
}

/// What the demo server answers.
struct DemoAnswer: Sendable, Equatable {
    let status: Int
    let body: JSONValue

    static func ok(_ data: JSONValue, message: String = "Success.", meta: JSONValue? = nil) -> DemoAnswer {
        var envelope: [String: JSONValue] = ["message": .string(message), "data": data]
        if let meta { envelope["meta"] = meta }
        return DemoAnswer(status: 200, body: .object(envelope))
    }

    /// The server's error body: never encrypted, with the text in `error`.
    static func failure(_ status: Int, _ text: String) -> DemoAnswer {
        DemoAnswer(status: status, body: ["error": .string(text)])
    }
}

/// The sample server: the endpoints the screens of stage 1 call, and the employee, site
/// and site supervisor records later screens open, each answered from `DemoPayloads` for
/// the scenario's account. Writes succeed and change nothing, so every launch of a
/// scenario looks the same.
struct DemoServer: Sendable {
    let scenario: DemoScenario
    let calendar: DemoCalendar

    private var payloads: DemoPayloads { DemoPayloads(scenario: scenario, calendar: calendar) }
    private var account: DemoScenario.Account { scenario.account }
    private var signedInPerson: DemoPerson { DemoCompany.person(for: account) }

    static let notInDemo = "This part of MAHAM has no sample data in the demo."

    /// The server's answer to an account type a route does not admit.
    static let notPermitted = DemoAnswer.failure(406, "You do not have permission to access this resource.")

    /// The company and its staff: of the demo's accounts, the only ones the server lets
    /// read sites and site supervisors.
    private var isCompanySide: Bool { account == .company || account == .companyStaff }

    func answer(_ call: DemoCall) -> DemoAnswer {
        if call.host == DemoEnvironment.storageHost {
            // The upload of a file to its signed address.
            return DemoAnswer(status: 200, body: .object([:]))
        }
        switch (call.method, call.path) {
        // Session
        case ("POST", "/user/auth/login"), ("POST", "/user/auth/google2fa-login"):
            return .ok([
                "accessToken": .string(DemoEnvironment.tokens.accessToken),
                "refreshToken": .string(DemoEnvironment.tokens.refreshToken),
                "user": payloads.signInUser(for: account),
            ], message: "Login successfully.")
        case ("GET", "/user/auth/refresh-token"):
            return .ok([
                "accessToken": .string(DemoEnvironment.tokens.accessToken),
                "refreshToken": .string(DemoEnvironment.tokens.refreshToken),
            ])
        case ("POST", "/user/auth/forgot-password"):
            // Without `type` the app keeps the kind of identifier the user typed.
            return .ok(["token": "demo-otp-token", "verifyType": 1], message: "OTP sent successfully.")
        case ("POST", "/user/auth/resend-otp"):
            return .ok(["token": "demo-otp-token", "verifyType": 1], message: "OTP sent successfully.")
        case ("POST", "/user/auth/verify-otp"):
            return .ok(["token": "demo-reset-token"], message: "OTP verified successfully.")
        case ("POST", "/user/auth/reset-password"), ("POST", "/user/auth/change-password"),
             ("PATCH", "/user/auth/log-out"), ("PUT", "/user/update-personal-profile"),
             ("POST", "/user/account-delete-request"), ("POST", "/notification/push-token"),
             ("PUT", "/notification/read"), ("PUT", "/notification/read-all"),
             ("DELETE", "/notification/delete"), ("DELETE", "/notification/delete-all"),
             ("DELETE", "/attendance/delete_attendance"):
            return .ok(.null)

        // The user
        case ("GET", "/user/get-profile"):
            return .ok(payloads.profile(for: account))
        case ("GET", "/role/permission-list"):
            guard account == .companyStaff else { return Self.notPermitted }
            return .ok(payloads.staffPermissions)

        // Home
        case ("GET", "/dashboard/get-dashboard"):
            return .ok(payloads.dashboard(for: account))
        case ("GET", "/dashboard/today-attendance-summary"):
            guard account != .guard else { return Self.notPermitted }
            return .ok(payloads.todaySummary(for: account))
        case ("GET", "/scheduling/running-schedule"):
            guard account.checksIn else { return .ok(.null, message: "No running schedule found.") }
            return .ok(payloads.runningSchedule(for: signedInPerson))
        case ("GET", "/scheduling/assigned-schedules"):
            return .ok(.array(account.checksIn ? payloads.assignedShifts(for: signedInPerson) : []))
        case ("GET", "/scheduling/employee-availability"):
            let workforce = Workforce(rawValue: Int(call.query["assigneeUserType"] ?? "") ?? 0) ?? .employees
            let people = payloads.availability(daysLeft: call.query["daysLeft"] ?? "free", workforce: workforce)
            return page(people, query: call.query)

        // Attendance
        case ("GET", "/attendance/daily-attendance/user-list"):
            return .ok(.array(ownAttendance(call.query)))
        case ("GET", "/attendance/daily-attendance/list"):
            return page(employeeAttendance(call.query), query: call.query)
        case ("GET", "/attendance/daily-attendance/get-one"):
            guard let day = payloads.book.day(withID: call.query["attendanceId"] ?? "") else {
                return .failure(404, "Attendance not found.")
            }
            return .ok(payloads.dayRecord(day, includesManagerDetails: true))
        case ("POST", "/attendance/check-in"):
            return .ok(["_id": "demo-new-visit"], message: "Checked in successfully.")
        case ("POST", "/attendance/check-out"):
            return .ok(["_id": "demo-new-visit"], message: "Checked out successfully.")
        case ("POST", "/upload/get-upload-signed-url"):
            return .ok([[
                "fileKey": "attendance-selfie/demo-selfie.jpg",
                "url": .string("https://\(DemoEnvironment.storageHost)/attendance-selfie/demo-selfie.jpg"),
            ]])
        case ("POST", "/upload/generate-s3-thumbnail"):
            return .ok(["thumbnail": ["s3Key": "attendance-selfie/thumbnail/demo-selfie.jpg"]])

        // Lists for filters
        case ("GET", "/site/site-list"):
            return .ok(.array(payloads.directorySites()))
        case ("GET", "/gaurd/guard-list"):
            return .ok(.array(payloads.directoryEmployees()))

        // Employees, sites and site supervisors, refused to the account types the server
        // refuses
        case ("GET", "/gaurd/get-guard"):
            guard account != .guard else { return Self.notPermitted }
            guard let person = DemoCompany.employees.first(where: { $0.id == call.query["guardId"] }) else {
                return .failure(404, "Guard not found.")
            }
            return .ok(payloads.employeeRecord(of: person))
        case ("GET", "/site/get-site"):
            guard isCompanySide else { return Self.notPermitted }
            guard let site = DemoSite.all.first(where: { $0.id == call.query["siteId"] }) else {
                return .failure(404, "Site not found.")
            }
            // The staff member's role has no `site_qr`, so the server leaves the code out.
            return .ok(payloads.siteRecord(site, includesQRCode: account == .company))
        case ("POST", "/site/regenerate-qr"):
            guard account == .company else { return Self.notPermitted }
            return .ok(payloads.regeneratedQRCode, message: "QR code regenerated successfully.")
        case ("GET", "/site-supervisor/list"):
            guard isCompanySide else { return Self.notPermitted }
            let rows = payloads.siteSupervisorRows(
                search: call.query["search"],
                activeStatus: call.query["isActive"].flatMap { Int($0) }
            )
            return page(rows, query: call.query)
        case ("GET", "/site-supervisor/get"):
            guard isCompanySide else { return Self.notPermitted }
            guard let person = DemoCompany.siteSupervisors.first(where: { $0.id == call.query["siteSupervisorId"] }) else {
                return .failure(404, "Site supervisor not found.")
            }
            return .ok(payloads.siteSupervisorRecord(of: person))

        // Notifications
        case ("GET", "/notification/list"):
            return page(payloads.notifications(for: account), query: call.query)

        // Settings
        case ("GET", "/cms/get-cms"):
            let type = Int(call.query["type"] ?? "") ?? LegalDocumentType.privacyPolicy.rawValue
            return .ok(payloads.legalDocument(type: type, languageCode: call.query["lang"] ?? call.languageCode))

        default:
            return .failure(404, Self.notInDemo)
        }
    }

    // MARK: Attendance lists

    /// The signed-in person's days between the two dates asked for, newest first; the
    /// last thirty days without dates, as the server does.
    private func ownAttendance(_ query: [String: String]) -> [JSONValue] {
        guard account.checksIn else { return [] }
        let range = dayRange(query)
        return payloads.book.days(of: signedInPerson, from: range.lowerBound, to: range.upperBound)
            .map { payloads.dayRecord($0, includesManagerDetails: false) }
    }

    /// The days of the people the manager looks after, newest first, narrowed by the
    /// filters the list sends.
    private func employeeAttendance(_ query: [String: String]) -> [JSONValue] {
        let workforce = Int(query["assigneeUserType"] ?? "").flatMap(Workforce.init(rawValue:))
        var people = payloads.supervisedPeople(workforce: workforce)
        if let siteID = query["siteId"] {
            people = people.filter { $0.site?.id == siteID }
        }
        if let personID = query["guardId"] {
            people = people.filter { $0.id == personID }
        }
        let range = dayRange(query)
        let book = payloads.book
        var days: [DemoDay] = []
        for offset in range.reversed() {
            days += people.compactMap { book.day(of: $0, offset: offset) }
        }
        if let status = query["status"].flatMap({ Int($0) }) {
            days = days.filter { $0.kind.statusCode == status }
        }
        switch query["checkInTiming"] {
        case "late": days = days.filter { $0.lateArrival != nil }
        case "onTime": days = days.filter { $0.kind == .present && $0.lateArrival == nil }
        default: break
        }
        return days.map { payloads.dayRecord($0, includesManagerDetails: true) }
    }

    /// The days of a `fromDate`/`toDate` filter as offsets from today. Without one, the
    /// thirty days up to today; never more than the history the demo has.
    private func dayRange(_ query: [String: String]) -> ClosedRange<Int> {
        let to = query["toDate"].flatMap(calendar.offset(ofDay:)) ?? 0
        let from = query["fromDate"].flatMap(calendar.offset(ofDay:)) ?? to - 30
        let lower = max(from, -DemoAttendanceBook.historyDays)
        let upper = min(to, 1)
        return lower <= upper ? lower...upper : upper...upper
    }

    /// One page of a list with the paging counters the server adds.
    private func page(_ items: [JSONValue], query: [String: String]) -> DemoAnswer {
        let limit = max(1, Int(query["limit"] ?? "") ?? 10)
        let pageNumber = max(1, Int(query["page"] ?? "") ?? 1)
        let start = min(items.count, (pageNumber - 1) * limit)
        let end = min(items.count, start + limit)
        let totalPages = (items.count + limit - 1) / limit
        return .ok(.array(Array(items[start..<end])), meta: [
            "total": .int(items.count),
            "page": .int(pageNumber),
            "limit": .int(limit),
            "totalPages": .int(totalPages),
        ])
    }
}
#endif
