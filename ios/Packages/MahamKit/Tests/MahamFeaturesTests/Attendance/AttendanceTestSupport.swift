import Foundation
import MahamCore
@testable import MahamFeatures

final class StubUploadRepository: UploadRepository, @unchecked Sendable {
    struct Request: Sendable, Equatable {
        let data: Data
        let fileName: String
        let contentType: String
        let folder: String
    }

    let requests = Locked<[Request]>([])
    let outcome = Locked<Result<UploadedFile, APIError>>(.success(UploadedFile(key: "attendance-selfie/1_abc.jpg")))

    /// The keys of every `delete(keys:)` call, in order.
    let deletions = Locked<[[String]]>([])

    func upload(_ data: Data, fileName: String, contentType: String, folder: String) async throws -> UploadedFile {
        requests.update { $0.append(Request(data: data, fileName: fileName, contentType: contentType, folder: folder)) }
        return try outcome.get().get()
    }

    func delete(keys: [String]) async throws {
        deletions.update { $0.append(keys) }
    }
}

/// Plays the device's location: a test sets what it would answer and reads what was asked.
@MainActor
final class FakeLocation: LocationService {
    struct Ask: Equatable {
        let precision: LocationPrecision
        let timeout: Duration
    }

    struct NoPosition: Error {}

    var isEnabled = true
    var status: DevicePermission = .granted
    /// What the user answers when asked.
    var answer: DevicePermission = .granted
    var precise: DevicePosition? = AttendanceSample.atSite
    var rough: DevicePosition?
    var lastKnown: DevicePosition?
    private(set) var permissionRequests = 0
    private(set) var asks: [Ask] = []
    private(set) var lastKnownAsks = 0
    /// Holds the answer to a position request.
    var gate: Gate?

    func servicesEnabled() async -> Bool { isEnabled }

    func permission() async -> DevicePermission { status }

    func requestPermission() async -> DevicePermission {
        permissionRequests += 1
        status = answer
        return status
    }

    func currentPosition(precision: LocationPrecision, timeout: Duration) async throws -> DevicePosition {
        asks.append(Ask(precision: precision, timeout: timeout))
        await gate?.pass()
        guard let position = precision == .high ? precise : rough else { throw NoPosition() }
        return position
    }

    func lastKnownPosition() async -> DevicePosition? {
        lastKnownAsks += 1
        return lastKnown
    }
}

final class FakeAddresses: AddressLookup, @unchecked Sendable {
    let answer = Locked<PlaceAddress?>(AttendanceSample.address)
    let asked = Locked<[DevicePosition]>([])

    func address(at position: DevicePosition) async -> PlaceAddress? {
        asked.update { $0.append(position) }
        return answer.get()
    }
}

@MainActor
final class FakeCameraAccess: CameraAccess {
    var current: DevicePermission = .granted
    var answer: DevicePermission = .granted
    private(set) var requests = 0

    func status() async -> DevicePermission { current }

    func request() async -> DevicePermission {
        requests += 1
        current = answer
        return current
    }
}

@MainActor
final class FakeScanner: CodeScanner {
    struct Broken: Error {}

    var isBroken = false
    private(set) var starts = 0
    private(set) var pauses = 0
    private(set) var stops = 0
    private(set) var torch: [Bool] = []
    private var onCode: (@MainActor (String) -> Void)?

    func start(onCode: @escaping @MainActor (String) -> Void) async throws {
        starts += 1
        if isBroken { throw Broken() }
        self.onCode = onCode
    }

    func pause() { pauses += 1 }

    func stop() {
        stops += 1
        onCode = nil
    }

    func setTorch(_ isOn: Bool) { torch.append(isOn) }

    /// The camera sees a code.
    func see(_ text: String) {
        onCode?(text)
    }
}

@MainActor
final class FakeSelfieCamera: SelfieCamera {
    struct Broken: Error {}

    var isBroken = false
    var photo: Data? = AttendanceSample.photo
    private(set) var starts = 0
    private(set) var stops = 0

    func start() async throws {
        starts += 1
        if isBroken { throw Broken() }
    }

    func capturePhoto() async throws -> Data {
        guard let photo else { throw Broken() }
        return photo
    }

    func stop() { stops += 1 }
}

@MainActor
final class FakeDevice: DeviceDescription {
    let name = "iPhone"
    let model = "iPhone"
}

@MainActor
final class FakeSettings: AppSettingsOpener {
    private(set) var opened = 0

    func openAppSettings() { opened += 1 }
}

enum AttendanceSample {
    /// The site of the sample schedule, in Kuwait City.
    static let site = GeoPoint(longitude: 47.9774, latitude: 29.3759)
    /// About fifty metres from the site.
    static let atSite = DevicePosition(latitude: 29.3763, longitude: 47.9776)
    /// About three kilometres from the site.
    static let away = DevicePosition(latitude: 29.4030, longitude: 47.9774)
    static let address = PlaceAddress(
        name: "Tower A",
        street: "Gulf Road",
        subLocality: "Sharq",
        locality: "Kuwait City",
        administrativeArea: "Al Asimah",
        postalCode: "15000",
        country: "Kuwait"
    )
    static let fullAddress = "Tower A, Gulf Road, Sharq, Kuwait City, Al Asimah, 15000, Kuwait"
    static let photo = Data([0xFF, 0xD8, 0xFF, 0xE0, 0x01])
    static let code = "NjY1ZjFjMmFiN2U0YTFkMmMzYjRhNTk2.0f1e2d3c4b5a"

    static func running(radius: Double? = 0.2) -> RunningSchedule {
        RunningSchedule(
            id: "sched-1",
            site: ScheduleSite(id: "site-1", name: "Tower A", location: site, allowedRadius: radius)
        )
    }

    static func shift(location: GeoPoint? = site) -> AssignedShift {
        AssignedShift(
            id: "assignment-1",
            siteID: "site-1",
            site: ScheduleSite(id: "site-1", name: "Tower A", location: location),
            shift: ShiftTiming(id: "shift", name: "Night", startTime: "19:00", endTime: "07:00")
        )
    }

    /// A day with one visit that began `secondsAgo` and is still open.
    static func open(since secondsAgo: TimeInterval, id: String = "visit-open") -> [DailyAttendance] {
        [DailyAttendance(id: "day", periods: [
            AttendancePeriod(id: id, checkIn: HomeSample.now.addingTimeInterval(-secondsAgo)),
        ])]
    }

    /// A day whose only visit began `secondsAgo` and has ended.
    static func closed(since secondsAgo: TimeInterval) -> [DailyAttendance] {
        [DailyAttendance(id: "day", periods: [
            AttendancePeriod(
                id: "visit-done",
                checkIn: HomeSample.now.addingTimeInterval(-secondsAgo),
                checkOut: HomeSample.now.addingTimeInterval(-secondsAgo / 2)
            ),
        ])]
    }

    static func refusal(_ status: Int, _ message: String) -> APIError {
        .http(HTTPFailure(status: status, message: message))
    }
}

/// A signed-in guard or site supervisor on Home, with the attendance flow and the device
/// it would run on.
@MainActor
struct AttendanceHarness {
    let home: HomeHarness
    let uploads = StubUploadRepository()
    let location = FakeLocation()
    let addresses = FakeAddresses()
    let cameraAccess = FakeCameraAccess()
    let scanner = FakeScanner()
    let selfieCamera = FakeSelfieCamera()
    let settings = FakeSettings()
    let flow: AttendanceFlow
    /// The screen keeps its model alive; here the harness does, for a test that drops it.
    private let scanModels = Locked<[AttendanceScanModel]>([])

    /// - Parameter timeRuns: when true every pause passes at once, so the selfie time
    ///   limit is over as soon as it starts.
    init(
        as accountType: AccountType,
        image: String? = "profile/me.jpg",
        schedule: RunningSchedule? = AttendanceSample.running(),
        attendance: [DailyAttendance] = [],
        shifts: [AssignedShift] = [AttendanceSample.shift()],
        timeRuns: Bool = false
    ) async {
        home = await HomeHarness.signedIn(as: accountType, image: image)
        home.scheduling.running.set(.success(schedule))
        home.scheduling.shifts.set(.success(shifts))
        home.attendance.outcome.set(.success(attendance))
        await home.home.appear()
        // A site supervisor's Home also asks for the dashboard, which no test here stubs;
        // its failure message is not the flow's.
        home.menu.messages.dismiss()
        flow = AttendanceFlow(
            session: home.session,
            navigation: home.menu.navigation,
            messages: home.menu.messages,
            home: home.home,
            attendances: home.attendance,
            uploads: uploads,
            location: location,
            addresses: addresses,
            device: FakeDevice(),
            settings: settings,
            timekeeper: timeRuns ? home.time.running : home.time.frozen
        )
    }

    var pushed: [Route] { home.pushed }
    var errorText: DisplayText? { home.menu.errorText }
    var successText: DisplayText? { home.menu.successText }
    var punches: [AttendancePunch] { home.attendance.punches.get() }

    func scanModel() -> AttendanceScanModel {
        AttendanceScanModel(flow: flow, camera: cameraAccess, scanner: scanner)
    }

    func selfieModel() -> AttendanceSelfieModel {
        AttendanceSelfieModel(flow: flow, messages: home.menu.messages, access: cameraAccess, camera: selfieCamera)
    }

    /// Home's button: the scanner is open afterwards, and the place has been looked for.
    func openScanner() async -> AttendanceScanModel {
        await flow.start()
        _ = await eventually { flow.place != nil || flow.blocker != nil }
        let model = scanModel()
        scanModels.update { $0.append(model) }
        await model.appear()
        return model
    }

    /// The way up to the selfie screen, for a guard and a site supervisor alike.
    func openSelfie(code: String = AttendanceSample.code) async -> AttendanceSelfieModel {
        let scan = await openScanner()
        scanner.see(code)
        scan.disappear()
        return selfieModel()
    }
}
