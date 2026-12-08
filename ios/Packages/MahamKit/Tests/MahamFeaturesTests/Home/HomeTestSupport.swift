import Foundation
import MahamCore
@testable import MahamFeatures

/// Plays the socket: records what the app does with it and lets a test deliver events.
@MainActor
final class FakeSocket: RealtimeSocket {
    var isConnected = false
    var onConnect: (@MainActor () -> Void)?
    private(set) var authorizations: [String] = []
    private(set) var disconnects = 0
    private(set) var emitted: [String] = []
    private var handlers: [String: @MainActor (JSONValue) -> Void] = [:]

    func connect(authorization: String) {
        authorizations.append(authorization)
    }

    /// The server accepted the connection.
    func establish() {
        isConnected = true
        onConnect?()
    }

    func disconnect() {
        disconnects += 1
        isConnected = false
    }

    func on(_ event: String, handler: @escaping @MainActor (JSONValue) -> Void) {
        handlers[event] = handler
    }

    func off(_ event: String) {
        handlers[event] = nil
    }

    func emit(_ event: String) {
        emitted.append(event)
    }

    /// Every event sent with a payload, in order.
    private(set) var emittedPayloads: [(event: String, payload: JSONValue)] = []

    func emit(_ event: String, payload: JSONValue) {
        emitted.append(event)
        emittedPayloads.append((event: event, payload: payload))
    }

    /// The payloads sent under one event name, in order.
    func payloads(of event: String) -> [JSONValue] {
        emittedPayloads.filter { $0.event == event }.map(\.payload)
    }

    func deliver(_ event: String, _ payload: JSONValue = .null) {
        handlers[event]?(payload)
    }

    var handledEvents: Set<String> { Set(handlers.keys) }
}

final class StubAttendanceRepository: AttendanceRepository, @unchecked Sendable {
    struct Request: Sendable, Equatable {
        let from: String
        let to: String
    }

    let requests = Locked<[Request]>([])
    let outcome = Locked<Result<[DailyAttendance], APIError>>(.success([]))
    let punches = Locked<[AttendancePunch]>([])
    let punchOutcome = Locked<Result<PunchReceipt, APIError>>(.success(PunchReceipt(attendanceID: "visit-new")))
    /// Holds the answer to a punch.
    let punchGate = Locked<Gate?>(nil)

    func dailyAttendance(from fromDate: String, to toDate: String) async throws -> [DailyAttendance] {
        requests.update { $0.append(Request(from: fromDate, to: toDate)) }
        return try outcome.get().get()
    }

    func submit(_ punch: AttendancePunch) async throws -> PunchReceipt {
        punches.update { $0.append(punch) }
        await punchGate.get()?.pass()
        return try punchOutcome.get().get()
    }

    // A selfie sent for a visit or in answer to a reminder.

    let selfieRequests = Locked<[SelfieVerificationRequest]>([])
    let selfieOutcome = Locked<Result<Void, APIError>>(.success(()))
    /// Holds the answer to a selfie.
    let selfieGate = Locked<Gate?>(nil)

    func verifySelfie(_ request: SelfieVerificationRequest) async throws {
        selfieRequests.update { $0.append(request) }
        await selfieGate.get()?.pass()
        try selfieOutcome.get().get()
    }

    // The employee list, one day in full, deleting a visit and the export.

    struct ListRequest: Sendable, Equatable {
        let query: AttendanceListQuery
        let page: Int
        let limit: Int
    }

    struct ExportRequest: Sendable, Equatable {
        let query: AttendanceListQuery
        let format: AttendanceExportFormat
    }

    let listRequests = Locked<[ListRequest]>([])
    /// Answers by page number; a page without an answer is empty.
    let listPages = Locked<[Int: Result<AttendancePage, APIError>]>([:])
    let dayRequests = Locked<[String]>([])
    /// Used in order; the last one repeats.
    let dayOutcomes = Locked<[Result<DailyAttendance, APIError>]>([])
    let deletedVisits = Locked<[String]>([])
    let deleteOutcome = Locked<Result<Void, APIError>>(.success(()))
    let exportRequests = Locked<[ExportRequest]>([])
    let exportOutcome = Locked<Result<Data, APIError>>(.success(Data()))

    func employeeAttendance(_ query: AttendanceListQuery, page: Int, limit: Int) async throws -> AttendancePage {
        listRequests.update { $0.append(ListRequest(query: query, page: page, limit: limit)) }
        return try listPages.get()[page]?.get() ?? AttendancePage()
    }

    func attendanceDay(id: String) async throws -> DailyAttendance {
        dayRequests.update { $0.append(id) }
        var outcome: Result<DailyAttendance, APIError> = .failure(.invalidRequest("no day scripted"))
        dayOutcomes.update { outcomes in
            guard let first = outcomes.first else { return }
            outcome = first
            if outcomes.count > 1 { outcomes.removeFirst() }
        }
        return try outcome.get()
    }

    func deleteVisit(id: String) async throws {
        deletedVisits.update { $0.append(id) }
        try deleteOutcome.get().get()
    }

    func exportEmployeeAttendance(_ query: AttendanceListQuery, format: AttendanceExportFormat) async throws -> Data {
        exportRequests.update { $0.append(ExportRequest(query: query, format: format)) }
        return try exportOutcome.get().get()
    }
}

final class StubSchedulingRepository: SchedulingRepository, @unchecked Sendable {
    struct ShiftRequest: Sendable, Equatable {
        let from: String
        let to: String
        let page: Int
        let limit: Int
    }

    struct AvailabilityRequest: Sendable, Hashable {
        let daysLeft: String
        let workforce: Workforce
        let page: Int
        let limit: Int
    }

    let runningCalls = Locked(0)
    let running = Locked<Result<RunningSchedule?, APIError>>(.success(nil))
    let shiftRequests = Locked<[ShiftRequest]>([])
    let shifts = Locked<Result<[AssignedShift], APIError>>(.success([]))
    let availabilityRequests = Locked<[AvailabilityRequest]>([])
    /// Answers by the `daysLeft` asked for; anything else fails.
    let availability = Locked<[String: Result<[EmployeeAvailability], APIError>]>([:])
    /// Holds the availability answers for one workforce.
    let availabilityGates = Locked<[Workforce: Gate]>([:])

    func runningSchedule() async throws -> RunningSchedule? {
        runningCalls.update { $0 += 1 }
        return try running.get().get()
    }

    func assignedShifts(from fromDate: String, to toDate: String, page: Int, limit: Int) async throws -> [AssignedShift] {
        shiftRequests.update { $0.append(ShiftRequest(from: fromDate, to: toDate, page: page, limit: limit)) }
        return try shifts.get().get()
    }

    struct ListRequest: Sendable, Equatable {
        let query: AssignedShiftQuery
        let page: Int
        let limit: Int
    }

    let listRequests = Locked<[ListRequest]>([])
    /// Answers of the "Shift" list by page number; a page without an answer is empty.
    let listPages = Locked<[Int: Result<AssignedShiftPage, APIError>]>([:])

    func assignedShifts(_ query: AssignedShiftQuery, page: Int, limit: Int) async throws -> AssignedShiftPage {
        listRequests.update { $0.append(ListRequest(query: query, page: page, limit: limit)) }
        return try listPages.get()[page]?.get() ?? AssignedShiftPage()
    }

    func employeeAvailability(
        daysLeft: String,
        workforce: Workforce,
        page: Int,
        limit: Int
    ) async throws -> [EmployeeAvailability] {
        availabilityRequests.update {
            $0.append(AvailabilityRequest(daysLeft: daysLeft, workforce: workforce, page: page, limit: limit))
        }
        let answer = availability.get()[daysLeft] ?? .failure(.noConnection)
        await availabilityGates.get()[workforce]?.pass()
        return try answer.get()
    }
}

final class StubNotificationRepository: NotificationRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case list(page: Int, limit: Int)
        case markRead(String)
        case markAllRead
        case delete(String)
        case deleteAll
        case registerPushToken(String, deviceID: String)
    }

    let calls = Locked<[Call]>([])
    /// One answer per page number; a page without one is empty.
    let pages = Locked<[Int: Result<NotificationPage, APIError>]>([:])
    let failure = Locked<APIError?>(nil)
    let gate = Locked<Gate?>(nil)

    func notifications(page: Int, limit: Int) async throws -> NotificationPage {
        calls.update { $0.append(.list(page: page, limit: limit)) }
        return try (pages.get()[page] ?? .success(NotificationPage(notifications: [], total: 0))).get()
    }

    func markRead(id: String) async throws { try await act(.markRead(id)) }
    func markAllRead() async throws { try await act(.markAllRead) }
    func delete(id: String) async throws { try await act(.delete(id)) }
    func deleteAll() async throws { try await act(.deleteAll) }
    func registerPushToken(_ pushToken: String, deviceID: String) async throws {
        try await act(.registerPushToken(pushToken, deviceID: deviceID))
    }

    private func act(_ call: Call) async throws {
        calls.update { $0.append(call) }
        let failure = failure.get()
        await gate.get()?.pass()
        if let failure { throw failure }
    }

    var actions: [Call] {
        calls.get().filter { call in
            if case .list = call { return false }
            return true
        }
    }
}

enum HomeSample {
    /// 14 November 2023, 22:13:20 UTC, which is already the 15th in Kuwait.
    static let now = Date(timeIntervalSince1970: 1_700_000_000)

    static func user(_ accountType: AccountType, timeZone: String? = "Asia/Kuwait", image: String? = nil) -> User {
        var user = Sample.user(accountType, name: "sara ahmed")
        user.attendanceTimezone = timeZone
        user.profileImage = image
        return user
    }

    static func date(_ text: String) -> Date {
        let formatter = ISO8601DateFormatter()
        return formatter.date(from: text) ?? Date(timeIntervalSince1970: 0)
    }

    static func shift(
        _ id: String?,
        site: String? = "site-1",
        siteName: String = "Tower A",
        name: String? = "Morning",
        start: String? = "08:00",
        end: String? = "16:30",
        from: Date? = nil,
        to: Date? = nil
    ) -> AssignedShift {
        AssignedShift(
            id: id,
            siteID: site,
            fromDate: from,
            toDate: to,
            site: ScheduleSite(id: site, name: siteName, address: Address(fullAddress: "\(siteName), Kuwait City")),
            shift: name == nil && start == nil ? nil : ShiftTiming(id: "shift", name: name, startTime: start, endTime: end)
        )
    }

    static func running(_ id: String? = "sched-1", site: String? = "site-1", from: Date? = nil, to: Date? = nil) -> RunningSchedule {
        RunningSchedule(
            id: id,
            site: ScheduleSite(id: site, name: "Running Site", address: Address(fullAddress: "Running Road")),
            fromDate: from,
            toDate: to
        )
    }

    static func alert(_ id: String, minutesAgo: Double?, sender: AccountType? = .guard) -> JSONValue {
        var object: [String: JSONValue] = ["_id": .string(id), "message": "Help"]
        if let minutesAgo {
            object["createdAt"] = .string(ISO8601DateFormatter().string(from: now.addingTimeInterval(-minutesAgo * 60)))
        }
        if let sender, let value = sender.serverValue {
            object["sender"] = ["name": "Guard One", "userType": .int(value)]
        }
        return .object(object)
    }
}

/// A signed-in session with Home and everything Home talks to.
@MainActor
struct HomeHarness {
    let menu: MenuHarness
    let socket = FakeSocket()
    let unread = UnreadNotifications()
    let realtime: RealtimeSession
    let attendance = StubAttendanceRepository()
    let scheduling = StubSchedulingRepository()
    let notifications = StubNotificationRepository()
    let location = FakeLocation()
    let addresses = FakeAddresses()
    let time = TestTime()
    let home: HomeModel

    init(user: User, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
        realtime = RealtimeSession(
            socket: socket,
            session: menu.session,
            tokenStore: menu.base.tokenStore,
            unread: unread,
            counts: menu.counts
        )
        home = HomeModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            unread: unread,
            realtime: realtime,
            dashboards: menu.dashboard,
            attendances: attendance,
            scheduling: scheduling,
            notifications: notifications,
            preferences: menu.base.preferences,
            counts: menu.counts,
            location: location,
            addresses: addresses,
            timekeeper: time.frozen
        )
    }

    static func signedIn(as accountType: AccountType, permissions: [PermissionKey] = [], image: String? = nil) async -> HomeHarness {
        await HomeHarness(user: HomeSample.user(accountType, image: image), permissions: permissions)
    }

    var session: SessionStore { menu.session }
    var pushed: [Route] { menu.pushed }

    func notificationsModel() -> NotificationsModel {
        NotificationsModel(
            repository: notifications,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            timekeeper: time.frozen
        )
    }
}
