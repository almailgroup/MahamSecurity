import Foundation
import MahamCore
@testable import MahamFeatures

final class StubDirectoryRepository: DirectoryRepository, @unchecked Sendable {
    let siteCalls = Locked(0)
    let employeeCalls = Locked(0)
    let siteOutcome = Locked<Result<[SiteOption], APIError>>(.success(RecordSample.sites))
    let employeeOutcome = Locked<Result<[EmployeeOption], APIError>>(.success(RecordSample.employees))

    func sites() async throws -> [SiteOption] {
        siteCalls.update { $0 += 1 }
        return try siteOutcome.get().get()
    }

    func employees() async throws -> [EmployeeOption] {
        employeeCalls.update { $0 += 1 }
        return try employeeOutcome.get().get()
    }

    let siteSupervisorCalls = Locked(0)
    let siteSupervisorOutcome = Locked<Result<[SiteSupervisorOption], APIError>>(.success([]))

    func siteSupervisors() async throws -> [SiteSupervisorOption] {
        siteSupervisorCalls.update { $0 += 1 }
        return try siteSupervisorOutcome.get().get()
    }
}

/// Keeps what would have been written to disk.
final class StubExportFileStore: ExportFileStore, @unchecked Sendable {
    struct WriteFailed: Error {}

    let saved = Locked<[(name: String, data: Data)]>([])
    let fails = Locked(false)

    func save(_ data: Data, named fileName: String) throws -> URL {
        if fails.get() { throw WriteFailed() }
        saved.update { $0.append((fileName, data)) }
        return URL(fileURLWithPath: "/exports/\(fileName)")
    }
}

enum RecordSample {
    static let sites = [
        SiteOption(id: "site-1", name: "Tower A", email: "a@site.com"),
        SiteOption(id: "site-2", name: "Tower B"),
    ]

    static let employees = [
        EmployeeOption(id: "emp-1", name: "Ali", email: "ali@x.com", siteID: "site-1"),
        EmployeeOption(id: "emp-2", name: "Bilal", siteID: "site-2"),
        EmployeeOption(id: "emp-3", name: "Chandra"),
    ]

    /// Midnight in Kuwait at the start of 14 November 2023: the day before the tests'
    /// "today".
    static let yesterday = HomeSample.date("2023-11-13T21:00:00Z")
    /// Midnight in Kuwait at the start of 15 November 2023.
    static let today = HomeSample.date("2023-11-14T21:00:00Z")

    static func time(_ text: String) -> Date {
        HomeSample.date("2023-11-14T\(text)Z")
    }

    static func place(_ address: String, longitude: Double = 47.9, latitude: Double = 29.3) -> AttendancePlace {
        AttendancePlace(address: Address(fullAddress: address), point: GeoPoint(longitude: longitude, latitude: latitude))
    }

    static func visit(
        _ id: String? = "visit-1",
        checkIn: String? = "05:00:00",
        checkOut: String? = "13:00:00"
    ) -> AttendancePeriod {
        AttendancePeriod(id: id, checkIn: checkIn.map(time), checkOut: checkOut.map(time))
    }

    /// A past day of an employee with a schedule and one finished visit.
    static func day(
        _ id: String? = "day-1",
        date: Date? = yesterday,
        periods: [AttendancePeriod] = [visit()],
        status: AttendanceDayStatus? = .present,
        autoStatus: AttendanceDayStatus? = .present
    ) -> DailyAttendance {
        DailyAttendance(
            id: id,
            date: date,
            periods: periods,
            status: status,
            autoStatus: autoStatus,
            grossMinutes: 480,
            effectiveMinutes: 470,
            person: PersonSummary(id: "emp-1", name: "sara ahmed", profileImage: "users/sara.jpg"),
            site: ScheduleSite(id: "site-1", name: "Tower A"),
            shift: ShiftTiming(id: "shift-1", name: "Morning", startTime: "08:00", endTime: "16:00"),
            scheduleID: "sched-1"
        )
    }
}

/// A signed-in session with the attendance screens' models and what they talk to.
@MainActor
struct RecordsHarness {
    let menu: MenuHarness
    let attendance = StubAttendanceRepository()
    let directory = StubDirectoryRepository()
    let files = StubExportFileStore()
    let changes = AttendanceChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = [], createdAt: Date? = nil) async {
        var user = HomeSample.user(accountType)
        user.createdAt = createdAt
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var pushed: [Route] { menu.pushed }
    var clock: CompanyClock { session.companyClock(now: { [time] in time.now }) }

    func ownAttendance() -> OwnAttendanceModel {
        OwnAttendanceModel(session: session, attendances: attendance, timekeeper: time.frozen)
    }

    func info(_ attendanceID: String?) -> AttendanceInfoModel {
        AttendanceInfoModel(
            attendanceID: attendanceID,
            session: session,
            navigation: menu.navigation,
            attendances: attendance,
            timekeeper: time.frozen
        )
    }

    func employeeAttendance(initialSite: SiteOption? = nil) -> EmployeeAttendanceModel {
        EmployeeAttendanceModel(
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            attendances: attendance,
            directory: directory,
            changes: changes,
            initialSite: initialSite,
            files: files,
            timekeeper: time.frozen
        )
    }

    func dayModel(_ day: DailyAttendance) -> AttendanceDayModel {
        AttendanceDayModel(
            day: day,
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            attendances: attendance,
            changes: changes,
            timekeeper: time.frozen
        )
    }
}
