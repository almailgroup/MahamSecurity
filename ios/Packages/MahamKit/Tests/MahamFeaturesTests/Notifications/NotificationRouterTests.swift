import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Where a notification leads")
struct NotificationRouterTests {
    private func notification(_ kind: NotificationKind, _ edit: (inout AppNotification) -> Void = { _ in }) -> AppNotification {
        var notification = AppNotification(id: "n", kind: kind)
        edit(&notification)
        return notification
    }

    private func action(
        _ kind: NotificationKind,
        _ viewer: AccountType,
        _ edit: (inout AppNotification) -> Void = { _ in }
    ) -> NotificationAction {
        NotificationRouter.action(for: notification(kind, edit), viewer: viewer)
    }

    @Test("an SOS notification opens its alert, and nothing without the alert's id")
    func sos() {
        #expect(action(.sosNotification, .company) { $0.sosID = "sos-1" } == .push(.sosAlertDetails(id: "sos-1")))
        #expect(action(.sosRespond, .guard) { $0.sosID = "sos-2" } == .push(.sosAlertDetails(id: "sos-2")))
        #expect(action(.sosNotification, .company) == .none)
        #expect(action(.sosNotification, .company) { $0.sosID = " " } == .none)
    }

    @Test("a task notification leads a guard to their tasks and a company to the task", arguments: [
        NotificationKind.taskSchedule, .taskStatusUpdate, .taskReminder, .taskApproved, .taskRescheduled,
    ])
    func tasks(kind: NotificationKind) {
        let withTask: (inout AppNotification) -> Void = { $0.scheduledTask = .init(id: "st", taskID: "task-1") }

        #expect(action(kind, .guard, withTask) == .push(.assignedTasks))
        #expect(action(kind, .company, withTask) == .push(.taskDetails(id: "task-1")))
        #expect(action(kind, .companyRole, withTask) == .push(.taskDetails(id: "task-1")))
        #expect(action(kind, .company) == .push(.taskList))
    }

    @Test("a site supervisor is led to the employee's task only when a guard updated it")
    func supervisorTasks() {
        let fromGuard: (inout AppNotification) -> Void = {
            $0.senderType = .guard
            $0.scheduledTask = .init(taskID: "task-1")
        }

        #expect(action(.taskStatusUpdate, .siteSupervisor, fromGuard) == .push(.taskDetails(id: "task-1")))
        #expect(action(.taskStatusUpdate, .siteSupervisor) { $0.senderType = .guard } == .push(.taskList))
        #expect(action(.taskSchedule, .siteSupervisor, fromGuard) == .push(.assignedTasks))
        #expect(action(.taskStatusUpdate, .siteSupervisor) { $0.senderType = .company } == .push(.assignedTasks))
    }

    @Test("a leave notification opens the leave, or the leave list without an id", arguments: [
        NotificationKind.leaveApplied, .approveLeave, .rejectLeave, .cancelLeave, .leaveAppliedOnBehalf,
        .leavePendingReminder, .leaveEscalated,
    ])
    func leaves(kind: NotificationKind) {
        #expect(action(kind, .guard) { $0.leave = .init(id: "leave-1") } == .push(.leaveDetails(id: "leave-1")))
        #expect(action(kind, .company) == .push(.leaves))
    }

    @Test("a new schedule leads field staff to their shifts and a company to the schedules")
    func scheduling() {
        #expect(action(.schedulingCreated, .guard) == .push(.ownShifts))
        #expect(action(.schedulingCreated, .siteSupervisor) == .push(.ownShifts))
        #expect(action(.schedulingCreated, .company) == .push(.schedules))
        #expect(action(.schedulingCreated, .companyRole) == .push(.schedules))
    }

    @Test("a ticket notification opens the conversation, or the right ticket list", arguments: [
        NotificationKind.createSupportTicket, .supportTicketClose, .supportTicketAssigned,
        .supportTicketEscalated, .supportTicketReminder,
    ])
    func tickets(kind: NotificationKind) {
        let ticket = AppNotification.SupportTicket(ticketID: "t-1", subject: "Help", status: 2, requesterType: 5)
        let arguments = SupportTicketArguments(ticketID: "t-1", subject: "Help", status: 2, requesterType: 5)

        #expect(action(kind, .company) { $0.supportTicket = ticket } == .push(.supportTicketConversation(arguments)))
        #expect(action(kind, .guard) == .push(.supportTickets))
        #expect(action(kind, .siteSupervisor) == .push(.supportTickets))
        #expect(action(kind, .company) { $0.supportTicket = .init(requesterType: 8) }
            == .push(.supportTicketList(SupportTicketListArguments(filterUserType: 8))))
        #expect(action(kind, .companyRole) == .push(.supportTicketList(SupportTicketListArguments())))
    }

    @Test("a ticket message always opens the conversation, as the viewer's own when no ticket is named")
    func ticketChat() {
        #expect(action(.supportTicketChat, .guard)
            == .push(.supportTicketConversation(SupportTicketArguments(requesterType: 5))))
        #expect(action(.supportTicketChat, .company) { $0.supportTicket = .init(ticketID: "t-9", requesterType: 8) }
            == .push(.supportTicketConversation(SupportTicketArguments(ticketID: "t-9", requesterType: 8))))
    }

    @Test("a complaint notification opens the complaint, or the complaints", arguments: [
        NotificationKind.complain, .complainEscalated, .complainReply, .complainStatusUpdate,
        .complainReplyAndStatusUpdate, .complainAssigned, .complainReminder,
    ])
    func complaints(kind: NotificationKind) {
        #expect(action(kind, .company) { $0.complaint = .init(id: "c-1") } == .push(.complaintDetails(id: "c-1")))
        #expect(action(kind, .guard) == .push(.complaints))
    }

    @Test("an attendance alert asks for the selfie it is about")
    func selfie() {
        #expect(action(.attendanceAlert, .guard) { $0.attendanceID = "att-1" }
            == .push(.selfieVerification(SelfieVerificationArguments(attendanceID: "att-1"))))
        #expect(action(.selfieReminderWarning, .guard) { $0.selfieReminderID = "rem-1" }
            == .push(.selfieVerification(SelfieVerificationArguments(selfieReminderID: "rem-1", isWarning: true))))
        #expect(action(.attendanceAlert, .guard) == .push(.selfieVerification(nil)))
    }

    @Test("a site supervisor is asked for the selfie as a guard is, with both ids", arguments: [
        NotificationKind.attendanceAlert, .selfieReminderWarning,
    ])
    func supervisorSelfie(kind: NotificationKind) {
        let both: (inout AppNotification) -> Void = {
            $0.attendanceID = " att-2 "
            $0.selfieReminderID = "rem-2"
        }
        let expected = SelfieVerificationArguments(
            attendanceID: "att-2",
            selfieReminderID: "rem-2",
            isWarning: kind == .selfieReminderWarning
        )

        #expect(action(kind, .siteSupervisor, both) == .push(.selfieVerification(expected)))
        #expect(action(kind, .guard, both) == .push(.selfieVerification(expected)))
        #expect(action(kind, .siteSupervisor) == .push(.selfieVerification(nil)))
    }

    @Test("a selfie notification opens nothing for an account that takes no selfies", arguments: [
        NotificationKind.attendanceAlert, .selfieReminderWarning,
    ])
    func selfieForOthers(kind: NotificationKind) {
        let withIDs: (inout AppNotification) -> Void = {
            $0.attendanceID = "att-1"
            $0.selfieReminderID = "rem-1"
        }
        #expect(action(kind, .company, withIDs) == .none)
        #expect(action(kind, .companyRole, withIDs) == .none)
    }

    @Test("missed selfies and attendance approvals are for those who manage a site")
    func siteManagers() {
        for kind in [NotificationKind.selfieReminderNeedsReview, .selfieReminderEscalated] {
            #expect(action(kind, .company) == .push(.missedSelfieActions))
            #expect(action(kind, .siteSupervisor) == .push(.missedSelfieActions))
            #expect(action(kind, .guard) == .none)
        }
        for kind in [NotificationKind.attendanceApprovalRequest, .attendanceApprovalEscalated] {
            #expect(action(kind, .companyRole) == .push(.attendanceApproval))
            #expect(action(kind, .siteSupervisor) == .push(.attendanceApproval))
            #expect(action(kind, .guard) == .none)
        }
        #expect(action(.manualEntryRequest, .company) == .push(.manualEntries))
        #expect(action(.manualEntryRequest, .siteSupervisor) == .none)
    }

    @Test("profile update notifications open the request, or the user's own profile")
    func profileUpdates() {
        let withRequest: (inout AppNotification) -> Void = { $0.profileRequestID = "req-1" }
        let details = NotificationAction.push(.profileUpdateRequestDetails(requestID: "req-1"))

        #expect(action(.profileUpdateRequested, .company, withRequest) == details)
        #expect(action(.profileUpdateEscalated, .company) == .push(.profileUpdateRequestDetails(requestID: "")))
        #expect(action(.profileUpdateApproved, .guard, withRequest) == .push(.editProfile))
        #expect(action(.profileUpdateApproved, .siteSupervisor, withRequest) == details)
        #expect(action(.profileUpdateRejected, .guard, withRequest) == details)
        #expect(action(.profileUpdateRejected, .guard) == .push(.editProfile))
    }

    @Test("an incident notification opens the report, or the reports", arguments: [
        NotificationKind.incidentReportCreated, .incidentReportCompanyResponse, .incidentReportSiteResponse,
        .incidentReportAssigned, .incidentReminder, .incidentAutoUnassigned,
    ])
    func incidents(kind: NotificationKind) {
        #expect(action(kind, .company) { $0.incidentReport = .init(id: "ir-1") }
            == .push(.incidentReportDetails(id: "ir-1")))
        #expect(action(kind, .guard) == .push(.incidentReports))
    }

    @Test("announcements, policies and penalties lead to the viewer's side of the module")
    func bySide() {
        #expect(action(.announcementCreated, .company) == .push(.manageAnnouncements))
        #expect(action(.announcementCreated, .guard) == .push(.myAnnouncements))
        #expect(action(.policyPosted, .companyRole) == .push(.managePolicies))
        #expect(action(.policyPosted, .siteSupervisor) == .push(.myPolicy))
        for kind in [NotificationKind.penaltyIssued, .penaltyApproved, .penaltyRejected, .penaltyRevoked] {
            #expect(action(kind, .company) == .push(.penalties))
            #expect(action(kind, .companyRole) == .push(.penalties))
            #expect(action(kind, .siteSupervisor) == .push(.penalties))
            #expect(action(kind, .guard) == .push(.penalties))
        }
        #expect(action(.accountDeleteRequest, .company) == .push(.accountDeleteRequests(requester: nil)))
        #expect(action(.accountDeleteEscalated, .company) == .push(.accountDeleteRequests(requester: nil)))
        #expect(action(.peerVerificationAssigned, .guard) == .push(.peerVerifications))
        #expect(action(.peerVerificationFailed, .siteSupervisor) == .push(.peerVerifications))
    }

    @Test("a delivery notification opens the delivery, or the deliveries", arguments: [
        NotificationKind.deliverySubmitted, .deliveryExpected, .deliveryAccepted, .deliveryReminder,
        .deliveryReceived, .deliveryApproved, .deliveryCompleted, .deliveryAssigned,
    ])
    func deliveries(kind: NotificationKind) {
        #expect(action(kind, .guard) { $0.deliveryID = " del-1 " } == .push(.deliveryDetails(id: "del-1")))
        #expect(action(kind, .company) == .push(.deliveries))
    }

    @Test("a chat message from the list leaves the list for the chat inbox; a push names its conversation")
    func chat() {
        #expect(action(.chatMessage, .guard) == .open(.chat, in: .home))
        #expect(action(.chatMessage, .company) { $0.chatCommonID = "c-1"; $0.chatSenderID = " u-2 " }
            == .open(.chatConversation(ChatOpenArguments(commonID: "c-1", senderID: "u-2")), in: .home))
        #expect(action(.chatMessage, .company) { $0.chatCommonID = "group_1" }
            == .open(.chatConversation(ChatOpenArguments(commonID: "group_1")), in: .home))
        #expect(action(.chatMessage, .guard) { $0.chatCommonID = "  " } == .open(.chat, in: .home))
    }

    @Test("an expiring document leads the owner and a site supervisor to the employee, others to their profile")
    func documents() {
        for kind in [NotificationKind.documentExpiryReminder, .documentExpiredReminder] {
            #expect(action(kind, .company) { $0.employeeID = "emp-1" } == .push(.employeeDetails(id: "emp-1")))
            #expect(action(kind, .siteSupervisor) { $0.employeeID = "emp-1" } == .push(.employeeDetails(id: "emp-1")))
            #expect(action(kind, .company) == .none)
            #expect(action(kind, .companyRole) { $0.employeeID = "emp-1" } == .push(.editProfile))
            #expect(action(kind, .guard) == .push(.editProfile))
        }
    }

    @Test("notifications that only inform lead nowhere", arguments: [
        NotificationKind.attendanceApprovalGranted, .attendanceApprovalRejected, .manualEntryApproved,
        .manualEntryRejected, .accountDeleteApproved, .accountDeleteRejected, .sendNotification, .localDownload,
    ])
    func informing(kind: NotificationKind) {
        for viewer in [AccountType.company, .companyRole, .siteSupervisor, .guard] {
            #expect(action(kind, viewer) == .none)
        }
    }

    @Test("a kind this version does not know leads nowhere")
    func unknownKind() {
        let unknown = AppNotification(id: "n", kindValue: 999)
        #expect(NotificationRouter.action(for: unknown, viewer: .company) == .none)
    }
}
