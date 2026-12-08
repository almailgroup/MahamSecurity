import Foundation
import MahamCore

/// A screen pushed on top of a bottom bar destination. Routes are values: a case carries
/// the typed arguments its screen needs, and the views map each case to a screen.
///
/// Every screen the profile menu and the settings menu lead to has its case here, so the
/// menus are complete before their features are. A feature that is not built yet shows the
/// shared "not available" screen; building it means giving its case a real screen in
/// `FeatureScreens.swift`, and adding cases for the screens it pushes itself.
///
/// The path in each comment is the Flutter route the case stands for.
public enum Route: Sendable, Hashable {
    // MARK: Opened by the shell

    /// The profile menu (`/home/profile`).
    case profileMenu
    /// The notification list, opened from the bell on Home (`/home/notification-screen`).
    case notifications
    /// The SOS screen (`/home/sos-screen`, `/home/profile/sos-screen`).
    case sos

    // MARK: Opened from Home

    /// Scanning the site's QR code to check in or out (`/home/qr-scan`). `AttendanceFlow`
    /// opens it once the user has confirmed.
    case attendanceScan
    /// The selfie a guard takes after the scan (`/home/selfie-verification` without an
    /// extra). The selfie asked for by a notification is `selfieVerification`.
    case attendanceSelfie
    /// The user's own attendance (`/home/attendance-info`), opened on one day's record or,
    /// without an id, on the current one.
    case attendanceDetails(attendanceID: String?)
    /// One assignment in full (`/home/shift-details`).
    case shiftDetails(AssignedShift)
    /// One SOS alert (`/home/alert-details`).
    case sosAlertDetails(id: String)
    /// The availability list for site supervisors
    /// (`/home/employee-availability?workforce=siteSupervisor`). `employeeAvailability` is
    /// the same list for employees.
    case siteSupervisorAvailability

    // MARK: Opened from a notification

    /// The tasks assigned to the user (`/home/notification-screen/assign-task-list`).
    case assignedTasks
    /// `/home/notification-screen/task-list/task-details`
    case taskDetails(id: String)
    /// `/home/notification-screen/leave/leave-details`
    case leaveDetails(id: String)
    /// The user's own shifts (`/home/notification-screen/shift-list`).
    case ownShifts
    /// `/home/notification-screen/ticket-list/ticket-conversation`
    case supportTicketConversation(SupportTicketArguments)
    /// The tickets of one kind of requester (`.../ticket-list/list`), from a notification
    /// or from the support screen's categories.
    case supportTicketList(SupportTicketListArguments)
    /// A chat message's conversation (`/home/chat?commonId=…&senderId=…`).
    case chatConversation(ChatOpenArguments)
    /// `/home/notification-screen/complaint/complaint-details`
    case complaintDetails(id: String)
    /// Taking the selfie an attendance or a reminder asks for
    /// (`/home/notification-screen/selfie-verification`).
    case selfieVerification(SelfieVerificationArguments?)
    /// `/home/notification-screen/profile-update-request-details`. The id is empty when
    /// the notification named none.
    case profileUpdateRequestDetails(requestID: String)
    /// `/home/notification-screen/incident-reports/incident-report-details`
    case incidentReportDetails(id: String)
    /// `/home/notification-screen/delivery/delivery-details`
    case deliveryDetails(id: String)
    /// `/home/notification-screen/guard-details`
    case employeeDetails(id: String)

    // MARK: Profile menu

    /// `/home/profile/edit-profile`
    case editProfile
    /// `/home/profile/create-guard-type-list-view`
    case employeeTypes
    /// `/home/profile/guard-list`
    case employees
    /// The employees of one site, opened from the site's own screen (`/home/guard-list`
    /// with the site as its extra).
    case siteEmployees(SiteOption)
    /// One employee from the list, shown at once and fetched again behind it
    /// (`.../guard-list/guard-details` with the record as its extra).
    case employee(Employee)
    /// Adding an employee, or changing one (`.../guard-list/guard-entry`).
    case employeeForm(EmployeeFormArguments)
    /// An employee's payroll history (`.../guard-details/payroll-guard-detail`).
    case employeePayrollHistory(employeeID: String)
    /// Setting the password of another account of the company after the two-factor check
    /// (`.../change-password` with the user's id and name).
    case accountPasswordReset(AccountPasswordResetArguments)
    /// `/home/profile/create-site-list`
    case sites
    /// One site from the list, with its QR code and the site's own lists
    /// (`.../create-site-list/site-detail` with the row as its extra).
    case siteDetails(Site)
    /// Adding a site, or changing one from the list's row (`.../create-site-list/add-site`).
    case siteForm(SiteFormArguments)
    /// The notes written at one site, opened from the site's own screen
    /// (`/home/profile/employee-notes` with the site as its extra).
    case siteNotes(SiteOption)
    /// The attendance at one site, opened from the site's own screen
    /// (`/home/profile/attendance` with the site as its extra).
    case siteAttendance(SiteOption)
    /// The shifts of one site, opened from the site's own screen (`/home/shifting-list`
    /// with the site as its extra).
    case siteShiftings(SiteOption)
    /// The schedules of one site, opened from the site's own screen (`/home/schedule-list`
    /// with the site as its extra).
    case siteSchedules(SiteOption)
    /// `/home/profile/site-supervisor-list`
    case siteSupervisors
    /// One site supervisor's record (`.../site-supervisor-list/details` with the id).
    case siteSupervisorDetails(id: String)
    /// Adding a site supervisor, or changing one (`.../site-supervisor-list/add`).
    case siteSupervisorForm(SiteSupervisorFormArguments)
    /// `/home/profile/shifting-list`
    case shiftings
    /// Adding a shift, or changing one from the list's row (`.../shifting-list/create-shifting`).
    case shiftingForm(ShiftingFormArguments)
    /// `/home/profile/instruction`
    case instructions
    /// Adding an instruction, or changing one from the list's row (`.../instruction/instruction-entry`).
    case instructionForm(InstructionFormArguments)
    /// `/home/profile/schedule-list`
    case schedules
    /// Adding a schedule, or changing one from the list's row (`.../schedule-list/assign-guard`).
    case scheduleForm(ScheduleFormArguments)
    /// `/home/profile/employee-availability`
    case employeeAvailability
    /// `/home/profile/leave-policy`
    case leavePolicies
    /// "Leave Policy Details" (`/home/profile/leave-policy/details`).
    case leavePolicyDetails(CompanyLeavePolicy)
    /// "Add Leave Policy" (`/home/profile/leave-policy/add-leave-policy`).
    case leavePolicyForm
    /// `/home/profile/leave`
    case leaves
    /// A list opened from a count ("Leave 3", on Home or in a menu): it starts on what
    /// waits for the viewer, under a "Pending" filter that "Clear" removes.
    case pendingList(PendingList)
    /// The company's leaves at one site, opened from the site's own screen
    /// (`/home/profile/leave` with the site as its extra).
    case siteLeaves(SiteOption)
    /// Applying for leave, or changing one (`.../leave/apply-leave`).
    case leaveForm(LeaveFormArguments)
    /// The user's own balances and leave history (`.../leave/leave-balance`).
    case leaveBalances
    /// `/home/profile/company-payroll`
    case companyPayroll
    /// Changing one person's wages and bank details (`.../company-payroll/add-payroll`).
    case payrollSettingForm(PayrollSetting)
    /// One person's payslips, month by month (`.../company-payroll/release-salary`).
    case payrollPayslips(PayrollPayslipArguments)
    /// The payroll month dashboard of one workforce (`.../company-payroll/manage-payslips`).
    case managePayslips(Workforce)
    /// Releasing and emailing a month's payslips (`.../manage-payslips/process-payroll`).
    case processPayroll(PayrollMonth)
    /// Every person's salary of a month (`.../manage-payslips/review-all-employees`).
    case monthlySalarySummary(PayrollMonth)
    /// The bank details of a month's people (`.../manage-payslips/bank-bonus-overtime`).
    case payrollBankDetails(PayrollMonth)
    /// The bonuses of a month's people (`.../manage-payslips/bank-bonus-overtime`).
    case payrollBonuses(PayrollMonth)
    /// The leave of a payroll month (`.../manage-payslips/leave-summary`).
    case payrollLeaveSummary(PayrollMonth)
    /// The penalties and pending requests of a payroll month (`.../manage-payslips/penalty-list`).
    case payrollPenalties(PayrollMonth)
    /// `/home/profile/payslips`
    case payslips
    /// One month's payslip (`/home/profile/payslips/payroll-details`).
    case payslipDetails(PayslipPeriod)
    /// `/home/profile/attendance-hub`: the menu calls it "Penalties".
    case penalties
    /// One penalty from the list, shown at once and fetched again behind it. The Flutter
    /// app pushes it without a route name.
    case penalty(Penalty)
    /// `/home/profile/penalty-options`
    case penaltyOptions
    /// Adding, changing or reading a penalty option (`.../penalty-options/add`).
    case penaltyOptionForm(PenaltyOptionFormArguments)
    /// `/home/profile/assets`
    case assets
    /// One asset from the list, shown at once and fetched again behind it
    /// (`.../assets/asset-details` with the record as its extra).
    case assetDetails(Asset)
    /// `/home/profile/asset-categories`
    case assetCategories
    /// `/home/profile/incident-reports`
    case incidentReports
    /// The incident reports of one site, opened from the site's own screen
    /// (`/home/profile/incident-reports` with the site as its extra).
    case siteIncidentReports(SiteOption)
    /// One report from the list, shown at once and fetched again behind it
    /// (`.../incident-reports/incident-report-details` with the record as its extra).
    case incidentReport(IncidentReport)
    /// Writing a report, or changing one. The Flutter app does this in a dialog over the
    /// list.
    case incidentReportForm(IncidentReport?)
    /// `/home/profile/delivery`
    case deliveries
    /// `/home/profile/delivery/types`
    case deliveryTypes
    /// `/home/profile/visitor-log`
    case visitorLog
    /// The visitor log of one site, opened from the site's own screen (`/home/visitor-log`
    /// with the site as its extra).
    case siteVisitorLog(SiteOption)
    /// One visitor in full (`.../visitor-log/visitor-detail`): the list's row or the scan's
    /// answer, completed behind it.
    case visitorDetails(Visitor)
    /// A guard registers a visitor or changes one (`.../visitor-log/visitor-entry`).
    case visitorForm(VisitorFormArguments)
    /// A guard scans a visitor's pass (`.../visitor-log/visitor-qr-scan`).
    case visitorScan
    /// One delivery from the list, shown at once and fetched again behind it
    /// (`.../delivery/delivery-details` with the record as its extra).
    case delivery(Delivery)
    /// `/home/profile/my-attendance`: a site supervisor's own attendance.
    case ownAttendance
    /// `/home/profile/attendance`
    case attendance
    /// The employees' attendance of today on one status, from a figure of the Home
    /// "Today" card.
    case todayAttendance(AttendanceListFilter)
    /// One day of one person in full (`/home/profile/attendance/view-attendance-info`).
    /// It opens on the list's record and fetches the day again behind it.
    case attendanceDay(DailyAttendance)
    /// Adding a visit to a day by hand, or changing its times
    /// (`.../view-attendance-info/create-manual-attendance`).
    case manualAttendance(ManualAttendanceArguments)
    /// Answering one late check-in or early check-out request from the day it belongs to.
    /// The Flutter app does this in dialogs over the day's screen.
    case attendanceApprovalDecision(AttendanceApprovalDecisionArguments)
    /// `/home/profile/attendance-approval`
    case attendanceApproval
    /// One late check-in or early check-out request in full. The Flutter app pushes it
    /// without a route name and shows the list's row while it fetches the request again.
    case attendanceApprovalDetails(AttendanceApproval)
    /// `/home/profile/manual-entry`
    case manualEntries
    /// The manual entry list opened on one person's requests, from the day they belong to
    /// (`/home/profile/manual-entry` with its extra).
    case manualEntryReview(ManualEntryListArguments)
    /// One manual entry request in full, pushed without a route name in the Flutter app.
    case manualEntryDetails(ManualEntryRequest)
    /// `/home/profile/missed-selfie-actions`
    case missedSelfieActions
    /// One requested selfie in full (`.../missed-selfie-actions/details`). The Flutter app
    /// shows the list's row and fetches only its history.
    case selfieRequestDetails(SelfieRequest)
    /// `/home/profile/peer-verifications`
    case peerVerifications
    /// One check in full, from the reviewers' list. The Flutter app pushes it without a
    /// route name and shows the list's row rather than fetching the check again.
    case peerVerificationDetails(PeerVerification)
    /// Assigning a check, assigning a failed one again, or assigning one for an employee
    /// chosen beforehand (Flutter `AssignPeerVerificationScreen`).
    case peerVerificationAssign(PeerVerificationAssignArguments)
    /// A guard's answer to a check assigned to them (Flutter `PeerVerificationCaptureScreen`).
    case peerVerificationCapture(PeerVerification)
    /// `/home/profile/task-list`
    case taskList
    /// The task list of one site, opened from the site's own screen (`/home/task-list`
    /// with the site as its extra).
    case siteTaskList(SiteOption)
    /// Adding a task, changing one, or adding one for the assignee of a day
    /// (`.../task-list/add-task`).
    case taskForm(TaskFormArguments)
    /// One of the user's own task days (`/employee-task-details`).
    case assignedTaskDay(TaskDay)
    /// The assignee's update of a day: status, note and files. The Flutter app pushes it
    /// without a route name.
    case updateTaskDay(TaskDay)
    /// The same form opened by the day's "Complete" button: on Complete, photo first.
    case completeTaskDay(TaskDay)
    /// `/home/profile/task-penalties`
    case taskPenalties
    /// `/home/profile/complaint`: a guard's own complaints; for the owner, company staff
    /// and site supervisors the kinds of complaint to choose from.
    case complaints
    /// `/home/profile/complaint/list`
    case complaintList(ComplaintListArguments)
    /// The complaints about one site, opened from the site's own screen
    /// (`/home/profile/complaint` with the site as its extra).
    case siteComplaints(SiteOption)
    /// One complaint from a list, shown at once and fetched again behind it
    /// (`.../complaint/complaint-details` with the record as its extra).
    case complaint(Complaint)
    /// Raising a complaint, or changing one that waits for review
    /// (`.../complaint/add-complaint`).
    case complaintForm(Complaint?)
    /// The assignee's status and answer (`.../complaint/update-complaint`).
    case complaintReply(Complaint)
    /// `/home/profile/alert-history`
    case sosAlertHistory
    /// `/home/profile/employee-notes`
    case employeeNotes
    /// `/home/profile/profile-update-requests`
    case profileUpdateRequests
    /// One request from the list, shown at once and fetched again behind it
    /// (`.../profile-update-requests/profile-update-request-details` with the record as its
    /// extra).
    case profileUpdateRequest(ProfileUpdateRequest)
    /// `/home/profile/account-delete-requests`. The company's menu opens it for one kind
    /// of requester; a site supervisor's opens it without one.
    case accountDeleteRequests(requester: AccountType?)
    /// `/home/news`: the company's news, to create and manage.
    case manageNews
    /// `/home/my-news`
    case myNews
    /// `/home/announcements`: the company's announcements, to create and manage.
    case manageAnnouncements
    /// `/home/my-announcements`
    case myAnnouncements
    /// Writing a news item or an announcement, or changing one (`/home/news/add-news`,
    /// `/home/announcements/add-announcement`).
    case bulletinForm(BulletinFormArguments)
    /// `/home/chat`
    case chat
    /// `/home/profile/role-permission`
    case rolePermission
    /// The company's roles (`.../role-permission/role-list`).
    case roleList
    /// Adding a role, or changing one from the list's row (`.../role-list/add-role`).
    case roleForm(RoleFormArguments)
    /// The company's staff accounts (`.../role-permission/supervisor-list`).
    case staffList
    /// Adding a staff account, or changing one from the list's row
    /// (`.../supervisor-list/add-supervisor`).
    case staffForm(StaffFormArguments)

    // MARK: Settings menu

    /// Turning two-factor authentication on (`/home/2fa-status`).
    case twoFactorStatus
    /// `/home/common-setting`
    case commonSetting
    /// `/home/attendance-grace-settings`
    case attendanceGraceSettings
    /// `/home/company-settings`
    case companySettings
    /// `/home/selfie-reminder-settings`
    case selfieReminderSettings
    /// `/home/holiday-setting`
    case holidaySetting
    /// "Add Holiday" (`/home/holiday-setting/add-holiday`).
    case holidayForm(HolidayFormArguments)
    /// `/home/send-notifications`
    case sendNotifications
    /// "Send Notification" (`/home/send-notifications/add-send-notification`).
    case sendNotificationForm
    /// `/home/send-emails`
    case sendEmails
    /// "Send Email" (`/home/send-emails/add-send-email`).
    case sendEmailForm
    /// `/home/policy`: the company's policies, to create and manage.
    case managePolicies
    /// Adding a policy, or editing the one given (`/home/policy/add-update-policy`).
    case policyForm(Policy?)
    /// `/home/my-policy`
    case myPolicy
    /// `/home/my-leave-policy`
    case myLeavePolicy
    /// `/home/language`
    case language
    /// `/home/change-password`
    case changePassword
    /// `/home/ticket-list`
    case supportTickets
    /// One ticket's conversation from a list, with what the list knows about the ticket
    /// (`.../ticket-list/list/ticket-conversation`).
    case supportTicket(SupportTicket)
    /// Raising a ticket (`.../ticket-list/list/create-ticket`).
    case supportTicketForm
    /// `/home/feedback`
    case feedback
    /// `/home/legal`
    case legal
    /// One legal page, to read (`/home/legal/legal-data-details`).
    case legalDocument(LegalDocumentType)
    /// The editor of one legal page (`/home/legal/add-legal-data`).
    case legalDocumentEditor(LegalDocumentType)
}

/// The ticket a conversation is opened for, as far as a notification names it (Flutter
/// `TicketConversationArgument`). Whether the viewer may write or close is decided by the
/// conversation screen, from the ticket itself.
public struct SupportTicketArguments: Sendable, Hashable {
    public let ticketID: String?
    public let subject: String?
    /// The server's ticket status number.
    public let status: Int?
    /// The account type of whoever raised the ticket, as the server's `userType`.
    public let requesterType: Int?

    public init(ticketID: String? = nil, subject: String? = nil, status: Int? = nil, requesterType: Int? = nil) {
        self.ticketID = ticketID
        self.subject = subject
        self.status = status
        self.requesterType = requesterType
    }
}

/// Which tickets a list shows (Flutter `SupportTicketListArgument`).
public struct SupportTicketListArguments: Sendable, Hashable {
    /// The creators' account type as the server's `userType`.
    public let filterUserType: Int?
    /// `own` or `assigned`, for a site supervisor's lists.
    public let listScope: String?
    /// The company's own tickets to the admin.
    public let adminTickets: Bool
    /// Opened from a count: the list starts on the tickets that wait for an answer.
    public let opensOnPending: Bool

    public init(filterUserType: Int? = nil, listScope: String? = nil, adminTickets: Bool = false, opensOnPending: Bool = false) {
        self.filterUserType = filterUserType
        self.listScope = listScope
        self.adminTickets = adminTickets
        self.opensOnPending = opensOnPending
    }

    /// The same list, opened on what waits when its count is above zero.
    public func onPending(when count: Int?) -> SupportTicketListArguments {
        SupportTicketListArguments(
            filterUserType: filterUserType,
            listScope: listScope,
            adminTickets: adminTickets,
            opensOnPending: (count ?? 0) > 0
        )
    }

    public var isOwnList: Bool { listScope == "own" }

    public var isAssignedList: Bool { listScope == "assigned" }
}

/// What the task form is opened for (Flutter `TaskResponseData` with a module type).
public enum TaskFormArguments: Sendable, Hashable {
    /// A new task for the workforce of the list's tab.
    case add(Workforce)
    case edit(TaskSummary)
    /// A new task for the assignee of a day of this task ("Add task" under a day).
    case extra(TaskSummary, person: TaskPerson?)
}

/// What the peer verification form is opened for (Flutter `AssignPeerVerificationArgs`).
public enum PeerVerificationAssignArguments: Sendable, Hashable {
    /// A new check: the site, the employee and the colleagues are chosen on the form.
    case new
    /// A failed check, with new colleagues and a new deadline.
    case again(PeerVerification)
    /// A new check for an employee chosen beforehand, from the employee list.
    case forEmployee(id: String, name: String?)
}

/// What the employee form is opened for (Flutter `GuardResponseData` with a module type).
public enum EmployeeFormArguments: Sendable, Hashable {
    case add
    /// The form loads the employee again, as the Flutter form does.
    case edit(employeeID: String)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}

/// What the site form is opened for (Flutter `AddSiteArgs`). A change starts from the
/// list's row, as the Flutter form does.
public enum SiteFormArguments: Sendable, Hashable {
    case add
    case edit(Site)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}

/// What the site supervisor form is opened for. A change loads the supervisor again.
public enum SiteSupervisorFormArguments: Sendable, Hashable {
    case add
    case edit(supervisorID: String)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}

/// Whose password is set (Flutter `GuardChangePasswordView` arguments).
public struct AccountPasswordResetArguments: Sendable, Hashable {
    public let userID: String
    public let name: String

    public init(userID: String, name: String) {
        self.userID = userID
        self.name = name
    }
}

/// What the leave form is opened for (Flutter `LeaveResponseData` with a module type).
public enum LeaveFormArguments: Sendable, Hashable {
    /// The signed-in guard or site supervisor applies for themselves.
    case applyOwn
    /// The company applies for one of the workforce; a site supervisor for an employee.
    case applyOnBehalf(Workforce)
    /// A change of a leave. The workforce says whose leave it is when the record does not:
    /// the list answers leave the person's account type out.
    case edit(LeaveRecord, workforce: Workforce)
}

/// What the visitor form is opened for (Flutter `AddVisitorArgs` with a module type).
public enum VisitorFormArguments: Sendable, Hashable {
    /// A new visitor at the site of the guard's running schedule.
    case add(siteID: String)
    /// A change of a visitor. Opened from the visitor's details, saving returns to the
    /// list, as the Flutter details screen closes after an edit. `checkOut` is the
    /// check-out the form starts with: the moment of a one-tap "Check-out" whose stored
    /// civil ID or passport cannot go to the server as it is.
    case edit(Visitor, fromDetails: Bool, checkOut: Date? = nil)
}

/// What the manual attendance form is opened for (Flutter `ViewAttendanceInfoArgs` with a
/// module type).
public struct ManualAttendanceArguments: Sendable, Hashable {
    public enum Purpose: Sendable, Hashable {
        /// A new visit on the day ("Add from day").
        case add
        /// The day's existing times ("From view info").
        case edit
    }

    public let day: DailyAttendance
    public let purpose: Purpose
    /// The visit whose times change; without one, the day's last visit.
    public let visit: AttendancePeriod?

    public init(day: DailyAttendance, purpose: Purpose, visit: AttendancePeriod? = nil) {
        self.day = day
        self.purpose = purpose
        self.visit = visit
    }
}

/// Which approval request is answered, and how.
public struct AttendanceApprovalDecisionArguments: Sendable, Hashable {
    public let requestID: String
    /// True to approve, false to reject.
    public let approves: Bool

    public init(requestID: String, approves: Bool) {
        self.requestID = requestID
        self.approves = approves
    }
}

/// What a selfie is taken for (Flutter `SelfieVerificationRouteExtra`).
public struct SelfieVerificationArguments: Sendable, Hashable {
    public let attendanceID: String?
    public let selfieReminderID: String?
    /// True when the reminder is the last one before the miss is reported.
    public let isWarning: Bool

    public init(attendanceID: String? = nil, selfieReminderID: String? = nil, isWarning: Bool = false) {
        self.attendanceID = attendanceID
        self.selfieReminderID = selfieReminderID
        self.isWarning = isWarning
    }
}

/// What the news or announcement form is opened for: the kind, and the item to change or
/// nil for a new one.
public struct BulletinFormArguments: Sendable, Hashable {
    public let kind: BulletinKind
    public let bulletin: Bulletin?

    public init(kind: BulletinKind, bulletin: Bulletin? = nil) {
        self.kind = kind
        self.bulletin = bulletin
    }

    public var isEditing: Bool {
        guard let id = bulletin?.id else { return false }
        return !id.isEmpty
    }
}

/// What the complaint list is opened for (Flutter `ComplaintListArgument`).
public struct ComplaintListArguments: Sendable, Hashable {
    /// Who raised the complaints. The raw value is the server's `complainType`.
    public typealias Subject = ComplaintKind

    /// Which complaints a site supervisor sees. The raw value is the server's `listScope`.
    public enum Scope: String, Sendable, Hashable, CaseIterable {
        /// The ones the supervisor raised.
        case own
        /// The ones assigned to the supervisor.
        case assigned
    }

    public let subject: Subject
    /// The account type of whoever raised the complaints (`creatorUserType`).
    public let creator: AccountType?
    public let scope: Scope?
    /// Opened from a count: the list starts on the pending complaints.
    public let opensOnPending: Bool

    public init(subject: Subject, creator: AccountType? = nil, scope: Scope? = nil, opensOnPending: Bool = false) {
        self.subject = subject
        self.creator = creator
        self.scope = scope
        self.opensOnPending = opensOnPending
    }

    /// The same list, opened on what waits when its count is above zero.
    public func onPending(when count: Int?) -> ComplaintListArguments {
        ComplaintListArguments(subject: subject, creator: creator, scope: scope, opensOnPending: (count ?? 0) > 0)
    }
}

/// A request list that a count opens on what waits ("Leave 3"). The manual entries,
/// complaints and support tickets carry the same wish in their own list arguments.
public enum PendingList: String, Sendable, Hashable, CaseIterable {
    case leaves
    case attendanceApproval
    case missedSelfieActions
    case profileUpdateRequests
    case incidentReports

    /// The same list as the menus open it without a count.
    public var plainRoute: Route {
        switch self {
        case .leaves: return .leaves
        case .attendanceApproval: return .attendanceApproval
        case .missedSelfieActions: return .missedSelfieActions
        case .profileUpdateRequests: return .profileUpdateRequests
        case .incidentReports: return .incidentReports
        }
    }

    /// The list on what waits when its count is above zero, else the plain list.
    public func route(count: Int?) -> Route {
        (count ?? 0) > 0 ? .pendingList(self) : plainRoute
    }
}

public extension Route {
    /// The manual entry list, on the pending requests when its count is above zero.
    static func manualEntryList(pendingCount count: Int?) -> Route {
        (count ?? 0) > 0 ? .manualEntryReview(ManualEntryListArguments(status: .pending)) : .manualEntries
    }
}

public extension Route {
    /// The navigation title of the route's screen while that screen is still the shared
    /// "not available" one. Nil where the Flutter screen has no fixed title.
    var title: LKey? {
        switch self {
        case .profileMenu, .notifications, .selfieVerification: return nil
        case .attendanceScan: return .qrScanTitle
        case .attendanceSelfie: return .selfieVerification
        case .attendanceDetails: return .attendanceInfo
        case .shiftDetails, .ownShifts: return .shift
        case .sosAlertDetails: return .sosAlertsTitle
        case .siteSupervisorAvailability: return .employeeAvailability
        case .assignedTasks: return .taskslogs
        case .taskDetails: return .taskDetails
        case .leaveDetails: return .leave
        case .supportTicketConversation, .supportTicketList, .supportTicket: return .support
        case .supportTicketForm: return .createNewTicket
        case .chatConversation: return .chat
        case .complaintDetails, .complaint: return .complaintDetails
        case .profileUpdateRequestDetails: return .profileUpdateRequests
        case .incidentReportDetails, .incidentReport: return .incidentReportDetails
        case .deliveryDetails: return .deliveryTitle
        case .employeeDetails: return .employee
        case .sos: return .sos
        case .editProfile: return .userProfile
        case .employeeTypes: return .employeeType
        case .employees: return .employee
        case .siteEmployees: return .employeeListTitle
        case .employee: return .employeeDetails
        case .employeeForm(let arguments): return arguments.isEditing ? .editEmployee : .addEmployee
        case .employeePayrollHistory: return .payrollHistory
        case .accountPasswordReset: return .changePasswordScreenTitle
        case .sites: return .site
        case .siteDetails: return .siteDetails
        case .siteForm(let arguments): return arguments.isEditing ? .editSite : .addSite
        case .siteNotes: return .notes
        case .siteAttendance: return .attendance
        case .siteShiftings: return .shifting
        case .siteSchedules: return .schedulingListTitle
        case .siteSupervisors: return .siteSupervisorList
        case .siteSupervisorDetails: return .siteSupervisorDetails
        case .siteSupervisorForm(let arguments): return arguments.isEditing ? .editSiteSupervisor : .addSiteSupervisor
        case .shiftings: return .shifting
        case .shiftingForm(let arguments): return arguments.isEditing ? .editShifting : .addShifting
        case .instructions: return .instruction
        case .instructionForm(let arguments): return arguments.isEditing ? .editInstruction : .addInstruction
        case .schedules: return .schedulingListTitle
        case .scheduleForm(let arguments): return arguments.isEditing ? .updateSchedule : .addSchedule
        case .employeeAvailability: return .employeeAvailability
        case .leavePolicies, .myLeavePolicy: return .leavePolicy
        case .leavePolicyDetails: return .leavePolicyDetails
        case .leavePolicyForm: return .addLeavePolicy
        case .leaves: return .leave
        case .pendingList(let list): return list.plainRoute.title
        case .siteLeaves: return .leaveList
        case .leaveForm(let arguments):
            if case .edit = arguments { return .editLeave }
            return .applyLeave
        case .leaveBalances: return .leaveBalanceAndHistory
        case .companyPayroll: return .payroll
        case .payrollSettingForm: return .editPayroll
        case .payrollPayslips: return .paySlip
        case .managePayslips: return .managePayslips
        case .processPayroll: return .processPayroll
        case .monthlySalarySummary: return .monthlySalarySummary
        case .payrollBankDetails: return .bankDetails
        case .payrollBonuses: return .bonusAndPenaltyDeductions
        case .payrollLeaveSummary: return .leaveSummaryLabel
        case .payrollPenalties: return .penaltyList
        case .payslips: return .payslips
        case .payslipDetails: return .payslip
        case .penalties: return .penalties
        case .penalty: return .penaltyDetails
        case .penaltyOptions: return .penaltyOptions
        case .penaltyOptionForm(let arguments):
            if arguments.option == nil { return .addPenaltyOption }
            return arguments.isReadOnly ? .viewPenaltyOption : .editPenaltyOption
        case .assets: return .assets
        case .assetDetails: return .assetDetails
        case .assetCategories: return .assetCategories
        case .incidentReports, .siteIncidentReports: return .incidentReportList
        case .incidentReportForm(let report): return report == nil ? .addIncidentReport : .updateIncidentReport
        case .deliveries: return .deliveryTitle
        case .deliveryTypes: return .deliveryTypes
        case .visitorLog: return .visitorLog
        case .siteVisitorLog: return .visitorScreenTitle
        case .visitorDetails: return .visitorEntryTitle
        case .visitorForm(let arguments):
            if case .edit = arguments { return .updateVisitorEntry }
            return .addVisitorEntry
        case .visitorScan: return .visitorQrScanTitle
        case .delivery: return .deliveryDetails
        case .ownAttendance, .attendance, .todayAttendance: return .attendance
        case .attendanceDay: return .viewAttendanceInfo
        case .manualAttendance(let arguments):
            return arguments.purpose == .edit ? .editAttendance : .addAttendance
        case .attendanceApproval, .attendanceApprovalDecision, .attendanceApprovalDetails: return .attendanceApproval
        case .manualEntries, .manualEntryReview, .manualEntryDetails: return .attendanceApprovalManualEntry
        case .missedSelfieActions: return .missedSelfieActions
        case .selfieRequestDetails: return .selfieReminderDetails
        case .peerVerifications, .peerVerificationCapture: return .peerVerification
        case .peerVerificationDetails: return .viewDetails
        case .peerVerificationAssign(let arguments):
            if case .again = arguments { return .assignPeerVerificationAgain }
            return .assignPeerVerification
        case .taskList, .siteTaskList: return .taskList
        case .taskForm(let arguments):
            if case .edit = arguments { return .editTask }
            return .addTask
        case .assignedTaskDay: return .taskDetails
        case .updateTaskDay, .completeTaskDay: return .updateTask
        case .taskPenalties: return .taskPenalties
        case .complaints, .complaintList, .siteComplaints: return .complaintList
        case .complaintForm(let complaint): return complaint == nil ? .complaints : .updateComplaint
        case .complaintReply: return .replyComplaint
        case .sosAlertHistory: return .sosAlertsTitle
        case .employeeNotes: return .notes
        case .profileUpdateRequests, .profileUpdateRequest: return .profileUpdateRequests
        case .accountDeleteRequests: return .accountDeleteRequest
        case .manageNews: return .newsTitle
        case .myNews: return .myNews
        case .manageAnnouncements: return .announcement
        case .myAnnouncements: return .myAnnouncements
        case .bulletinForm(let arguments): return arguments.kind.formTitle(isEditing: arguments.isEditing)
        case .chat: return .chat
        case .rolePermission: return .rolePermission
        case .roleList: return .roleList
        case .roleForm(let arguments): return arguments.isEditing ? .editRole : .addRole
        case .staffList: return .supervisorsList
        case .staffForm(let arguments): return arguments.isEditing ? .editSupervisor : .addSupervisor
        case .twoFactorStatus: return .twoFactorAuthentication
        case .commonSetting: return .commonSetting
        case .attendanceGraceSettings: return .attendanceGraceSettings
        case .companySettings: return .companySettings
        case .selfieReminderSettings: return .selfieReminderSettings
        case .holidaySetting: return .holidaySetting
        case .holidayForm: return .addHoliday
        case .sendNotifications: return .sendNotification
        case .sendNotificationForm: return .sendNotification
        case .sendEmails, .sendEmailForm: return .sendEmail
        case .managePolicies: return .createPolicy
        case .policyForm(let policy): return policy?.id?.isEmpty == false ? .editPolicy : .addPolicy
        case .myPolicy: return .myPolicy
        case .language: return .language
        case .changePassword: return .changePassword
        case .supportTickets: return .support
        case .feedback: return .giveFeedback
        case .legal: return .legalData
        case .legalDocument(let type), .legalDocumentEditor(let type): return type.title
        }
    }
}

public extension LegalDocumentType {
    var title: LKey {
        switch self {
        case .privacyPolicy: return .privacyPolicy
        case .termsAndConditions: return .termsAndConditions
        case .endUserLicense: return .endUserLicense
        }
    }
}

extension Route {
    /// The chat screen, opened on the inbox or on a conversation.
    var isChatScreen: Bool {
        switch self {
        case .chat, .chatConversation: return true
        default: return false
        }
    }
}
