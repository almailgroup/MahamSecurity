#if DEBUG
import Foundation
import MahamCore

/// The sample records, written the way the server writes them: the member names, the
/// numbers for enumerations, populated references and ISO 8601 dates in UTC. Each builder
/// mirrors one server document; `DemoServer` puts them into response envelopes.
struct DemoPayloads: Sendable {
    let scenario: DemoScenario
    let calendar: DemoCalendar

    var book: DemoAttendanceBook { DemoAttendanceBook(scenario: scenario, calendar: calendar) }

    // MARK: Values

    /// A moment as the server writes it, for example `2026-12-01T03:52:00.000Z`.
    static func date(_ date: Date) -> JSONValue {
        .string(date.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true)))
    }

    private func ago(minutes: Int) -> JSONValue {
        Self.date(calendar.now.addingTimeInterval(-TimeInterval(minutes) * 60))
    }

    static func point(latitude: Double, longitude: Double) -> JSONValue {
        ["type": "Point", "coordinates": [.double(longitude), .double(latitude)]]
    }

    // MARK: Company and people

    private var companyDetailsReference: JSONValue {
        [
            "_id": .string(DemoCompany.detailsID),
            "company": .string(DemoCompany.owner.id),
            "companyName": .string(DemoCompany.name),
            "attendanceTimezone": .string(DemoCalendar.timeZoneIdentifier),
        ]
    }

    private var companyDetailsInFull: JSONValue {
        [
            "_id": .string(DemoCompany.detailsID),
            "company": .string(DemoCompany.owner.id),
            "companyName": .string(DemoCompany.name),
            "address": [
                "fullAddress": "Building 27, Street 14, Block 3, Shuwaikh Industrial, Kuwait City, Kuwait",
                "displayAddress": "Shuwaikh Industrial, Kuwait City",
                "country": "Kuwait",
                "state": "Al Asimah",
                "city": "Kuwait City",
                "street": "Street 14",
            ],
            "clientNumberPrefix": "NSS",
            "appName": "MAHAM",
            "attendanceTimezone": .string(DemoCalendar.timeZoneIdentifier),
            "createdAt": Self.date(calendar.startOfDay(-640)),
        ]
    }

    /// A person as other records name them (`sender`, `guard`, `approvedBy`).
    func summary(of person: DemoPerson) -> JSONValue {
        var members: [String: JSONValue] = [
            "_id": .string(person.id),
            "name": .string(person.name),
            "profileImage": .null,
            "userType": .int(person.accountType.serverValue ?? 0),
        ]
        switch person.accountType {
        case .guard: members["guardTypeTitle"] = "Security Guard"
        case .siteSupervisor: members["guardTypeTitle"] = "Site Supervisor"
        default: break
        }
        return .object(members)
    }

    /// `GET /user/get-profile` for the account the demo is signed in to.
    func profile(for account: DemoScenario.Account) -> JSONValue {
        let person = DemoCompany.person(for: account)
        var members: [String: JSONValue] = [
            "_id": .string(person.id),
            "name": .string(person.name),
            "email": .string(person.email),
            "mobile": .string(person.mobile),
            "profileImage": .null,
            "userType": .int(person.accountType.serverValue ?? 0),
            "isActive": 1,
            "google2faStatus": 2,
            "has2faSecret": false,
            "is2faInconsistent": false,
            "language": .string(scenario.language.code),
            "lastLogin": ago(minutes: 95),
            "notificationCount": .int(unreadCount(for: account)),
        ]
        switch account {
        case .guard:
            members["companyId"] = .string(DemoCompany.owner.id)
            members["attendanceTimezone"] = .string(DemoCalendar.timeZoneIdentifier)
            members["createdAt"] = Self.date(calendar.startOfDay(-410))
            members["companyDetails"] = companyDetailsReference
            members["guardDetails"] = employeeDetails(of: person)
            members["guardLeavePolicyVisible"] = true
            members["allowedRadius"] = .double(person.site?.allowedRadius ?? 0.3)
            members["lastSalary"] = lastSalary
        case .siteSupervisor:
            members["companyId"] = .string(DemoCompany.owner.id)
            members["attendanceTimezone"] = .string(DemoCalendar.timeZoneIdentifier)
            members["createdAt"] = Self.date(calendar.startOfDay(-520))
            members["companyDetails"] = companyDetailsReference
            members["allowedRadius"] = .double(person.site?.allowedRadius ?? 0.5)
        case .company:
            members["packageId"] = "demo-package-business"
            members["guardLimit"] = 150
            members["siteLimit"] = 25
            members["expiryDate"] = Self.date(calendar.startOfDay(230))
            members["walletBalance"] = 0
            members["attendanceTimezone"] = .string(DemoCalendar.timeZoneIdentifier)
            members["createdAt"] = Self.date(calendar.startOfDay(-640))
            members["companyDetails"] = companyDetailsInFull
            members["selfieReminderEnabled"] = true
            members["selfieReminderCount"] = 2
            members["location"] = Self.point(latitude: 29.3411, longitude: 47.9417)
        case .companyStaff:
            members["roleId"] = ["_id": .string(DemoCompany.roleID), "roleName": .string(DemoCompany.roleName)]
            members["companyId"] = .string(DemoCompany.owner.id)
            members["startDate"] = Self.date(calendar.startOfDay(-640))
            members["createdAt"] = Self.date(calendar.startOfDay(-300))
            members["companyDetails"] = companyDetailsReference
        }
        return .object(members)
    }

    /// The short user of a sign-in answer.
    func signInUser(for account: DemoScenario.Account) -> JSONValue {
        let person = DemoCompany.person(for: account)
        var members: [String: JSONValue] = [
            "_id": .string(person.id),
            "name": .string(person.name),
            "email": .string(person.email),
            "mobile": .string(person.mobile),
            "profileImage": .null,
            "userType": .int(person.accountType.serverValue ?? 0),
            "roleId": account == .companyStaff ? .string(DemoCompany.roleID) : .null,
            "google2faStatus": 2,
        ]
        if account != .companyStaff {
            members["attendanceTimezone"] = .string(DemoCalendar.timeZoneIdentifier)
        }
        return .object(members)
    }

    private func employeeDetails(of person: DemoPerson) -> JSONValue {
        [
            "_id": .string("demo-employee-record-\(person.key)"),
            "user": .string(person.id),
            "addedBy": .string(DemoCompany.owner.id),
            "gender": "male",
            "dateOfBirth": Self.date(calendar.startOfDay(-11_600)),
            "guardType": "demo-employee-type-guard",
            "joinDate": Self.date(calendar.startOfDay(-410)),
            "guardNumber": .string(person.employeeNumber ?? ""),
            "nationality": "demo-nationality-eg",
            "presentAddress": ["fullAddress": "Block 2, Street 11, Building 6, Jleeb Al-Shuyoukh, Kuwait"],
            "isPresentSameAsPermanent": false,
            "qualification": "Secondary school certificate",
            "experience": 6,
            "siteManagementId": .string(person.site?.id ?? ""),
            "companyId": .string(DemoCompany.owner.id),
            // 0 is Sunday on the server, 1 here.
            "weekOffDays": [.int(person.weekOffDay - 1)],
            "assetReturnEnabled": false,
            "createdAt": Self.date(calendar.startOfDay(-410)),
        ]
    }

    private var lastSalary: JSONValue {
        let month = calendar.calendar.dateComponents([.year, .month], from: calendar.startOfDay(calendar.firstDayOfMonth(monthsBack: 1)))
        return ["_id": "demo-salary-last-month", "month": .int(month.month ?? 1), "year": .int(month.year ?? 2026)]
    }

    /// `GET /role/permission-list`: what the staff member's role allows.
    var staffPermissions: JSONValue {
        let keys: [PermissionKey] = [
            .companyDashboard, .companyProfileView, .companyChangesPassword, .companyCmsPageView,
            .employeeTypeList, .employeeList, .employeeView, .siteList, .siteView, .siteSupervisorList,
            .shiftingList, .instructionList, .schedulingList, .employeeAvailabilityList,
            .leaveList, .leaveView, .attendanceList, .attendanceApprovalList, .manualEntryList,
            .complaintList, .complaintViewDetails, .incidentReportList, .visitorList, .sosList,
        ]
        return .array(keys.map { .string($0.rawValue) })
    }

    // MARK: Sites and schedules

    func site(_ site: DemoSite) -> JSONValue {
        [
            "_id": .string(site.id),
            "name": .string(site.name),
            "address": [
                "fullAddress": .string(site.fullAddress),
                "street": .string(site.street),
                "city": .string(site.city),
                "state": .string(site.governorate),
                "country": "Kuwait",
            ],
            "location": Self.point(latitude: site.latitude, longitude: site.longitude),
            "allowedRadius": .double(site.allowedRadius),
        ]
    }

    func shift(_ shift: DemoShift) -> JSONValue {
        ["_id": .string(shift.id), "shiftName": .string(shift.name), "startTime": .string(shift.startTime), "endTime": .string(shift.endTime)]
    }

    /// This month, from the first to the last day.
    private var schedulePeriod: (from: JSONValue, to: JSONValue) {
        let first = calendar.firstDayOfMonth(monthsBack: 0)
        let next = calendar.firstDayOfMonth(monthsBack: -1)
        return (Self.date(calendar.startOfDay(first)), Self.date(calendar.startOfDay(next - 1)))
    }

    /// `GET /scheduling/running-schedule`: the signed-in person's schedule this month.
    func runningSchedule(for person: DemoPerson) -> JSONValue {
        guard let site = person.site else { return .null }
        let period = schedulePeriod
        return [
            "_id": .string(person.scheduleID),
            "site": self.site(site),
            "fromDate": period.from,
            "toDate": period.to,
        ]
    }

    /// `GET /scheduling/assigned-schedules`: the assignment behind the running schedule,
    /// with its shift and the site's standing instructions.
    func assignedShifts(for person: DemoPerson) -> [JSONValue] {
        guard let site = person.site, let shift = book.shift(of: person) else { return [] }
        let period = schedulePeriod
        return [[
            "_id": .string(person.scheduleID),
            "siteId": .string(site.id),
            "fromDate": period.from,
            "toDate": period.to,
            "site": self.site(site),
            "shift": self.shift(shift),
            "instructions": instructions(at: site),
        ]]
    }

    private func instructions(at site: DemoSite) -> JSONValue {
        [
            [
                "_id": .string("demo-instruction-\(site.id)-visitors"),
                "title": "Visitor registration",
                "description": .string("Register every visitor at the \(site.name) reception desk and issue a visitor pass."),
            ],
            [
                "_id": .string("demo-instruction-\(site.id)-patrol"),
                "title": "Hourly patrol",
                "description": "Patrol the car park and the emergency exits every hour and log anything unusual.",
            ],
        ]
    }

    /// `GET /scheduling/employee-availability`: who is free, and whose schedule ends
    /// within a week.
    func availability(daysLeft: String, workforce: Workforce) -> [JSONValue] {
        let free = daysLeft.lowercased() == "free"
        switch (workforce, free) {
        case (.employees, true):
            return DemoCompany.employees.filter { $0.shift == nil }.map { person in
                ["guardId": .string(person.id), "guardName": .string(person.name), "status": "free", "daysLeft": .null]
            }
        case (.employees, false):
            return [
                endingSchedule("prakash", daysLeft: 0),
                endingSchedule("mark", daysLeft: 2),
                endingSchedule("sunil", daysLeft: 5, gapFreeDays: 2),
                endingSchedule("noura", daysLeft: 6),
            ]
        case (.siteSupervisors, true):
            return []
        case (.siteSupervisors, false):
            return [endingSchedule("faisal", daysLeft: 3)]
        }
    }

    private func endingSchedule(_ key: String, daysLeft: Int, gapFreeDays: Int? = nil) -> JSONValue {
        let person = DemoCompany.person(key: key) ?? DemoCompany.securityGuard
        var members: [String: JSONValue] = [
            "guardId": .string(person.id),
            "guardName": .string(person.name),
            "siteId": .string(person.site?.id ?? ""),
            "siteName": .string(person.site?.name ?? ""),
            "scheduleFrom": Self.date(calendar.startOfDay(daysLeft - 30)),
            "scheduleTo": Self.date(calendar.startOfDay(daysLeft)),
            "daysLeft": .int(daysLeft),
            "status": "scheduled",
        ]
        if let gapFreeDays {
            members["hasUpcomingScheduleGap"] = true
            members["gapFreeDays"] = .int(gapFreeDays)
        }
        return .object(members)
    }

    // MARK: Attendance

    static func dayID(of day: DemoDay, calendar: DemoCalendar) -> String {
        "demo-day-\(day.person.key)-\(calendar.dayText(day.offset).replacingOccurrences(of: "-", with: ""))"
    }

    /// A day of attendance. The user's own list leaves out the person and the requests,
    /// as the server's does; the managers' list and the day in full carry them.
    func dayRecord(_ day: DemoDay, includesManagerDetails: Bool) -> JSONValue {
        let id = Self.dayID(of: day, calendar: calendar)
        let worked = day.visits.reduce(0) { total, visit in
            guard let checkOut = visit.checkOut else { return total }
            return total + Int(checkOut.timeIntervalSince(visit.checkIn) / 60)
        }
        let gross: Int = {
            guard let first = day.visits.first?.checkIn, let last = day.visits.last?.checkOut else { return worked }
            return Int(last.timeIntervalSince(first) / 60)
        }()
        let auto: Int = day.kind == .present ? AttendanceDayStatus.present.rawValue : day.kind.statusCode
        // A day still running keeps the status it was planned with.
        let status: Int = day.kind == .present && day.isOpen ? AttendanceDayStatus.scheduled.rawValue : day.kind.statusCode
        var members: [String: JSONValue] = [
            "_id": .string(id),
            "date": Self.date(calendar.startOfDay(day.offset)),
            "status": .int(status),
            "autoAttendanceStatus": .int(auto),
            "grossMinutes": .int(gross),
            "effectiveMinutes": .int(worked),
            "shifting": shift(day.shift),
            "schedule": ["_id": .string(day.person.scheduleID)],
            "attendances": .array(day.visits.enumerated().map { index, visit in
                self.visit(visit, index: index, of: day, dayID: id, includesRequest: includesManagerDetails)
            }),
            "hasManualEntryAction": false,
            "hasApprovalRejection": false,
        ]
        if let site = day.person.site {
            members["site"] = self.site(site)
        }
        if includesManagerDetails {
            members["guard"] = summary(of: day.person)
            members["pendingManualEntryRequests"] = []
            members["selfieReminders"] = []
        }
        return .object(members)
    }

    private func visit(_ visit: DemoDay.Visit, index: Int, of day: DemoDay, dayID: String, includesRequest: Bool) -> JSONValue {
        var members: [String: JSONValue] = [
            "_id": .string("\(dayID)-visit-\(index + 1)"),
            "checkIn": Self.date(visit.checkIn),
            "checkOut": visit.checkOut.map(Self.date) ?? .null,
            "autoCheckedOut": .bool(visit.isAutoCheckedOut),
            "manualCheckIn": false,
            "manualCheckOut": false,
        ]
        if let site = day.person.site {
            members["checkInLocation"] = place(at: site, nudge: index)
            if visit.checkOut != nil, !visit.isAutoCheckedOut {
                members["checkOutLocation"] = place(at: site, nudge: index + 2)
            }
        }
        if index == 0, let late = day.lateArrival {
            members["checkInApprovalStatus"] = late.outcome.map { JSONValue.int($0.rawValue) } ?? .null
            if includesRequest {
                members["checkInApprovalRequest"] = [
                    "_id": .string("\(dayID)-late-arrival"),
                    "type": 1,
                    "siteStatus": .int(late.siteStatus.rawValue),
                    "companyStatus": .int(late.companyStatus.rawValue),
                ]
            }
        }
        return .object(members)
    }

    /// Where a punch was made: a few metres from the site's point, with the address the
    /// phone found there.
    private func place(at site: DemoSite, nudge: Int) -> JSONValue {
        let shift = Double(nudge % 3) * 0.00007
        return [
            "address": [
                "fullAddress": .string(site.placeAddress.fullAddress),
                "street": .string(site.street),
                "city": .string(site.city),
                "state": .string(site.governorate),
                "country": "Kuwait",
            ],
            "location": Self.point(latitude: site.latitude + shift, longitude: site.longitude - shift),
        ]
    }

    /// The people whose attendance the signed-in manager sees, for one workforce.
    func supervisedPeople(workforce: Workforce?) -> [DemoPerson] {
        switch scenario.account {
        case .siteSupervisor:
            return DemoCompany.employees.filter { person in
                guard let site = person.site else { return false }
                return DemoCompany.supervisedSites.contains(site)
            }
        case .company, .companyStaff, .guard:
            switch workforce {
            case .employees: return DemoCompany.employees
            case .siteSupervisors: return DemoCompany.siteSupervisors
            case nil: return DemoCompany.fieldStaff
            }
        }
    }

    // MARK: Dashboard

    /// `GET /dashboard/get-dashboard`.
    func dashboard(for account: DemoScenario.Account) -> JSONValue {
        if account == .siteSupervisor {
            let employees = supervisedPeople(workforce: .employees)
            return ["guard": ["totalGuards": .int(employees.count), "todayGuards": 0, "activeGuards": .int(employees.count)]]
        }
        return [
            "sites": [
                "totalSites": .int(DemoSite.all.count),
                "todaySites": 0,
                "totalSiteSupervisors": .int(DemoCompany.siteSupervisors.count),
            ],
            "guard": [
                "totalGuards": .int(DemoCompany.employees.count),
                "todayGuards": 2,
                "activeGuards": .int(DemoCompany.employees.count),
            ],
            "visitors": ["totalVisitors": 37],
            "isCeoAssigned": true,
        ]
    }

    /// `GET /dashboard/today-attendance-summary`: today's attendance and what waits for
    /// the user, which the menus show as badges.
    func todaySummary(for account: DemoScenario.Account) -> JSONValue {
        if account == .siteSupervisor {
            return [
                "onTime": 4, "late": 1, "notIn": 1, "onLeave": 1, "onDuty": 5,
                "pendingApprovals": 1, "pendingLeaveRequests": 1, "pendingManualEntries": 0,
                "pendingEmployeeComplaints": 1, "pendingGuardIncidentReports": 1,
                "pendingSiteSupervisorIncidentReports": 0, "pendingEmployeeTasks": 2,
            ]
        }
        return [
            "onTime": 9, "late": 1, "notIn": 2, "onLeave": 1, "onDuty": 10,
            "pendingApprovals": 2, "pendingApprovalsSiteSupervisors": 0,
            "pendingLeaveRequests": 1, "pendingLeaveRequestsSiteSupervisors": 0,
            "pendingManualEntries": 1, "pendingManualEntriesSiteSupervisors": 0,
            "pendingProfileRequests": 1,
            "pendingEmployeeComplaints": 1, "pendingSiteManagementComplaints": 0, "pendingSiteSupervisorComplaints": 0,
            "pendingEmployeeSupportTickets": 0, "pendingSiteManagementSupportTickets": 0,
            "pendingSiteSupervisorSupportTickets": 0,
            "pendingPenalties": 0, "pendingMissedSelfieActions": 1,
            "pendingAccountDeleteRequestsEmployee": 0, "pendingAccountDeleteRequestsSiteManagement": 0,
            "pendingAccountDeleteRequestsSiteSupervisor": 0, "pendingAccountDeleteRequestsCompanyRole": 0,
            "pendingSiteManagementIncidentReports": 0, "pendingSiteSupervisorIncidentReports": 1,
            "pendingGuardIncidentReports": 1,
            "pendingSiteTasks": 0, "pendingEmployeeTasks": 2,
        ]
    }

    // MARK: Directory

    /// `GET /site/site-list`: every site the user may choose in a filter.
    func directorySites() -> [JSONValue] {
        let sites = scenario.account == .siteSupervisor ? DemoCompany.supervisedSites : DemoSite.all
        return sites.map { site in ["_id": .string(site.id), "name": .string(site.name)] }
    }

    /// `GET /gaurd/guard-list`: every employee the user may choose in a filter.
    func directoryEmployees() -> [JSONValue] {
        supervisedPeople(workforce: .employees).map { person in
            var members: [String: JSONValue] = [
                "_id": .string(person.id),
                "name": .string(person.name),
                "email": .string(person.email),
            ]
            if let site = person.site {
                members["guard"] = ["siteId": .string(site.id)]
            }
            return .object(members)
        }
    }

    // MARK: Employees, sites and site supervisors

    /// `GET /gaurd/get-guard`: an employee's whole record, with the employee details the
    /// profile carries and the populated type and site.
    func employeeRecord(of person: DemoPerson) -> JSONValue {
        var members: [String: JSONValue] = [
            "_id": .string(person.id),
            "name": .string(person.name),
            "email": .string(person.email),
            "mobile": .string(person.mobile),
            "profileImage": .null,
            "isActive": 1,
            "guard": employeeDetails(of: person),
            "guardType": ["_id": "demo-employee-type-guard", "title": "Security Guard", "isActive": 1],
            "guardDocuments": [],
            "createdAt": Self.date(calendar.startOfDay(-410)),
        ]
        if let site = person.site {
            members["siteDetails"] = ["_id": .string(site.id), "name": .string(site.name)]
        }
        return .object(members)
    }

    /// `GET /site/get-site`: a site's record, with its check-in code unless the server
    /// leaves it out for the viewer.
    func siteRecord(_ site: DemoSite, includesQRCode: Bool) -> JSONValue {
        var members = self.site(site).objectValue ?? [:]
        members["isActive"] = 1
        members["createdAt"] = Self.date(calendar.startOfDay(-600))
        if includesQRCode {
            members["qrKey"] = .string("\(site.id).demo-signature")
            members["qrGeneratedAt"] = Self.date(calendar.startOfDay(-90))
        }
        return .object(members)
    }

    /// `POST /site/regenerate-qr`. The request body names the site but is encrypted and
    /// never read here, so the new key names no site. It differs from the stored key, so
    /// the screen draws a new code.
    var regeneratedQRCode: JSONValue {
        let stamp = Int(calendar.now.timeIntervalSince1970)
        return ["qrKey": .string("demo-regenerated.demo-signature-\(stamp)"), "generatedAt": Self.date(calendar.now)]
    }

    /// The sites a site supervisor looks after: the signed-in supervisor's two, or the
    /// supervisor's own site.
    private func sites(supervisedBy person: DemoPerson) -> [DemoSite] {
        if person == DemoCompany.supervisor { return DemoCompany.supervisedSites }
        return person.site.map { [$0] } ?? []
    }

    private func supervisedSiteRows(of person: DemoPerson) -> JSONValue {
        .array(sites(supervisedBy: person).map { site -> JSONValue in
            ["_id": .string(site.id), "name": .string(site.name), "isActive": 1]
        })
    }

    /// `GET /site-supervisor/list`, narrowed by the search and the status as the server
    /// does. Every sample supervisor is active.
    func siteSupervisorRows(search: String?, activeStatus: Int?) -> [JSONValue] {
        let text = search?.trimmingCharacters(in: .whitespaces).lowercased() ?? ""
        guard activeStatus == nil || activeStatus == 1 else { return [] }
        return DemoCompany.siteSupervisors
            .filter { text.isEmpty || $0.name.lowercased().contains(text) || $0.email.contains(text) }
            .map { person -> JSONValue in
                [
                    "_id": .string(person.id),
                    "name": .string(person.name),
                    "email": .string(person.email),
                    "mobile": .string(person.mobile),
                    "profileImage": .null,
                    "isActive": 1,
                    "supervisorNumber": .string(person.employeeNumber ?? ""),
                    "joinDate": Self.date(calendar.startOfDay(-520)),
                    "createdAt": Self.date(calendar.startOfDay(-520)),
                    "sites": supervisedSiteRows(of: person),
                ]
            }
    }

    /// `GET /site-supervisor/get`: a site supervisor's whole record.
    func siteSupervisorRecord(of person: DemoPerson) -> JSONValue {
        let supervised = sites(supervisedBy: person)
        return [
            "_id": .string(person.id),
            "name": .string(person.name),
            "email": .string(person.email),
            "mobile": .string(person.mobile),
            "profileImage": .null,
            "isActive": 1,
            "supervisor": [
                "supervisorNumber": .string(person.employeeNumber ?? ""),
                "gender": "male",
                "dateOfBirth": Self.date(calendar.startOfDay(-13_900)),
                "joinDate": Self.date(calendar.startOfDay(-520)),
                "presentAddress": ["fullAddress": "Block 4, Street 22, Building 9, Salmiya, Kuwait"],
                "isPresentSameAsPermanent": false,
                "qualification": "Diploma in security management",
                "experience": 11,
                // 0 is Sunday on the server, 1 here.
                "weekOffDays": [.int(person.weekOffDay - 1)],
                "siteManagementIds": .array(supervised.map { .string($0.id) }),
            ],
            "sites": supervisedSiteRows(of: person),
            "documents": [],
            "createdAt": Self.date(calendar.startOfDay(-520)),
        ]
    }

    // MARK: Chat

    /// The first page of the chat inbox (`chatInbox`), which the server sends over the
    /// socket: a few conversations of the signed-in person, newest first, some unread.
    func chatInbox(for account: DemoScenario.Account) -> JSONValue {
        let rows = chatThreads(for: account)
        let unread = rows.reduce(0) { total, row in total + (row["unreadCount"]?.intValue ?? 0) }
        return [
            "data": .array(rows),
            "meta": ["page": 1, "limit": 20, "total": .int(rows.count), "unreadTotal": .int(unread)],
        ]
    }

    private func chatThreads(for account: DemoScenario.Account) -> [JSONValue] {
        let me = DemoCompany.person(for: account)
        let owner = DemoCompany.owner
        let supervisor = DemoCompany.supervisor
        let patrolDone = say("Car park patrol done, all clear.", "انتهت دورية موقف السيارات، والوضع آمن.")
        let nightCovered = say("The Shuwaikh Port night shift is fully covered.", "مناوبة ميناء الشويخ الليلية مغطاة بالكامل.")
        let schedulesOut = say("Next month's schedules are published.", "تم نشر جداول الشهر القادم.")
        switch account {
        case .guard:
            return [
                directChat(me, with: supervisor, from: supervisor, minutesAgo: 18, unread: 2,
                           say("Please cover the Gate 2 desk until 14:00 today.", "يرجى تغطية مكتب البوابة 2 حتى الساعة 14:00 اليوم.")),
                groupChat(.hamraTower, viewer: me, from: person("ramesh"), minutesAgo: 75, unread: 1, patrolDone),
                directChat(me, with: owner, from: me, minutesAgo: 2 * 24 * 60 + 35, unread: 0,
                           say("Thank you, I will collect my new ID card on Sunday.", "شكرًا، سأستلم بطاقتي الجديدة يوم الأحد.")),
            ]
        case .siteSupervisor:
            return [
                directChat(me, with: DemoCompany.securityGuard, from: DemoCompany.securityGuard, minutesAgo: 12, unread: 1,
                           say("On my way to the Gate 2 desk now.", "أنا في طريقي إلى مكتب البوابة 2 الآن.")),
                groupChat(.hamraTower, viewer: me, from: person("ramesh"), minutesAgo: 75, unread: 0, patrolDone),
                directChat(me, with: owner, from: owner, minutesAgo: 180, unread: 1,
                           say("Please send me the Avenues Mall incident report by tonight.", "يرجى إرسال تقرير حادثة الأفنيوز إليّ قبل الليلة.")),
            ]
        case .company:
            return [
                directChat(me, with: supervisor, from: supervisor, minutesAgo: 40, unread: 1,
                           say("The Avenues Mall incident report is ready for you.", "تقرير حادثة الأفنيوز جاهز لك.")),
                groupChat(.supervisors, viewer: me, from: person("saad"), minutesAgo: 300, unread: 2, nightCovered),
                directChat(me, with: person("faisal"), from: me, minutesAgo: 26 * 60, unread: 0,
                           say("Thank you, keep me posted on the water leak.", "شكرًا، أبقني على اطلاع بشأن تسرب المياه.")),
                directChat(me, with: DemoCompany.staff, from: DemoCompany.staff, minutesAgo: 2 * 24 * 60, unread: 0, schedulesOut),
            ]
        case .companyStaff:
            return [
                directChat(me, with: owner, from: owner, minutesAgo: 30, unread: 1,
                           say("Please check the open leave requests before noon.", "يرجى مراجعة طلبات الإجازة المفتوحة قبل الظهر.")),
                groupChat(.supervisors, viewer: me, from: person("saad"), minutesAgo: 300, unread: 2, nightCovered),
                directChat(me, with: supervisor, from: me, minutesAgo: 24 * 60, unread: 0, schedulesOut),
            ]
        }
    }

    /// Chat text in the scenario's language: Arabic for an Arabic run, English otherwise,
    /// which is how the people of the sample company write to each other.
    private func say(_ english: String, _ arabic: String) -> String {
        scenario.language == .arabic ? arabic : english
    }

    private func chatContact(_ person: DemoPerson) -> JSONValue {
        [
            "_id": .string(person.id),
            "name": .string(person.name),
            "email": .string(person.email),
            "mobile": .string(person.mobile),
            "profileImage": .null,
            "userType": .int(person.accountType.serverValue ?? 0),
        ]
    }

    private func chatMessage(in commonID: String, from sender: DemoPerson, to recipient: DemoPerson?, text: String, minutesAgo: Int) -> JSONValue {
        var members: [String: JSONValue] = [
            "_id": .string("demo-message-\(commonID)"),
            "from": .string(sender.id),
            "commonId": .string(commonID),
            "fromName": .string(sender.name),
            "messageData": ["msg": .string(text), "msgType": .int(ChatMessageType.text.rawValue)],
            "createdAt": ago(minutes: minutesAgo),
        ]
        if let recipient {
            members["to"] = .string(recipient.id)
        }
        return .object(members)
    }

    /// A one-to-one conversation of `viewer` with `peer`, whose last message `sender` wrote.
    private func directChat(
        _ viewer: DemoPerson,
        with peer: DemoPerson,
        from sender: DemoPerson,
        minutesAgo: Int,
        unread: Int,
        _ text: String
    ) -> JSONValue {
        let commonID = "demo-chat-" + [viewer.key, peer.key].sorted().joined(separator: "-")
        return [
            "commonId": .string(commonID),
            "conversationType": "direct",
            "unreadCount": .int(unread),
            "peer": chatContact(peer),
            "lastMessage": chatMessage(in: commonID, from: sender, to: sender == viewer ? peer : viewer, text: text, minutesAgo: minutesAgo),
            "updatedAt": ago(minutes: minutesAgo),
        ]
    }

    private func groupChat(
        _ group: DemoChatGroup,
        viewer: DemoPerson,
        from sender: DemoPerson,
        minutesAgo: Int,
        unread: Int,
        _ text: String
    ) -> JSONValue {
        let commonID = "group_demo-\(group.key)"
        return [
            "commonId": .string(commonID),
            "conversationType": "group",
            "unreadCount": .int(unread),
            "group": [
                "_id": .string("demo-group-\(group.key)"),
                "name": .string(say(group.name, group.arabicName)),
                "createdBy": .string(group.creator.id),
                "companyId": .string(DemoCompany.owner.id),
                "commonId": .string(commonID),
                "memberCount": .int(group.memberCount),
            ],
            "isGroupAdmin": .bool(group.creator == viewer),
            "lastMessage": chatMessage(in: commonID, from: sender, to: nil, text: text, minutesAgo: minutesAgo),
            "updatedAt": ago(minutes: minutesAgo),
        ]
    }

    // MARK: Notifications

    /// The bell's number: the unread entries of the account's list.
    func unreadCount(for account: DemoScenario.Account) -> Int {
        notifications(for: account).filter { $0["isRead"]?.boolValue == false }.count
    }

    /// `GET /notification/list`, newest first.
    func notifications(for account: DemoScenario.Account) -> [JSONValue] {
        switch account {
        case .guard: return guardNotifications
        case .siteSupervisor: return supervisorNotifications
        case .company, .companyStaff: return companyNotifications
        }
    }

    private func notification(
        _ id: String,
        _ kind: NotificationKind,
        minutesAgo: Int,
        isRead: Bool,
        from sender: DemoPerson?,
        _ extra: [String: JSONValue] = [:]
    ) -> JSONValue {
        var members: [String: JSONValue] = [
            "_id": .string("demo-notification-\(id)"),
            "notificationType": .int(kind.rawValue),
            "isRead": .bool(isRead),
            "createdAt": ago(minutes: minutesAgo),
        ]
        if let sender {
            members["sender"] = summary(of: sender)
            members["senderType"] = .int(sender.accountType.serverValue ?? 0)
        }
        for (key, value) in extra {
            members[key] = value
        }
        return .object(members)
    }

    private func person(_ key: String) -> DemoPerson {
        DemoCompany.person(key: key) ?? DemoCompany.securityGuard
    }

    private var nextMonthSchedule: JSONValue {
        let first = calendar.firstDayOfMonth(monthsBack: -1)
        let following = calendar.firstDayOfMonth(monthsBack: -2)
        return [
            "fromDate": Self.date(calendar.startOfDay(first)),
            "toDate": Self.date(calendar.startOfDay(following - 1)),
        ]
    }

    private var uniformInspection: JSONValue {
        [
            "en": [
                "title": "Uniform inspection tomorrow",
                "description": "All guards at Al Hamra Tower: uniform and ID card inspection at 05:45, before the shift briefing.",
            ],
            "ar": [
                "title": "تفتيش الزي الرسمي غدًا",
                "description": "جميع الحراس في برج الحمراء: تفتيش الزي الرسمي وبطاقة العمل الساعة 05:45 قبل اجتماع بداية المناوبة.",
            ],
        ]
    }

    private var maintenanceNotice: JSONValue {
        [
            "en": [
                "title": "Planned maintenance on Friday",
                "description": "MAHAM will be unavailable on Friday from 02:00 to 03:00 Kuwait time while the servers are upgraded.",
            ],
            "ar": [
                "title": "صيانة مجدولة يوم الجمعة",
                "description": "لن يكون تطبيق MAHAM متاحًا يوم الجمعة من الساعة 02:00 إلى 03:00 بتوقيت الكويت أثناء تحديث الخوادم.",
            ],
        ]
    }

    private var guardNotifications: [JSONValue] {
        let owner = DemoCompany.owner
        let supervisor = DemoCompany.supervisor
        let taskDay = calendar.moment(day: -4, minutes: 6 * 60)
        return [
            notification("g1", .sendNotification, minutesAgo: 25, isRead: false, from: owner, [
                "contents": uniformInspection,
            ]),
            notification("g2", .schedulingCreated, minutesAgo: 190, isRead: false, from: owner, [
                "schedulings": nextMonthSchedule,
            ]),
            notification("g3", .attendanceApprovalGranted, minutesAgo: 26 * 60, isRead: false, from: supervisor, [
                "attendanceApproval": ["type": 1],
            ]),
            notification("g4", .approveLeave, minutesAgo: 3 * 24 * 60 + 80, isRead: true, from: owner, [
                "leaves": [
                    "_id": "demo-leave-ahmed",
                    "userId": .string(DemoCompany.securityGuard.id),
                    "totalDays": 1,
                    "approvedBy": ["_id": .string(owner.id), "name": .string(owner.name)],
                ],
            ]),
            notification("g5", .taskSchedule, minutesAgo: 4 * 24 * 60 + 30, isRead: true, from: supervisor, [
                "scheduledTask": [
                    "_id": "demo-scheduled-task-1",
                    "startDate": Self.date(taskDay),
                    "status": 1,
                    "task": [
                        "_id": "demo-task-1",
                        "title": "Basement fire exit check",
                        "description": "Levels B1 to B3",
                    ],
                ],
            ]),
            notification("g6", .complainStatusUpdate, minutesAgo: 9 * 24 * 60, isRead: true, from: supervisor, [
                "complainStatus": 2,
                "complains": ["_id": "demo-complaint-1", "subject": "Broken barrier arm at the car park exit"],
            ]),
            notification("g7", .profileUpdateApproved, minutesAgo: 15 * 24 * 60, isRead: true, from: owner),
        ]
    }

    private var supervisorNotifications: [JSONValue] {
        let bilal = person("bilal")
        let ramesh = person("ramesh")
        return [
            notification("s1", .attendanceApprovalRequest, minutesAgo: 48, isRead: false, from: bilal, [
                "attendanceApproval": ["type": 1],
            ]),
            notification("s2", .leaveApplied, minutesAgo: 130, isRead: false, from: ramesh, [
                "leaves": [
                    "_id": "demo-leave-ramesh",
                    "userId": .string(ramesh.id),
                    "totalDays": 2,
                    "guard": ["_id": .string(ramesh.id), "name": .string(ramesh.name)],
                ],
            ]),
            notification("s3", .incidentReportCreated, minutesAgo: 250, isRead: false, from: person("joseph"), [
                "incidentReportDetails": ["_id": "demo-incident-2", "subject": "Unattended bag near Gate 3 entrance"],
            ]),
            notification("s4", .schedulingCreated, minutesAgo: 26 * 60, isRead: true, from: DemoCompany.owner, [
                "schedulings": nextMonthSchedule,
            ]),
            notification("s5", .sendNotification, minutesAgo: 6 * 24 * 60, isRead: true, from: DemoCompany.owner, [
                "contents": maintenanceNotice,
            ]),
        ]
    }

    private var companyNotifications: [JSONValue] {
        let ramesh = person("ramesh")
        return [
            notification("c1", .leaveApplied, minutesAgo: 12, isRead: false, from: ramesh, [
                "leaves": [
                    "_id": "demo-leave-ramesh",
                    "userId": .string(ramesh.id),
                    "totalDays": 2,
                    "guard": ["_id": .string(ramesh.id), "name": .string(ramesh.name)],
                ],
            ]),
            notification("c2", .attendanceApprovalRequest, minutesAgo: 48, isRead: false, from: person("bilal"), [
                "attendanceApproval": ["type": 1],
            ]),
            notification("c3", .incidentReportCreated, minutesAgo: 130, isRead: false, from: person("faisal"), [
                "incidentReportDetails": ["_id": "demo-incident-1", "subject": "Water leak near the Marina Mall loading bay"],
            ]),
            notification("c4", .complain, minutesAgo: 300, isRead: false, from: person("joseph"), [
                "complains": ["_id": "demo-complaint-2", "subject": "Air conditioning not working in the guard room"],
            ]),
            notification("c5", .manualEntryRequest, minutesAgo: 27 * 60, isRead: true, from: DemoCompany.supervisor),
            notification("c6", .profileUpdateRequested, minutesAgo: 2 * 24 * 60 + 40, isRead: true, from: person("rafiq")),
            notification("c7", .sendNotification, minutesAgo: 8 * 24 * 60, isRead: true, from: nil, [
                "senderType": 1,
                "contents": maintenanceNotice,
            ]),
        ]
    }

    // MARK: Legal pages

    /// `GET /cms/get-cms`: the company's legal page in the language asked for.
    func legalDocument(type: Int, languageCode: String) -> JSONValue {
        let arabic = languageCode == "ar"
        let title: String
        switch LegalDocumentType(rawValue: type) {
        case .termsAndConditions: title = arabic ? "الشروط والأحكام" : "Terms and Conditions"
        case .endUserLicense: title = arabic ? "اتفاقية ترخيص المستخدم النهائي" : "End User License Agreement"
        case .privacyPolicy, nil: title = arabic ? "سياسة الخصوصية" : "Privacy Policy"
        }
        let body = arabic
            ? "<p>تستخدم شركة \(DemoCompany.name) تطبيق مهام لتسجيل الحضور والانصراف وإدارة المناوبات. "
                + "نجمع موقعك وصورتك عند تسجيل الحضور فقط، ونحتفظ بها طوال مدة عملك وفق قوانين العمل في دولة الكويت.</p>"
            : "<p>\(DemoCompany.name) uses MAHAM to record attendance and manage shifts. "
                + "Your location and photo are collected only when you check in or out, and are kept for as long as you "
                + "work with us, in line with the labour law of the State of Kuwait.</p>"
        return ["description": .string("<h2>\(title)</h2>\(body)")]
    }
}

/// A chat group of the sample company.
private struct DemoChatGroup {
    let key: String
    let name: String
    let arabicName: String
    let creator: DemoPerson
    let memberCount: Int

    /// The signed-in supervisor's group for the guards of Al Hamra Tower.
    static let hamraTower = DemoChatGroup(
        key: "al-hamra-tower", name: "Al Hamra Tower team", arabicName: "فريق برج الحمراء",
        creator: DemoCompany.supervisor, memberCount: 4
    )
    /// The owner's group for the office and the site supervisors.
    static let supervisors = DemoChatGroup(
        key: "site-supervisors", name: "Site supervisors", arabicName: "مشرفو المواقع",
        creator: DemoCompany.owner, memberCount: 5
    )
}
#endif
