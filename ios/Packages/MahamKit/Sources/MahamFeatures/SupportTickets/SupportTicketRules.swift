import Foundation
import MahamCore

/// Who may see, answer and close a support ticket (Flutter `support_ticket_flow.dart`).
/// Site Management cannot sign in to the app, so its branches are left out.
public enum SupportTicketRules {
    /// The viewer, as far as the rules need them.
    public struct Viewer: Sendable, Hashable {
        public let type: AccountType
        public let id: String?
        public let roleID: String?
        public let access: AccessControl

        public init(type: AccountType, id: String?, roleID: String?, access: AccessControl) {
            self.type = type
            self.id = id
            self.roleID = roleID
            self.access = access
        }

        var isCompanySide: Bool { type == .company || type == .companyRole }

        func allows(_ key: PermissionKey) -> Bool { access.allows(key) }
    }

    /// The conversation opens for field staff always, for the company on its own tickets,
    /// and on everyone else's once the company has reviewed them (Flutter
    /// `canShowSupportTicketChat`).
    public static func canShowChat(reviewStatus: Int?, ticketUserType: Int?, viewer: AccountType) -> Bool {
        if viewer == .guard || viewer == .siteSupervisor { return true }
        let isCompanyTicket = ticketUserType == AccountType.company.serverValue || ticketUserType == AccountType.companyRole.serverValue
        if (viewer == .company || viewer == .companyRole) && isCompanyTicket { return true }
        guard let reviewStatus else { return true }
        return reviewStatus != SupportTicketReviewStatus.pendingReview.rawValue
    }

    /// The list's chat button, which a Company role also needs `supervisor_support_ticket_view_chat` for.
    public static func canOpenChat(_ ticket: SupportTicket, viewer: Viewer) -> Bool {
        guard canShowChat(reviewStatus: ticket.reviewStatus, ticketUserType: ticket.userType, viewer: viewer.type) else {
            return false
        }
        return !(viewer.type == .companyRole && !viewer.allows(.supervisorSupportTicketViewChat))
    }

    /// Whether a message is drawn on the viewer's side (Flutter
    /// `isSupportTicketMessageOnViewerSide`): the ticket's creator stays on the far side
    /// for the company and admins watching a guard's or a site's ticket.
    public static func isOnViewerSide(messageUserType: Int?, viewerUserType: Int?, ticketCreatorUserType: Int?) -> Bool {
        func isAdmin(_ type: Int?) -> Bool { type == 1 || type == 2 }
        func isCompany(_ type: Int?) -> Bool { type == 3 || type == 4 }
        let creatorIsLowerLevel = ticketCreatorUserType == 5 || ticketCreatorUserType == 6 || ticketCreatorUserType == 8
        let viewerIsObserver = (isCompany(viewerUserType) || isAdmin(viewerUserType)) && creatorIsLowerLevel
        if viewerIsObserver { return messageUserType != ticketCreatorUserType }
        return messageUserType == viewerUserType
            || (isAdmin(messageUserType) && isAdmin(viewerUserType))
            || (isCompany(messageUserType) && isCompany(viewerUserType))
    }

    /// The company only watches a ticket it approved, or an escalated one that has an
    /// assignee.
    public static func companyIsViewOnly(_ ticket: SupportTicket) -> Bool {
        if ticket.reviewStatus == SupportTicketReviewStatus.approved.rawValue { return true }
        guard ticket.reviewStatus == SupportTicketReviewStatus.escalated.rawValue else { return false }
        return hasAssignee(ticket)
    }

    private static func hasAssignee(_ ticket: SupportTicket) -> Bool {
        !(ticket.assignToRoleID ?? "").isEmpty
            || !(ticket.assignToSiteManagementID ?? "").isEmpty
            || !(ticket.assignToSiteSupervisorID ?? "").isEmpty
    }

    /// The close button (Flutter `canCloseSupportTicket`).
    public static func canClose(_ ticket: SupportTicket, viewer: Viewer) -> Bool {
        if ticket.status == SupportTicketStatus.closed.rawValue { return false }
        switch viewer.type {
        case .company: return !companyIsViewOnly(ticket)
        case .companyRole: return viewer.allows(.supervisorSupportTicketClose)
        case .siteSupervisor:
            guard let assignee = ticket.assignToSiteSupervisorID else { return false }
            return assignee == viewer.id
        default: return false
        }
    }

    /// The ticket is assigned to the viewer, alone or through their role (Flutter
    /// `viewerIsAssignedSupportTicket`).
    public static func isAssigned(_ ticket: SupportTicket, viewer: Viewer) -> Bool {
        guard let viewerID = viewer.id, !viewerID.isEmpty else { return false }
        if ticket.assignToUserIDs.contains(viewerID) { return true }
        switch viewer.type {
        case .siteSupervisor:
            return ticket.assignToSiteSupervisorID != nil && ticket.assignToSiteSupervisorID == viewerID
        case .companyRole:
            guard ticket.assignToUserIDs.isEmpty else { return false }
            if let assignType = ticket.assignType, assignType != SupportTicketAssignType.role.rawValue { return false }
            guard let roleID = viewer.roleID, !roleID.isEmpty, let assigned = ticket.assignToRoleID else { return false }
            return assigned == roleID
        default:
            return false
        }
    }

    /// The composer (Flutter `canSendSupportTicketMessage`).
    public static func canSend(_ ticket: SupportTicket, viewer: Viewer) -> Bool {
        if ticket.status == SupportTicketStatus.closed.rawValue { return false }
        if isAssigned(ticket, viewer: viewer) { return true }
        if viewer.type == .company && companyIsViewOnly(ticket) { return false }
        if viewer.type == .companyRole {
            let restrictedCreator = ticket.userType == AccountType.guard.serverValue || ticket.userType == AccountType.siteManagement.serverValue
            if restrictedCreator && !viewer.allows(.supervisorSupportTicketSendMessage) { return false }
        }
        return canShowChat(reviewStatus: ticket.reviewStatus, ticketUserType: ticket.userType, viewer: viewer.type)
    }

    /// "Assigned To" on a guard's or a site's ticket (Flutter `ticketAssignedToLabel`).
    public static func assignedToLabel(_ ticket: SupportTicket) -> ComposedText {
        let review = ticket.reviewStatus
        if review == nil || review == SupportTicketReviewStatus.pendingReview.rawValue {
            if let roleName = filled(ticket.assignToRoleData?.roleName) { return .verbatim(roleName) }
            return .key(.pendingApproval)
        }
        guard review == SupportTicketReviewStatus.approved.rawValue || review == SupportTicketReviewStatus.escalated.rawValue else {
            return .verbatim("-")
        }
        if let assignedTo = filled(ticket.assignedTo) { return .verbatim(assignedTo) }
        if let roleName = filled(ticket.assignToRoleData?.roleName) { return .verbatim(roleName) }
        if let supervisor = filled(ticket.assignToSiteSupervisorData?.name) {
            return .joined([.key(.siteSupervisor), .verbatim(": " + supervisor)])
        }
        if let site = filled(ticket.assignToSiteManagementData?.name) {
            return .joined([.key(.sitesManagement), .verbatim(": " + site)])
        }
        return .verbatim("-")
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}

public extension SupportTicketStatus {
    var title: LKey {
        switch self {
        case .closed: return .closed
        case .pending: return .pending
        case .responded: return .responded
        }
    }
}

public extension SupportTicketReviewStatus {
    var title: LKey {
        switch self {
        case .pendingReview: return .pendingReview
        case .approved: return .approved
        case .escalated: return .escalated
        }
    }
}

public extension SupportTicketAssignType {
    var title: LKey {
        switch self {
        case .role: return .member
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        }
    }
}
