import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// The texts are checked as "key|argument|argument": which catalog string is used and what
/// is put into it.
@MainActor
@Suite("What a notification says")
struct NotificationTextTests {
    private func writer(_ viewer: AccountType = .company, id: String? = "me", language: String = "en") -> NotificationText {
        NotificationText(
            viewerID: id,
            viewerType: viewer,
            languageCode: language,
            clock: CompanyClock(timeZoneName: "Asia/Kuwait", now: { HomeSample.now }),
            localize: { key, arguments in ([key.rawValue] + arguments).joined(separator: "|") }
        )
    }

    private func notification(
        _ kind: NotificationKind,
        sender: String? = "asha",
        _ edit: (inout AppNotification) -> Void = { _ in }
    ) -> AppNotification {
        var notification = AppNotification(
            id: "n", kind: kind, sender: sender.map { PersonSummary(id: "u-1", name: $0) }
        )
        edit(&notification)
        return notification
    }

    @Test("titles that differ from the kind's own name")
    func titles() {
        let text = writer()
        #expect(text.title(of: notification(.sosNotification)) == "sosAlertTriggered")
        #expect(text.title(of: notification(.taskStatusUpdate)) == "taskStatusUpdated")
        #expect(text.title(of: notification(.approveLeave)) == "leaveApproved")
        #expect(text.title(of: notification(.createSupportTicket)) == "support")
        #expect(text.title(of: notification(.supportTicketClose)) == "supportTicketClosed")
        #expect(text.title(of: notification(.complainReply)) == "newReplyOnComplaint")
        #expect(text.title(of: notification(.attendanceApprovalRequest)) == "lateCheckInApproval")
        #expect(text.title(of: notification(.attendanceApprovalEscalated)) == "lateCheckInEscalated")
        #expect(text.title(of: notification(.attendanceApprovalEscalated) { $0.attendanceApprovalType = 2 })
            == "earlyCheckOutEscalated")
        #expect(text.title(of: notification(.incidentReportCreated)) == "newIncidentReportCreated")
        #expect(text.title(of: notification(.leavePendingReminder)) == "pendingLeaveReminder")
    }

    @Test("other kinds are titled with their own name, and every kind has one")
    func ownNames() {
        let text = writer()
        #expect(text.title(of: notification(.penaltyRevoked)) == "penaltyRequestRevoked")
        #expect(text.title(of: notification(.deliveryCompleted)) == "deliveryNotificationClosed")
        #expect(text.title(of: notification(.chatMessage)) == "chat")
        #expect(text.title(of: notification(.penaltyApproved)) == "penalties")
        for kind in NotificationKind.allCases {
            #expect(!text.title(of: notification(kind)).isEmpty)
        }
        #expect(text.title(of: AppNotification(id: "n", kindValue: 999)) == "")
        #expect(text.message(of: AppNotification(id: "n", kindValue: 999)) == "")
    }

    @Test("a task's title is the task's, and a broadcast's is in the reader's language or English")
    func variableTitles() {
        #expect(writer().title(of: notification(.taskApproved) { $0.scheduledTask = .init(title: "Patrol") }) == "Patrol")
        #expect(writer().title(of: notification(.taskRescheduled)) == "taskDetails")

        let broadcast = notification(.sendNotification) {
            $0.contents = ["en": .init(title: "Hello", body: "World"), "ar": .init(title: "مرحبا", body: nil)]
            $0.message = "Fallback"
        }
        #expect(writer(language: "ar").title(of: broadcast) == "مرحبا")
        #expect(writer(language: "ar").message(of: broadcast) == "World")
        #expect(writer(language: "hi").title(of: broadcast) == "Hello")
        #expect(writer().message(of: notification(.sendNotification) { $0.message = "Fallback" }) == "Fallback")
        #expect(writer().title(of: notification(.sendNotification)) == "sendNotification")
    }

    @Test("an SOS says who, where and when in the company's time")
    func sos() {
        let alert = notification(.sosNotification) {
            $0.siteName = "Tower A"
            $0.address = Address(fullAddress: "Gate 2")
            $0.createdAt = HomeSample.now
        }
        #expect(writer().message(of: alert) == "sosAlertAddress|asha|Tower A|Gate 2|15 Nov 2023, 01:13 AM")
        #expect(writer().message(of: notification(.sosNotification, sender: nil))
            == "sosAlertAddress|||unknownLocation|15 Nov 2023, 01:13 AM")
        #expect(writer().message(of: notification(.sosRespond) { $0.sosMessage = "Fire" }) == "sosRespondMessage|Asha|Fire")
    }

    @Test("task messages name the task, its date and its status")
    func tasks() {
        let scheduled = notification(.taskSchedule) {
            $0.scheduledTask = .init(startDate: HomeSample.date("2023-12-31T22:00:00Z"), title: "Patrol", details: "North")
        }
        // 22:00 UTC on the 31st is the 1st of January in Kuwait.
        #expect(writer().message(of: scheduled) == "assignedTheTask|Asha|Patrol|North|01-01-2024")
        #expect(writer().message(of: notification(.taskSchedule)) == "assignedTheTask|Asha|||15-11-2023")

        let updated = notification(.taskStatusUpdate) {
            $0.taskStatus = 3
            $0.scheduledTask = .init(status: 1, title: "Patrol")
        }
        #expect(writer().message(of: updated) == "taskUpdatedByUser|Patrol|completed|asha")
        #expect(writer().message(of: notification(.taskStatusUpdate) { $0.scheduledTask = .init(status: 2) })
            == "taskUpdatedByUser||inProgress|asha")
        #expect(writer().message(of: notification(.taskStatusUpdate)) == "taskUpdatedByUser||pending|asha")
        #expect(writer().message(of: notification(.taskStatusUpdate) { $0.taskStatus = 9 })
            == "taskUpdatedByUser||updated|asha")
        #expect(writer().message(of: notification(.taskRescheduled)) == "taskRescheduledDesc|Asha")
        #expect(writer().message(of: notification(.taskRescheduled) { $0.message = "Moved" }) == "Moved")
        #expect(writer().message(of: notification(.taskReminder)) == "")
    }

    @Test("leave messages count the days without a needless fraction")
    func leaves() {
        let whole = notification(.leaveApplied) { $0.leave = .init(totalDays: 2) }
        let half = notification(.leaveApplied) { $0.leave = .init(totalDays: 2.5) }

        #expect(writer(.company).message(of: whole) == "totalDaysLeaveRequestSubmitted|Asha|2")
        #expect(writer(.siteSupervisor).message(of: half) == "leaveRequestSubmitted|Asha|2.5")
        #expect(writer().message(of: notification(.approveLeave) { $0.leave = .init(approvedBy: .init(name: "Omar")) })
            == "leaveApprovedBy|Omar")
        #expect(writer().message(of: notification(.rejectLeave)) == "leaveRejectedBy|")
        #expect(writer().message(of: notification(.cancelLeave, sender: nil)) == "leaveCancelledDesc|someone")
        #expect(writer().message(of: notification(.leavePendingReminder) { $0.leave = .init(totalDays: 3) })
            == "leavePendingReminderDesc|Asha|3")
    }

    @Test("a leave applied on someone's behalf reads differently for the person it is for")
    func leaveOnBehalf() {
        let mine = notification(.leaveAppliedOnBehalf) { $0.leave = .init(userID: "me", totalDays: 1) }
        let theirs = notification(.leaveAppliedOnBehalf) {
            $0.leave = .init(userID: "me", totalDays: 4, employee: .init(id: "u-7", name: " Bilal "))
        }
        let unnamed = notification(.leaveAppliedOnBehalf) { $0.leave = .init(userID: "u-8") }

        #expect(writer().title(of: mine) == "leaveAssigned")
        #expect(writer().message(of: mine) == "leaveOnYourBehalf|asha|1")
        // The joined employee decides whose leave it is, before the leave's user id.
        #expect(writer().title(of: theirs) == "leaveAppliedOnBehalf")
        #expect(writer().message(of: theirs) == "leaveAppliedOnBehalfOfEmployee|asha|Bilal|4")
        #expect(writer().message(of: unnamed) == "leaveAppliedOnBehalfOfEmployee|asha|employee|0")
        #expect(writer(id: nil).title(of: mine) == "leaveAppliedOnBehalf")
    }

    @Test("complaint messages name the subject and the status")
    func complaints() {
        let resolved = notification(.complainStatusUpdate) {
            $0.complaint = .init(subject: "Noise")
            $0.complaintStatus = 2
        }
        #expect(writer().message(of: resolved)
            == "complaintSubjectHasBeenMarkedAsStatusTextBySenderName|Noise|resolved|Asha")
        #expect(writer().message(of: notification(.complainStatusUpdate) { $0.complaintStatus = 0 })
            == "complaintSubjectHasBeenMarkedAsStatusTextBySenderName|yourComplaint|pending|Asha")
        #expect(writer().message(of: notification(.complainReplyAndStatusUpdate) { $0.complaintStatus = 1 })
            == "senderNameRepliedToYourComplaintSubjectAndMarkedItAs|Asha|yourComplaint|inprogress")
        #expect(writer().message(of: notification(.complainEscalated))
            == "yourComplaintSubjectHasBeenEscalatedToHigherAuthorityBy|yourComplaint|Asha")
        #expect(writer().message(of: notification(.complainStatusUpdate) { $0.complaintStatus = 3 })
            .contains("|escalated|"))
        #expect(writer().message(of: notification(.complain) { $0.complaint = .init(subject: "Noise") })
            == "raisedAComplaint|Asha|Noise")
        #expect(writer().message(of: notification(.complainAssigned)) == "complaintAssignedDesc|")
    }

    @Test("a profile update request names the employee it is about")
    func profileUpdates() {
        let fromGuard = notification(.profileUpdateRequested) {
            $0.senderType = .guard
            $0.employeeName = "Someone Else"
        }
        let fromSupervisor = notification(.profileUpdateRequested) {
            $0.senderType = .siteSupervisor
            $0.employeeName = "Bilal"
        }
        let untyped = notification(.profileUpdateRequested, sender: nil)

        #expect(writer().message(of: fromGuard) == "profileUpdateRequestedByEmployeeDesc|asha")
        #expect(writer().message(of: fromSupervisor) == "profileUpdateRequestedDesc|Bilal")
        #expect(writer(.company).message(of: untyped) == "profileUpdateRequestedDesc|employee")
        #expect(writer(.siteSupervisor).message(of: untyped) == "profileUpdateRequestedByEmployeeDesc|employee")

        let rejectedBySite = notification(.profileUpdateRejected) {
            $0.sender = PersonSummary(name: "Site", accountType: .siteSupervisor)
            $0.rejectionReason = "Blurry"
        }
        #expect(writer().message(of: rejectedBySite) == "profileUpdateRejectedBySiteDesc|Blurry")
        #expect(writer().message(of: notification(.profileUpdateRejected)) == "profileUpdateRejectedByCompanyDesc|")
        #expect(writer().message(of: notification(.profileUpdateApproved)) == "profileUpdateApprovedDesc")
    }

    @Test("the server's own message is shown where it sends one")
    func serverMessages() {
        let text = writer()
        #expect(text.message(of: notification(.attendanceAlert)) == "attendanceWarning")
        #expect(text.message(of: notification(.attendanceAlert) { $0.message = "Selfie missed" }) == "Selfie missed")
        #expect(text.message(of: notification(.attendanceApprovalRequest)) == "isLateCheckInDesc|Asha")
        #expect(text.message(of: notification(.attendanceApprovalRequest) { $0.message = "Late" }) == "Late")
        #expect(text.message(of: notification(.manualEntryRejected)) == "manualEntryRejectedDesc|Asha")
        #expect(text.message(of: notification(.penaltyIssued) { $0.message = "Fined" }) == "Fined")
        #expect(text.message(of: notification(.penaltyApproved)) == "penaltyIssuedDesc|Asha")
        #expect(text.message(of: notification(.incidentReminder)) == "incidentReminderDesc")
        #expect(text.message(of: notification(.deliveryAssigned)) == "deliveryNotificationAssigned")
        #expect(text.message(of: notification(.deliveryAssigned) { $0.message = "Parcel" }) == "Parcel")
        #expect(text.message(of: notification(.announcementCreated) { $0.message = "Party" }) == "Party")
        #expect(text.message(of: notification(.policyPosted)) == "")
        #expect(text.message(of: notification(.supportTicketChat) { $0.message = "Hi" }) == "Hi")
    }

    @Test("an escalation names the employee: joined, else from the server's sentence, else the sender")
    func escalations() {
        let text = writer()
        let joined = notification(.leaveEscalated) { $0.employeeName = " Bilal " }
        let inSentence = notification(.leaveEscalated) {
            $0.message = "Leave request for employee Omar Khan has been escalated to you"
        }
        let attendance = notification(.attendanceApprovalEscalated) {
            $0.message = "Late check-in FOR Sara Has Been Escalated"
        }
        let revoked = notification(.penaltyRevoked) {
            $0.message = "Penalty for Omar has been revoked"
            $0.rejectionReason = " Mistake "
        }

        #expect(text.message(of: joined) == "leaveEscalatedDesc|Bilal")
        #expect(text.message(of: inSentence) == "leaveEscalatedDesc|Omar Khan")
        #expect(text.message(of: attendance) == "attendanceApprovalEscalatedDesc|Sara")
        #expect(text.message(of: notification(.accountDeleteEscalated)) == "accountDeleteEscalatedDesc|Asha")
        #expect(text.message(of: revoked) == "penaltyRevokedWithReasonDesc|Omar|Asha|Mistake")
        #expect(text.message(of: notification(.penaltyRevoked)) == "penaltyRevokedDesc|Asha|Asha")
    }

    @Test("tickets, incidents and schedules name their subject")
    func subjects() {
        let text = writer()
        let ticket: (inout AppNotification) -> Void = { $0.supportTicket = .init(subject: "Login") }
        let report: (inout AppNotification) -> Void = { $0.incidentReport = .init(subject: "Fire") }

        #expect(text.message(of: notification(.createSupportTicket, ticket)) == "supportTicketCreated|asha|Login")
        #expect(text.message(of: notification(.supportTicketClose, ticket)) == "supportTicketHasBeenClosed|Login|asha")
        #expect(text.message(of: notification(.supportTicketAssigned, ticket)) == "supportTicketAssignedYou|Login")
        #expect(text.message(of: notification(.supportTicketReminder)) == "supportTicketReminderNotificationDesc|")
        #expect(text.message(of: notification(.incidentReportCreated, report)) == "aNewIncidentReportHasBeenCreated|Fire")
        #expect(text.message(of: notification(.incidentReportSiteResponse, report)) == "siteRespondedToIncidentReport|Fire")
        let schedule = notification(.schedulingCreated) {
            $0.schedulingFrom = HomeSample.date("2023-11-01T00:00:00Z")
        }
        #expect(text.message(of: schedule) == "schedulingAssigned|01-11-2023|")
    }

    @Test("text helpers")
    func helpers() {
        #expect(NotificationText.capitalized("asha khan") == "Asha khan")
        #expect(NotificationText.capitalized("a") == "a")
        #expect(NotificationText.daysText(1) == "1")
        #expect(NotificationText.daysText(0.5) == "0.5")
        #expect(NotificationText.text(in: "for  has been escalated", after: "for ", before: " has been escalated") == nil)
        #expect(NotificationText.text(in: "nothing here", after: "for ", before: " has been escalated") == nil)
        #expect(NotificationText.text(in: "ends with for ", after: "for ", before: " x") == nil)
    }
}
