import Foundation

/// What a notification is about. The raw value is the server's `notificationType`.
///
/// The Flutter enum also lists a "selfie reminder" with the number 15, which is the number
/// of `attendanceAlert`; a lookup by number always finds the alert first, so the reminder
/// has no case here.
public enum NotificationKind: Int, Sendable, Hashable, CaseIterable {
    case sosNotification = 1
    case taskSchedule = 2
    case taskStatusUpdate = 3
    case leaveApplied = 4
    case approveLeave = 5
    case rejectLeave = 6
    case schedulingCreated = 7
    case complain = 8
    case complainStatusUpdate = 9
    case createSupportTicket = 10
    case supportTicketChat = 11
    case supportTicketClose = 12
    case leaveAppliedOnBehalf = 13
    case complainEscalated = 14
    case attendanceAlert = 15
    case complainReply = 16
    case complainReplyAndStatusUpdate = 17
    case sosRespond = 18
    case profileUpdateRequested = 19
    case profileUpdateApproved = 20
    case profileUpdateRejected = 21
    case profileUpdateEscalated = 22
    case attendanceApprovalRequest = 23
    case attendanceApprovalGranted = 24
    case incidentReportSiteResponse = 25
    case taskReminder = 26
    case supportTicketAssigned = 27
    case supportTicketEscalated = 28
    case supportTicketReminder = 29
    case manualEntryRequest = 30
    case manualEntryApproved = 31
    case manualEntryRejected = 32
    case incidentReportCreated = 33
    case incidentReportCompanyResponse = 34
    case leavePendingReminder = 35
    case penaltyIssued = 36
    case accountDeleteRequest = 37
    case accountDeleteApproved = 38
    case accountDeleteRejected = 39
    case complainAssigned = 40
    case complainReminder = 41
    case attendanceApprovalRejected = 42
    case penaltyApproved = 43
    case penaltyRejected = 44
    case taskApproved = 45
    case taskRescheduled = 46
    case announcementCreated = 47
    case sendNotification = 48
    case policyPosted = 49
    case documentExpiryReminder = 50
    case documentExpiredReminder = 51
    case incidentReportAssigned = 52
    case incidentReminder = 53
    case incidentAutoUnassigned = 54
    case peerVerificationAssigned = 55
    case peerVerificationVerified = 56
    case peerVerificationFailed = 57
    case selfieReminderWarning = 58
    case chatMessage = 59
    case penaltyRevoked = 60
    case deliverySubmitted = 61
    case deliveryExpected = 62
    case deliveryAccepted = 63
    case deliveryReminder = 64
    case deliveryReceived = 65
    case deliveryApproved = 66
    case deliveryCompleted = 67
    case deliveryAssigned = 68
    case accountDeleteEscalated = 69
    case leaveEscalated = 70
    case attendanceApprovalEscalated = 71
    case selfieReminderNeedsReview = 72
    case selfieReminderEscalated = 73
    case cancelLeave = 74
    case localDownload = 100
}

/// One entry of the notification list (`GET /notification/list`).
///
/// The server joins the record a notification is about (the leave, the task, the ticket)
/// into the entry. Only what the list shows and what a tap needs is read from each.
public struct AppNotification: Sendable, Hashable, Decodable, Identifiable {
    /// The leave a leave notification is about.
    public struct Leave: Sendable, Hashable, Decodable {
        public var id: String?
        /// The user the leave belongs to.
        public var userID: String?
        public var totalDays: Double?
        public var approvedBy: PersonSummary?
        /// The employee the leave belongs to, when the server joins them.
        public var employee: PersonSummary?

        public init(
            id: String? = nil,
            userID: String? = nil,
            totalDays: Double? = nil,
            approvedBy: PersonSummary? = nil,
            employee: PersonSummary? = nil
        ) {
            self.id = id
            self.userID = userID
            self.totalDays = totalDays
            self.approvedBy = approvedBy
            self.employee = employee
        }

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
            case userId, totalDays, approvedBy, `guard`
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            id = container.lenientID(.id)
            userID = container.lenientID(.userId)
            totalDays = container.lenientDouble(.totalDays)
            approvedBy = container.lenient(PersonSummary.self, .approvedBy)
            employee = container.lenient(PersonSummary.self, .guard)
        }
    }

    /// The scheduled occurrence of a task, with the task's own id and texts.
    public struct ScheduledTask: Sendable, Hashable, Decodable {
        public var id: String?
        public var startDate: Date?
        public var status: Int?
        public var taskID: String?
        public var title: String?
        public var details: String?

        public init(
            id: String? = nil,
            startDate: Date? = nil,
            status: Int? = nil,
            taskID: String? = nil,
            title: String? = nil,
            details: String? = nil
        ) {
            self.id = id
            self.startDate = startDate
            self.status = status
            self.taskID = taskID
            self.title = title
            self.details = details
        }

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
            case startDate, status, task
        }

        private struct Task: Decodable {
            let id: String?
            let title: String?
            let details: String?

            private enum CodingKeys: String, CodingKey {
                case id = "_id"
                case title, description
            }

            init(from decoder: any Decoder) throws {
                let container = try decoder.container(keyedBy: CodingKeys.self)
                id = container.lenientID(.id)
                title = container.lenientString(.title)
                details = container.lenientString(.description)
            }
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            id = container.lenientID(.id)
            startDate = container.lenientDate(.startDate)
            status = container.lenientInt(.status)
            let task = container.lenient(Task.self, .task)
            taskID = task?.id
            title = task?.title
            details = task?.details
        }
    }

    /// A record named by its id and subject: a complaint or an incident report.
    public struct SubjectReference: Sendable, Hashable, Decodable {
        public var id: String?
        public var subject: String?

        public init(id: String? = nil, subject: String? = nil) {
            self.id = id
            self.subject = subject
        }

        private enum CodingKeys: String, CodingKey {
            case id, mongoID = "_id", subject
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            id = container.lenientID(.mongoID) ?? container.lenientID(.id)
            subject = container.lenientString(.subject)
        }
    }

    /// The support ticket of a ticket notification.
    public struct SupportTicket: Sendable, Hashable, Decodable {
        public var ticketID: String?
        public var subject: String?
        public var status: Int?
        /// The account type of whoever raised the ticket, as the server's number.
        public var requesterType: Int?

        public init(ticketID: String? = nil, subject: String? = nil, status: Int? = nil, requesterType: Int? = nil) {
            self.ticketID = ticketID
            self.subject = subject
            self.status = status
            self.requesterType = requesterType
        }

        private enum CodingKeys: String, CodingKey {
            case ticketId, subject, status, userType
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            ticketID = container.lenientID(.ticketId)
            subject = container.lenientString(.subject)
            status = container.lenientInt(.status)
            requesterType = container.lenientInt(.userType)
        }
    }

    /// The text of a broadcast in one language.
    public struct LocalizedContent: Sendable, Hashable, Decodable {
        public var title: String?
        public var body: String?

        public init(title: String? = nil, body: String? = nil) {
            self.title = title
            self.body = body
        }

        private enum CodingKeys: String, CodingKey {
            case title, description
        }

        public init(from decoder: any Decoder) throws {
            // A language whose entry is not an object simply has no text.
            guard let container = try? decoder.container(keyedBy: CodingKeys.self) else {
                title = nil
                body = nil
                return
            }
            title = container.lenientString(.title)
            body = container.lenientString(.description)
        }
    }

    public var id: String
    /// The server's `notificationType`, kept as sent so that a type this app version does
    /// not know is still listed.
    public var kindValue: Int?
    public var isRead: Bool
    public var createdAt: Date?
    /// The server's ready-made text, for the types that carry one.
    public var message: String?
    public var sender: PersonSummary?
    /// The sender's account type as the notification itself records it.
    public var senderType: AccountType?
    public var sosID: String?
    public var employeeID: String?
    public var attendanceID: String?
    public var selfieReminderID: String?
    public var deliveryID: String?
    public var profileRequestID: String?
    public var announcementID: String?
    public var policyID: String?
    public var penaltyID: String?
    public var complaintStatus: Int?
    public var taskStatus: Int?
    /// 1 for a late check-in, 2 for an early check-out.
    public var attendanceApprovalType: Int?
    public var address: Address?
    public var rejectionReason: String?
    public var leave: Leave?
    public var scheduledTask: ScheduledTask?
    public var schedulingFrom: Date?
    public var schedulingTo: Date?
    public var complaint: SubjectReference?
    public var supportTicket: SupportTicket?
    public var incidentReport: SubjectReference?
    /// The text of the SOS alert a response belongs to.
    public var sosMessage: String?
    public var siteName: String?
    /// The employee the notification is about, when that is not the sender.
    public var employeeName: String?
    /// The texts of a broadcast, by language code.
    public var contents: [String: LocalizedContent]
    /// The conversation a chat message push belongs to (`commonId`). Only a push carries
    /// it; the notification list opens the chat inbox.
    public var chatCommonID: String?
    /// Who sent the chat message (`senderId`), from a push.
    public var chatSenderID: String?

    public init(
        id: String,
        kind: NotificationKind? = nil,
        kindValue: Int? = nil,
        isRead: Bool = false,
        createdAt: Date? = nil,
        message: String? = nil,
        sender: PersonSummary? = nil,
        senderType: AccountType? = nil
    ) {
        self.id = id
        self.kindValue = kind?.rawValue ?? kindValue
        self.isRead = isRead
        self.createdAt = createdAt
        self.message = message
        self.sender = sender
        self.senderType = senderType
        self.contents = [:]
    }

    public var kind: NotificationKind? {
        kindValue.flatMap(NotificationKind.init(rawValue:))
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case notificationType, isRead, createdAt, message, sender, senderType
        case sosId, guardId, attendanceId, selfieReminderId, deliveryId
        case profileRequestId, profileUpdateRequest, requestId
        case announcementId, policyId, penaltyId
        case complainStatus, taskStatus
        case attendanceApproval, approvalType, attendanceApprovalType
        case address, rejectionReason
        case leaves, scheduledTask, schedulings, complains, supportTicketDetails, incidentReportDetails
        case sosDetails, siteDetails, guardDetails, contents
    }

    private struct Period: Decodable {
        let fromDate: Date?
        let toDate: Date?

        private enum CodingKeys: String, CodingKey {
            case fromDate, toDate
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            fromDate = container.lenientDate(.fromDate)
            toDate = container.lenientDate(.toDate)
        }
    }

    /// One text member of a joined record.
    private struct Named: Decodable {
        let name: String?
        let message: String?
        let type: Int?

        private enum CodingKeys: String, CodingKey {
            case name, message, type
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            name = container.lenientString(.name)
            message = container.lenientString(.message)
            type = container.lenientInt(.type)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(
                forKey: .id,
                in: container,
                debugDescription: "A notification needs an id."
            )
        }
        self.id = id
        kindValue = container.lenientInt(.notificationType)
        isRead = container.lenientBool(.isRead) ?? false
        createdAt = container.lenientDate(.createdAt)
        message = container.lenientString(.message)
        sender = container.lenient(PersonSummary.self, .sender)
        senderType = container.lenientInt(.senderType).map { AccountType(serverValue: $0) }
        sosID = container.lenientID(.sosId)
        employeeID = container.lenientID(.guardId)
        attendanceID = container.lenientID(.attendanceId)
        selfieReminderID = container.lenientID(.selfieReminderId)
        deliveryID = container.lenientID(.deliveryId)
        profileRequestID = container.lenientID(.profileRequestId)
            ?? container.lenientID(.profileUpdateRequest)
            ?? container.lenientID(.requestId)
        announcementID = container.lenientID(.announcementId)
        policyID = container.lenientID(.policyId)
        penaltyID = container.lenientID(.penaltyId)
        complaintStatus = container.lenientInt(.complainStatus)
        taskStatus = container.lenientInt(.taskStatus)
        attendanceApprovalType = container.lenient(Named.self, .attendanceApproval)?.type
            ?? container.lenientInt(.approvalType)
            ?? container.lenientInt(.attendanceApprovalType)
        address = container.lenient(Address.self, .address)
        rejectionReason = container.lenientString(.rejectionReason)
        leave = container.lenient(Leave.self, .leaves)
        scheduledTask = container.lenient(ScheduledTask.self, .scheduledTask)
        let scheduling = container.lenient(Period.self, .schedulings)
        schedulingFrom = scheduling?.fromDate
        schedulingTo = scheduling?.toDate
        complaint = container.lenient(SubjectReference.self, .complains)
        supportTicket = container.lenient(SupportTicket.self, .supportTicketDetails)
        incidentReport = container.lenient(SubjectReference.self, .incidentReportDetails)
        sosMessage = container.lenient(Named.self, .sosDetails)?.message
        siteName = container.lenient(Named.self, .siteDetails)?.name
        employeeName = container.lenient(Named.self, .guardDetails)?.name
        contents = container.lenient([String: LocalizedContent].self, .contents) ?? [:]
    }
}
