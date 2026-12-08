import MahamFeatures
import SwiftUI

// HOW A FEATURE ADDS ITS SCREENS
//
// This file is the one place where destinations are mapped to screens. Both switches
// below are exhaustive on purpose (no `default`), so a new destination does not compile
// until it has a screen here.
//
// A screen's logic lives in MahamKit (`MahamFeatures/<Feature>/`, a view model with
// tests) and its SwiftUI view in `Features/<Feature>/` in this target.
//
// To add a screen that is pushed from somewhere:
//   1. Add a case to `Route` (MahamFeatures/Navigation/Route.swift) carrying the typed
//      arguments the screen needs, for example `case employeeDetails(id: String)`.
//   2. Add the case to `RouteScreen` below, passing the arguments to the view.
//   3. Open it from any screen with `navigation.push(.employeeDetails(id: id))`, where
//      `navigation` is `@Environment(NavigationState.self)`; from outside the current
//      tab (a notification) with `navigation.open(_:in:)`. Go back with
//      `navigation.pop()` or the system back button.
//
// A screen is a plain view inside the tab's `NavigationStack`: it sets its own
// `.navigationTitle` and toolbar, takes shared state from the environment (`SessionStore`,
// `Localizer`, `MessageCenter`, `NavigationState`) and its repositories from
// `AppEnvironment`. It does not create a `NavigationStack` of its own. Sheets are
// presented by the screen that owns them, with `MahamSheet`.
//
// Permissions: a tab root is already guarded by `MainDestination.requirement` in
// `DestinationRoot`. A pushed screen that needs a permission checks
// `session.access.allows(...)` and shows `AccessDeniedView`.
//
// The profile menu and the settings menu (MahamFeatures `ProfileMenu`, `SettingsMenu`)
// already list every module and lead to its route; a route's title comes from
// `Route.title`.

/// The first screen of each bottom bar destination.
struct DestinationRootScreen: View {
    let destination: MainDestination

    var body: some View {
        switch destination {
        case .home:
            HomeScreen()
        case .tasks:
            AssignedTasksScreen()
        case .shift:
            ShiftListScreen()
        case .shifting:
            ShiftingListScreen()
        case .instruction:
            InstructionListScreen()
        case .setting:
            SettingsScreen()
        }
    }
}

/// The screen of each route that can be pushed on a destination.
///
/// The routes of the last case are the ones the profile menu and the settings menu
/// already lead to but whose features are not built. To build one, take its route out of
/// that list and give it a case of its own above.
struct RouteScreen: View {
    let route: Route

    var body: some View {
        switch route {
        case .profileMenu:
            ProfileScreen()
        case .twoFactorStatus:
            TwoFactorSetupScreen()
        case .language:
            LanguageScreen()
        case .changePassword:
            ChangePasswordScreen()
        case .legal:
            LegalMenuScreen()
        case .legalDocument(let type):
            LegalDocumentScreen(type: type)
        case .notifications:
            NotificationsScreen()
        case .attendanceScan:
            AttendanceScanScreen()
        case .attendanceSelfie:
            AttendanceSelfieScreen()
        case .attendanceDetails(let attendanceID):
            AttendanceInfoScreen(attendanceID: attendanceID)
        case .ownAttendance:
            OwnAttendanceScreen()
        case .attendance:
            AttendanceScreen()
        case .todayAttendance(let status):
            EmployeeAttendanceScreen(todayStatus: status)
        case .attendanceDay(let day):
            AttendanceDayScreen(day: day)
        case .ownShifts:
            ShiftListScreen()
        case .shiftDetails(let shift):
            ShiftDetailsScreen(shift: shift)
        case .myPolicy:
            MyPolicyScreen()
        case .managePolicies:
            CompanyPolicyScreen()
        case .policyForm(let policy):
            PolicyFormScreen(policy: policy)
        case .payslips:
            PayslipsScreen()
        case .payslipDetails(let period):
            PayslipDetailsScreen(period: period)
        case .taskList:
            TaskListScreen()
        case .siteTaskList(let site):
            TaskListScreen(initialSite: site)
        case .taskDetails(let id):
            TaskDaysScreen(taskID: id)
        case .taskForm(let arguments):
            TaskFormScreen(arguments: arguments)
        case .assignedTasks:
            AssignedTasksScreen()
        case .assignedTaskDay(let day):
            AssignedTaskDayScreen(day: day)
        case .updateTaskDay(let day):
            TaskDayUpdateScreen(day: day)
        case .completeTaskDay(let day):
            TaskDayUpdateScreen(day: day, completes: true)
        case .taskPenalties:
            TaskPenaltiesScreen()
        case .leaves:
            LeaveScreen()
        case .pendingList(let list):
            PendingListScreen(list: list)
        case .siteLeaves(let site):
            LeaveScreen(initialSite: site)
        case .leaveDetails(let id):
            LeaveDetailsScreen(leaveID: id)
        case .leaveForm(let arguments):
            LeaveFormScreen(arguments: arguments)
        case .leaveBalances:
            LeaveBalancesScreen()
        case .sos:
            SOSScreen()
        case .sosAlertHistory:
            SOSHistoryScreen()
        case .sosAlertDetails(let id):
            SOSAlertDetailsScreen(alertID: id)
        case .peerVerifications:
            PeerVerificationScreen()
        case .peerVerificationDetails(let record):
            PeerVerificationDetailsScreen(record: record)
        case .peerVerificationAssign(let arguments):
            PeerVerificationAssignScreen(arguments: arguments)
        case .peerVerificationCapture(let record):
            PeerVerificationCaptureScreen(record: record)
        case .missedSelfieActions:
            SelfieRequestsScreen()
        case .selfieRequestDetails(let request):
            SelfieRequestDetailsScreen(request: request)
        case .visitorLog:
            VisitorLogScreen()
        case .siteVisitorLog(let site):
            VisitorLogScreen(initialSite: site)
        case .visitorDetails(let visitor):
            VisitorDetailsScreen(visitor: visitor)
        case .visitorForm(let arguments):
            VisitorFormScreen(arguments: arguments)
        case .visitorScan:
            VisitorScanScreen()
        case .deliveries:
            DeliveryListScreen()
        case .deliveryTypes:
            DeliveryTypesScreen()
        case .deliveryDetails(let id):
            DeliveryDetailsScreen(deliveryID: id)
        case .delivery(let record):
            DeliveryDetailsScreen(deliveryID: record.id, initial: record)
        case .complaints:
            ComplaintsScreen()
        case .complaintList(let arguments):
            ComplaintListScreen(arguments: arguments)
        case .siteComplaints(let site):
            ComplaintListScreen(initialSite: site)
        case .complaintDetails(let id):
            ComplaintDetailsScreen(complaintID: id)
        case .complaint(let record):
            ComplaintDetailsScreen(complaintID: record.id, initial: record)
        case .complaintForm(let complaint):
            ComplaintFormScreen(complaint: complaint)
        case .complaintReply(let complaint):
            ComplaintReplyScreen(complaint: complaint)
        case .incidentReports:
            IncidentReportListScreen()
        case .siteIncidentReports(let site):
            IncidentReportListScreen(initialSite: site)
        case .incidentReportDetails(let id):
            IncidentReportDetailsScreen(reportID: id)
        case .incidentReport(let record):
            IncidentReportDetailsScreen(reportID: record.id, initial: record)
        case .incidentReportForm(let report):
            IncidentReportFormScreen(report: report)
        case .penalties:
            PenaltiesScreen()
        case .penalty(let penalty):
            PenaltyDetailsScreen(penalty: penalty)
        case .penaltyOptions:
            PenaltyOptionsScreen()
        case .penaltyOptionForm(let arguments):
            PenaltyOptionFormScreen(arguments: arguments)
        case .assets:
            AssetListScreen()
        case .assetDetails(let asset):
            AssetDetailsScreen(asset: asset)
        case .assetCategories:
            AssetCategoriesScreen()
        case .employees:
            EmployeeListScreen()
        case .siteEmployees(let site):
            EmployeeListScreen(initialSite: site)
        case .employeeDetails(let id):
            EmployeeDetailsScreen(employeeID: id)
        case .employee(let record):
            EmployeeDetailsScreen(employeeID: record.id, initial: record)
        case .employeeForm(let arguments):
            EmployeeFormScreen(arguments: arguments)
        case .accountPasswordReset(let arguments):
            AccountPasswordResetScreen(arguments: arguments)
        case .employeeTypes:
            EmployeeTypesScreen()
        case .employeePayrollHistory(let employeeID):
            PayrollHistoryScreen(personID: employeeID)
        case .companyPayroll:
            PayrollListScreen()
        case .payrollSettingForm(let setting):
            PayrollSettingFormScreen(setting: setting)
        case .payrollPayslips(let arguments):
            PayrollPayslipScreen(arguments: arguments)
        case .managePayslips(let workforce):
            ManagePayslipsScreen(workforce: workforce)
        case .processPayroll(let period):
            ProcessPayrollScreen(period: period)
        case .monthlySalarySummary(let period):
            MonthlySalarySummaryScreen(period: period)
        case .payrollBankDetails(let period):
            PayrollBankDetailsScreen(period: period)
        case .payrollBonuses(let period):
            PayrollBonusScreen(period: period)
        case .payrollLeaveSummary(let period):
            PayrollLeaveSummaryScreen(period: period)
        case .payrollPenalties(let period):
            PayrollPenaltyListScreen(period: period)
        case .sites:
            SiteListScreen()
        case .siteDetails(let site):
            SiteDetailsScreen(site: site)
        case .siteForm(let arguments):
            SiteFormScreen(arguments: arguments)
        case .siteNotes(let site):
            NotesScreen(initialSite: site)
        case .siteAttendance(let site):
            EmployeeAttendanceScreen(initialSite: site)
        case .siteShiftings(let site):
            ShiftingListScreen(initialSite: site)
        case .siteSchedules(let site):
            ScheduleListScreen(initialSite: site)
        case .siteSupervisors:
            SiteSupervisorListScreen()
        case .siteSupervisorDetails(let id):
            SiteSupervisorDetailsScreen(supervisorID: id)
        case .siteSupervisorForm(let arguments):
            SiteSupervisorFormScreen(arguments: arguments)
        case .feedback:
            FeedbackScreen()
        case .manageNews:
            BulletinListScreen(kind: .news, scope: .created)
        case .myNews:
            BulletinListScreen(kind: .news, scope: .assigned)
        case .manageAnnouncements:
            BulletinListScreen(kind: .announcement, scope: .created)
        case .myAnnouncements:
            BulletinListScreen(kind: .announcement, scope: .assigned)
        case .bulletinForm(let arguments):
            BulletinFormScreen(arguments: arguments)
        case .employeeNotes:
            NotesScreen()
        case .accountDeleteRequests(let requester):
            AccountDeletionRequestsScreen(requester: requester)
        case .profileUpdateRequests:
            ProfileUpdateRequestsScreen()
        case .editProfile:
            EditProfileScreen()
        case .profileUpdateRequest(let request):
            ProfileUpdateRequestDetailsScreen(requestID: request.id ?? "", initial: request)
        case .profileUpdateRequestDetails(let requestID):
            ProfileUpdateRequestDetailsScreen(requestID: requestID)
        case .chat:
            ChatScreen(route: route, initial: nil)
        case .chatConversation(let arguments):
            ChatScreen(route: route, initial: arguments)
        case .supportTickets:
            SupportTicketsScreen()
        case .supportTicketList(let arguments):
            SupportTicketListScreen(arguments: arguments)
        case .supportTicket(let ticket):
            SupportTicketConversationScreen(route: route, source: .ticket(ticket))
        case .supportTicketConversation(let arguments):
            SupportTicketConversationScreen(route: route, source: .notification(arguments))
        case .supportTicketForm:
            SupportTicketFormScreen()
        case .manualAttendance(let arguments):
            ManualAttendanceFormScreen(arguments: arguments)
        case .attendanceApprovalDecision(let arguments):
            AttendanceApprovalDecisionScreen(arguments: arguments)
        case .attendanceApproval:
            AttendanceApprovalScreen()
        case .attendanceApprovalDetails(let approval):
            AttendanceApprovalDetailsScreen(approval: approval)
        case .manualEntries:
            ManualEntryScreen()
        case .manualEntryReview(let arguments):
            ManualEntryScreen(arguments: arguments)
        case .manualEntryDetails(let request):
            ManualEntryDetailsScreen(request: request)
        case .shiftings:
            ShiftingListScreen()
        case .shiftingForm(let arguments):
            ShiftingFormScreen(arguments: arguments)
        case .instructions:
            InstructionListScreen()
        case .instructionForm(let arguments):
            InstructionFormScreen(arguments: arguments)
        case .schedules:
            ScheduleListScreen()
        case .scheduleForm(let arguments):
            ScheduleFormScreen(arguments: arguments)
        case .employeeAvailability:
            EmployeeAvailabilityScreen(initialTab: .employees)
        case .siteSupervisorAvailability:
            EmployeeAvailabilityScreen(initialTab: .siteSupervisors)
        case .rolePermission:
            RolePermissionScreen()
        case .roleList:
            RoleListScreen()
        case .roleForm(let arguments):
            RoleFormScreen(arguments: arguments)
        case .staffList:
            StaffListScreen()
        case .staffForm(let arguments):
            StaffFormScreen(arguments: arguments)
        case .holidaySetting:
            HolidayListScreen()
        case .holidayForm(let arguments):
            HolidayFormScreen(arguments: arguments)
        case .sendNotifications:
            SentNotificationListScreen()
        case .sendNotificationForm:
            NotificationBroadcastFormScreen()
        case .sendEmails:
            SentEmailListScreen()
        case .sendEmailForm:
            SendEmailFormScreen()
        case .selfieVerification(let arguments):
            SelfieVerificationScreen(arguments: arguments)
        case .companySettings:
            CompanySettingsScreen()
        case .commonSetting:
            CommonSettingsScreen()
        case .selfieReminderSettings:
            SelfieReminderSettingsScreen()
        case .myLeavePolicy:
            MyLeavePolicyScreen()
        case .leavePolicies:
            LeavePolicyListScreen()
        case .leavePolicyDetails(let policy):
            LeavePolicyDetailsScreen(policy: policy)
        case .leavePolicyForm:
            LeavePolicyFormScreen()
        case .attendanceGraceSettings:
            AttendanceGraceSettingsScreen()
        case .legalDocumentEditor(let type):
            LegalDocumentEditorScreen(type: type)
        }
    }
}

/// A request list opened from a count: the same screen the menu opens, started on what
/// waits for the viewer.
private struct PendingListScreen: View {
    let list: PendingList

    var body: some View {
        switch list {
        case .leaves:
            LeaveScreen(opensOnPending: true)
        case .attendanceApproval:
            AttendanceApprovalScreen(opensOnPending: true)
        case .missedSelfieActions:
            SelfieRequestsScreen(opensOnPending: true)
        case .profileUpdateRequests:
            ProfileUpdateRequestsScreen(opensOnPending: true)
        case .incidentReports:
            IncidentReportListScreen(opensOnPending: true)
        }
    }
}
