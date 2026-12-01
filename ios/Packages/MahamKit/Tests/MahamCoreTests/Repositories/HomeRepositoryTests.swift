import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    /// The query as a dictionary. Every name is sent once.
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (client, transport)
}

@Suite("Home dashboard counts")
struct HomeDashboardTests {
    @Test("the dashboard is one GET and the card counts are read from sites and guard")
    func request() async throws {
        let body = """
        {"data":{"sites":{"totalSites":12,"todaySites":"2","totalSiteSupervisors":4},
        "guard":{"totalGuards":80,"todayGuards":3,"activeGuards":70},"isCeoAssigned":false}}
        """
        let (client, transport) = try makeClient(["/api/dashboard/get-dashboard": try Fixture.encrypted(body)])

        let dashboard = try await LiveDashboardRepository(client: client).dashboard()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.url?.path == "/api/dashboard/get-dashboard")
        #expect(request.url?.query == nil)
        #expect(dashboard == HomeDashboard(
            totalSites: 12, todaySites: 2, totalEmployees: 80, todayEmployees: 3, isCEOAssigned: false
        ))
    }

    @Test("a site supervisor's answer has no sites and no word on the CEO role")
    func supervisorAnswer() throws {
        let json = #"{"guard":{"totalGuards":7,"todayGuards":0},"visitors":{"totalVisitors":3}}"#
        let dashboard = try JSONDecoder().decode(HomeDashboard.self, from: Data(json.utf8))

        #expect(dashboard == HomeDashboard(totalEmployees: 7))
        #expect(dashboard.isCEOAssigned == nil)
    }
}

@Suite("Own attendance and schedules")
struct HomeScheduleRepositoryTests {
    @Test("the attendance days are asked for by two calendar dates")
    func attendance() async throws {
        let body = """
        {"data":[{"_id":"day-1","date":"2026-01-05T00:00:00.000Z","attendances":[
          {"_id":"visit-1","checkIn":"2026-01-05T04:00:00.000Z","checkOut":"2026-01-05T08:00:00.000Z"},
          {"_id":"visit-2","checkIn":"2026-01-05T09:00:00.000Z","checkOut":null}]},
          {"_id":"day-0","attendances":null}]}
        """
        let (client, transport) = try makeClient([
            "/api/attendance/daily-attendance/user-list": try Fixture.encrypted(body),
        ])

        let days = try await LiveAttendanceRepository(client: client)
            .dailyAttendance(from: "2026-01-04", to: "2026-01-05")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == ["fromDate": "2026-01-04", "toDate": "2026-01-05"])
        #expect(days.map(\.id) == ["day-1", "day-0"])
        #expect(days[0].periods.count == 2)
        #expect(days[0].periods[0].isOpen == false)
        #expect(days[0].openPeriod?.id == "visit-2")
        #expect(days.openPeriod?.checkIn == ServerDate.parse("2026-01-05T09:00:00.000Z"))
        #expect(days[1].periods.isEmpty)
    }

    @Test("no day holds an open visit once every check-in has its check-out")
    func nothingOpen() {
        let closed = AttendancePeriod(id: "a", checkIn: Date(timeIntervalSince1970: 10), checkOut: Date(timeIntervalSince1970: 20))
        let neverStarted = AttendancePeriod(id: "b")

        #expect([DailyAttendance(id: "d", periods: [closed, neverStarted])].openPeriod == nil)
        #expect([DailyAttendance]().openPeriod == nil)
    }

    @Test("the running schedule is read with its site, and no schedule is nil")
    func runningSchedule() async throws {
        let body = """
        {"data":{"_id":"sched-1","fromDate":"2026-01-01T00:00:00.000Z","toDate":"2026-01-31T00:00:00.000Z",
        "site":{"_id":"site-1","name":"Tower A","allowedRadius":"0.5",
        "address":{"fullAddress":"Block 4, Kuwait City"},"location":{"type":"Point","coordinates":[47.9,29.3]}}}}
        """
        let (client, transport) = try makeClient(["/api/scheduling/running-schedule": try Fixture.encrypted(body)])

        let schedule = try #require(try await LiveSchedulingRepository(client: client).runningSchedule())

        #expect(try transport.onlyRequest().url?.query == nil)
        #expect(schedule.id == "sched-1")
        #expect(schedule.site?.name == "Tower A")
        #expect(schedule.site?.allowedRadius == 0.5)
        #expect(schedule.site?.address?.fullAddress == "Block 4, Kuwait City")
        #expect(schedule.site?.location == GeoPoint(longitude: 47.9, latitude: 29.3))

        let (idle, _) = try makeClient([
            "/api/scheduling/running-schedule": try Fixture.encrypted(#"{"message":"No running schedule","data":null}"#),
        ])
        #expect(try await LiveSchedulingRepository(client: idle).runningSchedule() == nil)
    }

    @Test("today's assignments are one page between two dates, and either id name is read")
    func assignedShifts() async throws {
        let body = """
        {"data":[{"_id":"a-1","siteId":"site-1","fromDate":"2026-01-01T00:00:00.000Z",
          "site":{"_id":"site-1","name":"Tower A","address":{"fullAddress":"Block 4"}},
          "shift":{"_id":"shift-1","shiftName":"Morning","startTime":"08:00","endTime":"16:00"},
          "instructions":[{"_id":"i-1","title":"Gate","description":"Lock it"}]},
          {"id":"a-2","site":"site-2"}]}
        """
        let (client, transport) = try makeClient(["/api/scheduling/assigned-schedules": try Fixture.encrypted(body)])

        let shifts = try await LiveSchedulingRepository(client: client)
            .assignedShifts(from: "2026-01-05", to: "2026-01-05", page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "fromDate": "2026-01-05", "toDate": "2026-01-05",
        ])
        #expect(shifts.map(\.id) == ["a-1", "a-2"])
        #expect(shifts[0].shift == ShiftTiming(id: "shift-1", name: "Morning", startTime: "08:00", endTime: "16:00"))
        #expect(shifts[0].site?.address?.fullAddress == "Block 4")
        #expect(shifts[0].instructions == [ShiftInstruction(id: "i-1", title: "Gate", details: "Lock it")])
        #expect(shifts[1].site == nil)
    }

    @Test("availability is asked for by days left and workforce", arguments: [
        (Workforce.employees, "5"), (Workforce.siteSupervisors, "8"),
    ])
    func availability(workforce: Workforce, userType: String) async throws {
        let body = """
        {"data":[{"guardId":"g-1","guardName":"Asha","status":"Free","daysLeft":null,"gapFreeDays":2},
        {"guardId":"g-2","guardName":"Bilal","status":"scheduled","daysLeft":"3","hasUpcomingScheduleGap":true}]}
        """
        let (client, transport) = try makeClient(["/api/scheduling/employee-availability": try Fixture.encrypted(body)])

        let people = try await LiveSchedulingRepository(client: client)
            .employeeAvailability(daysLeft: "free", workforce: workforce, page: 1, limit: 5)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "5", "daysLeft": "free", "exactMatch": "false", "assigneeUserType": userType,
        ])
        #expect(people.map(\.name) == ["Asha", "Bilal"])
        #expect(people[0].isFree)
        #expect(people[0].gapFreeDays == 2)
        #expect(people[1].isFree == false)
        #expect(people[1].daysLeft == 3)
    }
}

@Suite("Notification list calls")
struct NotificationRepositoryTests {
    @Test("a page is asked for by number and size and comes back with the list's total")
    func list() async throws {
        let body = """
        {"data":[
          {"_id":"n-1","notificationType":4,"isRead":false,"createdAt":"2026-01-05T09:00:00.000Z",
           "senderType":5,"sender":{"_id":"u-1","name":"asha","profileImage":"profile/a.jpg","userType":5},
           "leaves":{"_id":"leave-1","userId":"u-1","totalDays":2.5,"approvedBy":{"name":"Omar"},
                     "guard":{"_id":"u-1","name":"Asha"}}},
          {"_id":"n-2","notificationType":"3","isRead":true,"taskStatus":2,
           "scheduledTask":{"_id":"st-1","status":1,"startDate":"2026-01-06T00:00:00.000Z",
                            "task":{"_id":"task-1","title":"Patrol","description":"North gate"}}},
          {"_id":"n-3","notificationType":48,"contents":{"en":{"title":"Hello","description":"World"},"ar":"x"},
           "deliveryId":{"_id":"del-1"},"profileUpdateRequest":"req-1","attendanceApproval":{"type":2},
           "supportTicketDetails":{"ticketId":"t-1","subject":"Help","status":1,"userType":5},
           "complains":{"_id":"c-1","subject":"Noise"},"incidentReportDetails":{"_id":"ir-1","subject":"Fire"},
           "sosDetails":{"message":"Help me"},"siteDetails":{"name":"Tower A"},"guardDetails":{"name":"Bilal"},
           "schedulings":{"fromDate":"2026-01-01T00:00:00.000Z","toDate":"2026-01-31T00:00:00.000Z"}},
          {"notificationType":1},
          {"_id":"n-5","notificationType":999}
        ],"meta":{"total":37,"page":2,"limit":10}}
        """
        let (client, transport) = try makeClient(["/api/notification/list": try Fixture.encrypted(body)])

        let page = try await LiveNotificationRepository(client: client).notifications(page: 2, limit: 10)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == ["page": "2", "limit": "10"])
        #expect(page.total == 37)
        // The entry without an id cannot be marked or deleted and is left out.
        #expect(page.notifications.map(\.id) == ["n-1", "n-2", "n-3", "n-5"])

        let leave = page.notifications[0]
        #expect(leave.kind == .leaveApplied)
        #expect(leave.isRead == false)
        #expect(leave.senderType == .guard)
        #expect(leave.sender == PersonSummary(id: "u-1", name: "asha", profileImage: "profile/a.jpg", accountType: .guard))
        #expect(leave.leave?.id == "leave-1")
        #expect(leave.leave?.totalDays == 2.5)
        #expect(leave.leave?.approvedBy?.name == "Omar")
        #expect(leave.leave?.employee?.id == "u-1")

        let task = page.notifications[1]
        #expect(task.kind == .taskStatusUpdate)
        #expect(task.isRead)
        #expect(task.taskStatus == 2)
        #expect(task.scheduledTask == AppNotification.ScheduledTask(
            id: "st-1", startDate: ServerDate.parse("2026-01-06T00:00:00.000Z"), status: 1,
            taskID: "task-1", title: "Patrol", details: "North gate"
        ))

        let broadcast = page.notifications[2]
        #expect(broadcast.kind == .sendNotification)
        #expect(broadcast.contents["en"] == AppNotification.LocalizedContent(title: "Hello", body: "World"))
        #expect(broadcast.contents["ar"] == AppNotification.LocalizedContent())
        #expect(broadcast.deliveryID == "del-1")
        #expect(broadcast.profileRequestID == "req-1")
        #expect(broadcast.attendanceApprovalType == 2)
        #expect(broadcast.supportTicket == AppNotification.SupportTicket(
            ticketID: "t-1", subject: "Help", status: 1, requesterType: 5
        ))
        #expect(broadcast.complaint == AppNotification.SubjectReference(id: "c-1", subject: "Noise"))
        #expect(broadcast.incidentReport?.id == "ir-1")
        #expect(broadcast.sosMessage == "Help me")
        #expect(broadcast.siteName == "Tower A")
        #expect(broadcast.employeeName == "Bilal")
        #expect(broadcast.schedulingTo == ServerDate.parse("2026-01-31T00:00:00.000Z"))

        // A kind this version does not know is still listed.
        #expect(page.notifications[3].kindValue == 999)
        #expect(page.notifications[3].kind == nil)
    }

    @Test("every kind has the server's number")
    func kindNumbers() {
        #expect(NotificationKind.allCases.count == 75)
        #expect(NotificationKind.attendanceAlert.rawValue == 15)
        #expect(NotificationKind.penaltyRevoked.rawValue == 60)
        #expect(NotificationKind.leaveEscalated.rawValue == 70)
        #expect(NotificationKind.cancelLeave.rawValue == 74)
        #expect(NotificationKind.localDownload.rawValue == 100)
        #expect(NotificationKind(rawValue: 7) == .schedulingCreated)
        #expect(NotificationKind(rawValue: 75) == nil)
    }

    @Test("reading and deleting one notification name it in the query")
    func single() async throws {
        let done = try Fixture.encrypted(#"{"message":"ok"}"#)
        let (client, transport) = try makeClient(["/api/notification/read": done, "/api/notification/delete": done])
        let repository = LiveNotificationRepository(client: client)

        try await repository.markRead(id: "n-1")
        try await repository.delete(id: "n-2")

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["PUT", "DELETE"])
        #expect(requests.map { $0.url?.path } == ["/api/notification/read", "/api/notification/delete"])
        #expect(requests[0].queryItems == ["notificationId": "n-1"])
        #expect(requests[1].queryItems == ["notificationId": "n-2"])
        #expect(requests.allSatisfy { $0.httpBody == nil })
    }

    @Test("reading and deleting everything send nothing but the method")
    func all() async throws {
        let done = try Fixture.encrypted(#"{"message":"ok"}"#)
        let (client, transport) = try makeClient([
            "/api/notification/read-all": done, "/api/notification/delete-all": done,
        ])
        let repository = LiveNotificationRepository(client: client)

        try await repository.markAllRead()
        try await repository.deleteAll()

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["PUT", "DELETE"])
        #expect(requests.map { $0.url?.path } == ["/api/notification/read-all", "/api/notification/delete-all"])
        #expect(requests.allSatisfy { $0.url?.query == nil })
    }

    @Test("a push token is posted with the device id, encrypted like every body")
    func pushToken() async throws {
        let done = try Fixture.encrypted(#"{"message":"ok"}"#)
        let (client, transport) = try makeClient(["/api/notification/push-token": done])

        try await LiveNotificationRepository(client: client).registerPushToken("fcm-token-2", deviceID: "device-1")

        let sent = try #require(transport.requests.first)
        #expect(transport.requests.count == 1)
        #expect(sent.httpMethod == "POST")
        #expect(sent.url?.path == "/api/notification/push-token")
        #expect(sent.url?.query == nil)
        #expect(try Fixture.decryptedBody(of: sent) == ["pushToken": "fcm-token-2", "deviceId": "device-1"])
    }

    @Test("a refusal keeps its status and message")
    func refused() async throws {
        let (client, _) = try makeClient([
            "/api/notification/delete": Fixture.plain(#"{"error":"Notification not found"}"#, status: 404),
        ])

        await #expect(throws: APIError.http(HTTPFailure(status: 404, message: "Notification not found"))) {
            try await LiveNotificationRepository(client: client).delete(id: "gone")
        }
    }
}

@Suite("SOS alert payload")
struct SOSAlertModelTests {
    @Test("an alert is read with its sender and needs an id")
    func decode() throws {
        let json = """
        {"_id":" alert-1 ","message":"Fire","alertTime":"2026-01-05T09:00:00.000Z",
        "address":{"fullAddress":"Gate 2"},
        "sender":{"_id":"u-9","name":"Sara","userType":8,"guardTypeTitle":"Supervisor"}}
        """
        let alert = try JSONDecoder().decode(SOSAlert.self, from: Data(json.utf8))

        #expect(alert.id == "alert-1")
        #expect(alert.raisedAt == ServerDate.parse("2026-01-05T09:00:00.000Z"))
        #expect(alert.sender?.accountType == .siteSupervisor)
        #expect(alert.sender?.employeeTypeTitle == "Supervisor")
        #expect(alert.address?.fullAddress == "Gate 2")
        #expect(throws: DecodingError.self) {
            try JSONDecoder().decode(SOSAlert.self, from: Data(#"{"message":"no id"}"#.utf8))
        }
    }
}
