import Foundation
import MahamCore
@testable import MahamFeatures

final class StubSOSRepository: SOSRepository, @unchecked Sendable {
    let sent = Locked<[SOSAlertDraft]>([])
    let sendOutcome = Locked<Result<Void, APIError>>(.success(()))
    /// `from|to|page` of every history request.
    let historyRequests = Locked<[String]>([])
    let pages = Locked<[Int: Result<SOSHistoryPage, APIError>]>([:])
    /// `from|to|format` of every export.
    let exports = Locked<[String]>([])
    let detailOutcome = Locked<Result<SOSAlert, APIError>>(.failure(.noConnection))
    let detailRequests = Locked<[String]>([])
    /// `id|message` of every answer.
    let replies = Locked<[String]>([])
    let replyOutcome = Locked<Result<Void, APIError>>(.success(()))

    func sendAlert(_ draft: SOSAlertDraft) async throws {
        sent.update { $0.append(draft) }
        try sendOutcome.get().get()
    }

    func history(fromDate: String?, toDate: String?, page: Int, limit: Int) async throws -> SOSHistoryPage {
        historyRequests.update { $0.append("\(fromDate ?? "-")|\(toDate ?? "-")|\(page)") }
        return try pages.get()[page]?.get() ?? SOSHistoryPage()
    }

    func exportHistory(fromDate: String?, toDate: String?, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append("\(fromDate ?? "-")|\(toDate ?? "-")|\(format.rawValue)") }
        return Data("file".utf8)
    }

    func alert(id: String) async throws -> SOSAlert {
        detailRequests.update { $0.append(id) }
        return try detailOutcome.get().get()
    }

    func reply(toAlert id: String, message: String) async throws {
        replies.update { $0.append("\(id)|\(message)") }
        try replyOutcome.get().get()
    }
}

@MainActor
final class FakeShakeSensor: ShakeSensor {
    private(set) var starts = 0
    private(set) var stops = 0
    private var onMagnitude: (@MainActor (Double) -> Void)?

    var isRunning: Bool { onMagnitude != nil }

    func start(onMagnitude: @escaping @MainActor (Double) -> Void) {
        starts += 1
        self.onMagnitude = onMagnitude
    }

    func stop() {
        stops += 1
        onMagnitude = nil
    }

    func read(_ magnitude: Double) {
        onMagnitude?(magnitude)
    }
}

enum SOSSample {
    static func alert(
        _ id: String,
        message: String? = "Intruder at gate 2",
        createdAt: String? = "2023-11-14T19:05:00Z",
        sender: PersonSummary? = PersonSummary(id: "g-1", name: "ali hassan", accountType: .guard, employeeTypeTitle: "Bodyguard"),
        address: String? = "Gulf Road, Kuwait City",
        position: SOSPosition? = SOSPosition(latitude: 29.3763, longitude: 47.9776),
        replies: [SOSReply] = []
    ) -> SOSAlert {
        SOSAlert(
            id: id,
            message: message,
            address: address.map { Address(fullAddress: $0) },
            createdAt: createdAt.map(HomeSample.date),
            sender: sender,
            position: position,
            replies: replies
        )
    }
}

/// A signed-in session with the SOS models and what they talk to.
@MainActor
struct SOSHarness {
    let menu: MenuHarness
    let sos = StubSOSRepository()
    let location = FakeLocation()
    let addresses = FakeAddresses()
    let preferences = InMemoryPreferencesStore()
    let settings = FakeSettings()
    let shakes = FakeShakeSensor()
    let files = StubExportFileStore()
    let time = TestTime()
    let checkedIn = Locked(true)
    /// How often a refusal's "Check-in" button was pressed.
    let checkIns = Locked(0)

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func alertModel(timekeeper: Timekeeper? = nil) -> SOSAlertModel {
        let checkedIn = checkedIn
        let checkIns = checkIns
        return SOSAlertModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            sos: sos,
            location: location,
            addresses: addresses,
            preferences: preferences,
            settings: settings,
            shakes: shakes,
            isCheckedIn: { checkedIn.get() },
            checkIn: { checkIns.update { $0 += 1 } },
            timekeeper: timekeeper ?? time.running
        )
    }

    func history() -> SOSHistoryModel {
        SOSHistoryModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            sos: sos,
            files: files,
            timekeeper: time.running
        )
    }

    func details(_ id: String = "sos-1") -> SOSAlertDetailsModel {
        SOSAlertDetailsModel(alertID: id, session: session, messages: menu.messages, sos: sos, timekeeper: time.running)
    }

    /// A pause that lasts until the test opens the gate.
    func held(by gate: Gate) -> Timekeeper {
        let time = time
        return Timekeeper(now: { time.now }, sleep: { _ in await gate.pass() })
    }
}
