import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Push payload")
struct PushPayloadTests {
    @Test("the data members are read as text and the system's dictionaries are left out")
    func userInfo() {
        var userInfo = PushSample.leaveUserInfo
        userInfo["retries"] = 2
        userInfo[7] = "a key that is not text"

        let payload = PushPayload(userInfo: userInfo, title: " New leave request ", body: "")

        #expect(payload.values["leaveId"] == "leave-1")
        #expect(payload.values["retries"] == "2")
        #expect(payload.values["aps"] == nil)
        #expect(payload.values.count == 9)
        #expect(payload.title == "New leave request")
        #expect(payload.body == nil)
        #expect(payload.kind == .leaveApplied)
        #expect(payload.kindValue == 4)
    }

    @Test("an unknown or missing type has no kind, and notificationId or _id names the notification")
    func kindAndID() {
        #expect(PushSample.payload(["notificationType": "999"]).kindValue == 999)
        #expect(PushSample.payload(["notificationType": "999"]).kind == nil)
        #expect(PushSample.payload(["notificationType": "four"]).kindValue == nil)
        #expect(PushSample.payload([:]).kind == nil)
        #expect(PushSample.payload(["_id": "n-1"]).notificationID == "n-1")
        #expect(PushSample.payload(["notificationId": "n-2", "_id": "n-1"]).notificationID == "n-2")
        #expect(PushSample.payload(["notificationId": " n-1 "]).notificationID == "n-1")
        #expect(PushSample.payload(["notificationId": " "]).notificationID == nil)
    }

    @Test("an emergency is told apart by type, channel, sound or title, as in the Flutter app")
    func emergency() {
        #expect(PushSample.payload(["notificationType": "1"], title: "EMERGENCY!").isEmergency)
        #expect(PushSample.payload(["notificationType": "48", "channel_id": "emergency_channel"]).isEmergency)
        #expect(PushSample.payload(["notificationType": "48", "sound": "emergency_alert"]).isEmergency)
        #expect(PushSample.payload(["notificationType": "18"], title: "New Response on SOS Alert").isEmergency)
        #expect(!PushSample.payload(["notificationType": "18"], title: "New response on sos alert").isEmergency)
        #expect(!PushSample.payload(["notificationType": "4", "sound": "default"]).isEmergency)
    }

    @Test("an alert without a title is not shown while the app is open")
    func foregroundAlert() {
        #expect(PushSample.payload(["notificationType": "4"]).foregroundAlert
            == .general(title: "New leave request", body: "Sara applied"))
        #expect(PushSample.payload(["notificationType": "1"], title: "EMERGENCY!", body: nil).foregroundAlert
            == .emergency(title: "EMERGENCY!", body: nil))
        #expect(PushSample.payload(["notificationType": "1"], title: nil).foregroundAlert == .none)
        #expect(PushSample.payload(["notificationType": "4"], title: "  ").foregroundAlert == .none)
        #expect(ForegroundAlert.emergencySoundFileName == "emergency_alert.caf")
    }

    @Test("the record's ids become the notification the router reads")
    func notification() {
        let payload = PushSample.payload([
            "_id": "n-9", "notificationType": "15", "senderType": "8", "message": "Take a selfie",
            "sosId": "sos-1", "guardId": "guard-1", "attendanceId": "att-1", "selfieReminderId": "rem-1",
            "deliveryId": "del-1", "profileRequestId": "req-1", "leaveId": "leave-1", "taskId": "task-1",
            "complaintId": "comp-1", "incidentReportId": "inc-1", "penaltyId": "pen-1",
        ])

        let notification = payload.notification

        #expect(notification.id == "n-9")
        #expect(notification.kind == .attendanceAlert)
        #expect(notification.isRead == false)
        #expect(notification.message == "Take a selfie")
        #expect(notification.senderType == .siteSupervisor)
        #expect(notification.sosID == "sos-1")
        #expect(notification.employeeID == "guard-1")
        #expect(notification.attendanceID == "att-1")
        #expect(notification.selfieReminderID == "rem-1")
        #expect(notification.deliveryID == "del-1")
        #expect(notification.profileRequestID == "req-1")
        #expect(notification.penaltyID == "pen-1")
        #expect(notification.leave == AppNotification.Leave(id: "leave-1"))
        #expect(notification.scheduledTask == AppNotification.ScheduledTask(taskID: "task-1"))
        #expect(notification.complaint == AppNotification.SubjectReference(id: "comp-1"))
        #expect(notification.incidentReport == AppNotification.SubjectReference(id: "inc-1"))
        #expect(notification.supportTicket == nil)
    }

    @Test("complainId is read before complaintId")
    func complaintSpelling() {
        let both = PushSample.payload(["notificationType": "8", "complainId": "a", "complaintId": "b"])
        #expect(both.notification.complaint?.id == "a")
    }

    @Test("a ticket is read for the ticket kinds only")
    func ticket() {
        let reply = PushSample.payload([
            "notificationType": "11", "ticketId": "t-1", "subject": "Gate", "status": "1", "senderType": "5",
        ])
        #expect(reply.notification.supportTicket == AppNotification.SupportTicket(
            ticketID: "t-1", subject: "Gate", status: 1, requesterType: nil
        ))

        let leave = PushSample.payload(["notificationType": "4", "ticketId": "t-1"])
        #expect(leave.notification.supportTicket == nil)
    }

    @Test("a reminder without a ticket names the requester type only for a guard or a site supervisor")
    func reminderRequester() {
        func requester(_ senderType: String, ticketID: String? = nil) -> Int? {
            var values = ["notificationType": "29", "senderType": senderType]
            values["ticketId"] = ticketID
            return PushSample.payload(values).notification.supportTicket?.requesterType
        }
        #expect(requester("5") == 5)
        #expect(requester("8") == 8)
        #expect(requester("3") == nil)
        #expect(requester("5", ticketID: "t-1") == nil)
    }
}

@Suite("Push tap destinations")
struct PushTapRouteTests {
    private func action(_ values: [String: String], viewer: AccountType) -> NotificationAction {
        NotificationRouter.action(for: PushSample.payload(values).notification, viewer: viewer)
    }

    @Test("an SOS opens its alert when the push names it")
    func sos() {
        #expect(action(["notificationType": "1", "sosId": "sos-1"], viewer: .guard) == .push(.sosAlertDetails(id: "sos-1")))
        #expect(action(["notificationType": "18"], viewer: .guard) == .none)
    }

    @Test("a task goes to a guard's own list and to the task itself for the company")
    func task() {
        #expect(action(["notificationType": "2", "taskId": "task-1"], viewer: .guard) == .push(.assignedTasks))
        #expect(action(["notificationType": "2", "taskId": "task-1"], viewer: .company) == .push(.taskDetails(id: "task-1")))
        #expect(action(["notificationType": "26"], viewer: .companyRole) == .push(.taskList))
        #expect(action(["notificationType": "3", "taskId": "task-1", "senderType": "5"], viewer: .siteSupervisor)
            == .push(.taskDetails(id: "task-1")))
    }

    @Test("a leave, a complaint, an incident and a delivery open by id or fall back to their list")
    func records() {
        #expect(action(["notificationType": "74", "leaveId": "leave-1"], viewer: .guard) == .push(.leaveDetails(id: "leave-1")))
        #expect(action(["notificationType": "5"], viewer: .guard) == .push(.leaves))
        #expect(action(["notificationType": "16", "complainId": "c-1"], viewer: .company) == .push(.complaintDetails(id: "c-1")))
        #expect(action(["notificationType": "33", "incidentReportId": "i-1"], viewer: .company)
            == .push(.incidentReportDetails(id: "i-1")))
        #expect(action(["notificationType": "64", "deliveryId": "d-1"], viewer: .guard) == .push(.deliveryDetails(id: "d-1")))
    }

    @Test("a ticket opens its conversation for the recipient, or the list of the reminder's requester type")
    func tickets() {
        #expect(action(["notificationType": "12", "ticketId": "t-1", "subject": "Gate", "status": "0"], viewer: .guard)
            == .push(.supportTicketConversation(SupportTicketArguments(
                ticketID: "t-1", subject: "Gate", status: 0, requesterType: 5
            ))))
        #expect(action(["notificationType": "29", "senderType": "8"], viewer: .company)
            == .push(.supportTicketList(SupportTicketListArguments(filterUserType: 8))))
        #expect(action(["notificationType": "10"], viewer: .siteSupervisor) == .push(.supportTickets))
    }

    @Test("a selfie request opens the selfie screen with what the push names")
    func selfie() {
        #expect(action(["notificationType": "58", "attendanceId": "att-1", "selfieReminderId": "rem-1"], viewer: .guard)
            == .push(.selfieVerification(SelfieVerificationArguments(
                attendanceID: "att-1", selfieReminderID: "rem-1", isWarning: true
            ))))
        #expect(action(["notificationType": "15"], viewer: .guard) == .push(.selfieVerification(nil)))
    }

    @Test("a site supervisor's selfie push opens the same screen; a company's opens nothing")
    func supervisorSelfie() {
        #expect(action(["notificationType": "15", "attendanceId": "att-2"], viewer: .siteSupervisor)
            == .push(.selfieVerification(SelfieVerificationArguments(attendanceID: "att-2"))))
        #expect(action(["notificationType": "58", "attendanceId": "att-1", "selfieReminderId": "rem-1"], viewer: .company)
            == .none)
    }

    @Test("document expiry goes to the employee for the owner and a site supervisor")
    func documents() {
        #expect(action(["notificationType": "50", "guardId": "g-1"], viewer: .company) == .push(.employeeDetails(id: "g-1")))
        #expect(action(["notificationType": "51", "guardId": "g-1"], viewer: .guard) == .push(.editProfile))
    }

    @Test("a chat message opens its conversation on Home, or the inbox when it names none")
    func chat() {
        #expect(action(["notificationType": "59", "commonId": "c-1", "senderId": "u-2"], viewer: .guard)
            == .open(.chatConversation(ChatOpenArguments(commonID: "c-1", senderID: "u-2")), in: .home))
        #expect(action(["notificationType": "59"], viewer: .guard) == .open(.chat, in: .home))
    }
}
