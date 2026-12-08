import Foundation
import Observation
import MahamCore

/// The one field of the approval sheet that can be missing.
public enum SupportTicketAssignField: Sendable, Hashable {
    case assignee
}

/// The approval sheet of a support ticket (Flutter `_ApproveTicketDialog`): the company
/// approves a guard's or a site's ticket, or gives an escalated one a new assignee. It goes
/// to a company role (optionally to some of its members), to the site supervisor of a
/// guard's site, or to Site Management, with optional notes.
@MainActor
@Observable
public final class SupportTicketAssignModel {
    public static let notesLimit = 500

    public let ticket: SupportTicket
    public let assignTypes: [SupportTicketAssignType]
    public private(set) var assignType: SupportTicketAssignType = .role
    public private(set) var roles: [AssignableRole] = []
    public private(set) var isLoadingRoles = false
    public private(set) var selectedRole: AssignableRole?
    public private(set) var members: [RoleMember] = []
    public private(set) var isLoadingMembers = false
    public private(set) var selectedMemberIDs: [String] = []
    public private(set) var sites: [ComplaintAssignee] = []
    public private(set) var supervisors: [ComplaintAssignee] = []
    public private(set) var isLoadingSites = false
    /// The site's name as the server gave it, for the read-only field.
    public private(set) var siteName = ""
    public private(set) var siteLoadFailed = false
    public private(set) var selectedSiteID = ""
    public private(set) var selectedSupervisorID = ""
    public private(set) var notes: String
    public private(set) var assigneeError: DisplayText?
    /// A tap without an assignee goes back to the field with a warning tap.
    public private(set) var check = FormCheck<SupportTicketAssignField>()
    public private(set) var isSubmitting = false
    public private(set) var failure: DisplayText?
    /// Set once the server accepted; the sheet closes.
    public private(set) var isFinished = false

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tickets: any SupportTicketRepository

    public init(ticket: SupportTicket, messages: MessageCenter, tickets: any SupportTicketRepository) {
        self.ticket = ticket
        let creator = ticket.creatorType ?? .unknown
        var types: [SupportTicketAssignType] = [.role]
        if creator == .guard { types.append(.siteSupervisor) }
        if creator == .guard || creator == .siteSupervisor { types.append(.siteManagement) }
        self.assignTypes = types
        self.notes = ticket.assignmentNotes?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.messages = messages
        self.tickets = tickets
    }

    /// Reassigning an escalated ticket rather than approving a new one.
    public var isReassignment: Bool {
        ticket.reviewStatus == SupportTicketReviewStatus.escalated.rawValue
    }

    public var title: LKey { isReassignment ? .assignTicket : .approveTicket }

    /// The choice of assignee type, for a guard's, a site's or a site supervisor's ticket.
    public var showsAssignTypes: Bool {
        [AccountType.guard, .siteManagement, .siteSupervisor].contains(ticket.creatorType ?? .unknown)
    }

    // MARK: Loading

    /// Loads the roles and chooses the role the ticket was raised for, once.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        await loadRoles()
        await chooseOriginalRole()
    }

    private func loadRoles() async {
        isLoadingRoles = true
        defer { isLoadingRoles = false }
        roles = (try? await tickets.roles()) ?? []
    }

    /// The ticket's role, by name and else by id. A role the list does not offer is still
    /// chosen, as the Flutter sheet does.
    private func chooseOriginalRole() async {
        let roleID = ticket.assignToRoleID ?? ""
        let roleName = SupportTicketRules.filled(ticket.assignToRoleData?.roleName ?? ticket.assignToRoleData?.name)
        if let roleName {
            let found = roles.first { $0.roleName == roleName } ?? AssignableRole(id: roleID, roleName: roleName)
            await selectRole(found)
            return
        }
        guard !roleID.isEmpty else { return }
        await selectRole(roles.first { $0.id == roleID } ?? AssignableRole(id: roleID))
    }

    // MARK: Choices

    public func selectAssignType(_ type: SupportTicketAssignType) async {
        guard assignTypes.contains(type) else { return }
        assigneeError = nil
        selectedRole = nil
        selectedSupervisorID = ""
        selectedSiteID = ""
        siteName = ""
        members = []
        selectedMemberIDs = []
        assignType = type
        switch type {
        case .role:
            if roles.isEmpty && !isLoadingRoles {
                await loadRoles()
            }
        case .siteSupervisor, .siteManagement:
            await loadSites()
        }
    }

    private func loadSites() async {
        isLoadingSites = true
        siteLoadFailed = false
        sites = []
        supervisors = []
        defer { isLoadingSites = false }
        guard let id = ticket.ticketID, let options = try? await tickets.siteOptions(ticketID: id) else {
            siteLoadFailed = true
            return
        }
        sites = options.sites
        supervisors = options.supervisors
        selectedSiteID = sites.count == 1 ? (sites[0].id ?? "") : ""
        selectedSupervisorID = supervisors.count == 1 ? (supervisors[0].id ?? "") : ""
        siteName = sites.count == 1 ? (sites[0].name ?? "") : ""
    }

    public func selectRole(id: String) async {
        guard let role = roles.first(where: { $0.id == id }) else { return }
        await selectRole(role)
    }

    private func selectRole(_ role: AssignableRole) async {
        assigneeError = nil
        selectedRole = role
        members = []
        selectedMemberIDs = []
        guard !role.id.isEmpty, role.hasSupportPermission else { return }
        isLoadingMembers = true
        defer { isLoadingMembers = false }
        let found = (try? await tickets.members(roleID: role.id)) ?? []
        guard selectedRole?.id == role.id else { return }
        members = found
    }

    public func toggleMember(id: String) {
        guard !id.isEmpty else { return }
        if let index = selectedMemberIDs.firstIndex(of: id) {
            selectedMemberIDs.remove(at: index)
        } else {
            selectedMemberIDs.append(id)
        }
    }

    public func selectSupervisor(id: String) {
        assigneeError = nil
        selectedSupervisorID = id
    }

    public func selectSite(id: String) {
        assigneeError = nil
        selectedSiteID = id
        siteName = sites.first { $0.id == id }?.name ?? ""
    }

    public func setNotes(_ text: String) {
        notes = String(text.prefix(Self.notesLimit))
    }

    // MARK: What the sheet shows

    public var roleLacksPermission: Bool {
        selectedRole.map { !$0.hasSupportPermission } ?? false
    }

    public var roleHasNoMembers: Bool {
        guard let selectedRole, selectedRole.hasSupportPermission else { return false }
        return !isLoadingMembers && members.isEmpty
    }

    /// A site supervisor's ticket names several sites to choose from.
    public var choosesSite: Bool {
        assignType == .siteManagement && ticket.creatorType == .siteSupervisor && sites.count > 1
    }

    public var canSubmit: Bool {
        guard !isSubmitting else { return false }
        if assignType == .role && selectedRole != nil && (roleLacksPermission || roleHasNoMembers) { return false }
        return true
    }

    // MARK: Submitting

    /// Checks the assignee (Flutter `_onApproveTap`), then approves or reassigns.
    public func submit() async {
        guard canSubmit else { return }
        assigneeError = nil
        failure = nil
        switch assignType {
        case .role where selectedRole == nil:
            assigneeError = .key(.pleaseSelectSupervisorRole)
        case .siteSupervisor where selectedSupervisorID.isEmpty || isLoadingSites:
            assigneeError = .key(.pleaseSelectSiteSupervisor)
        case .siteManagement where selectedSiteID.isEmpty
            && (isReassignment || (ticket.creatorType == .siteSupervisor && sites.count > 1)):
            assigneeError = .key(.pleaseSelectSiteManagement)
        default:
            break
        }
        guard check.attempt(assigneeError == nil ? [] : [.assignee]), let ticketID = ticket.ticketID else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        let assignment = SupportTicketAssignment(
            ticketID: ticketID,
            assignType: assignType,
            assignTo: assigneeID,
            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
            memberIDs: assignType == .role ? selectedMemberIDs : []
        )
        do {
            if isReassignment {
                try await tickets.assign(assignment)
            } else {
                try await tickets.approve(assignment)
            }
            messages.showSuccess(.key(isReassignment ? .assignTicketSuccess : .approveTicketSuccess))
            isFinished = true
        } catch {
            if error is CancellationError { return }
            let failed = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if !failed.isSilent {
                failure = failed.displayText
            }
        }
    }

    private var assigneeID: String {
        switch assignType {
        case .role: return selectedRole?.id ?? ""
        case .siteSupervisor: return selectedSupervisorID
        case .siteManagement: return selectedSiteID
        }
    }
}

/// One step of a ticket's history, as the timeline shows it.
public struct SupportTicketHistoryRow: Sendable, Hashable, Identifiable {
    public enum Tone: Sendable, Hashable {
        case success
        case neutral
        case pending
        case info
    }

    public let id: Int
    public let title: DisplayText
    public let description: DisplayText
    /// The escalation's notes.
    public let notes: String?
    /// Who acted, and when.
    public let footer: String
    public let tone: Tone
}

/// A ticket's history (Flutter `_TicketHistoryDialog`).
@MainActor
@Observable
public final class SupportTicketHistoryModel {
    public let ticket: SupportTicket
    public private(set) var phase: LoadPhase = .idle
    public private(set) var rows: [SupportTicketHistoryRow] = []

    @ObservationIgnored private let tickets: any SupportTicketRepository
    @ObservationIgnored private let clock: CompanyClock

    public init(ticket: SupportTicket, tickets: any SupportTicketRepository, clock: CompanyClock) {
        self.ticket = ticket
        self.tickets = tickets
        self.clock = clock
    }

    public func load() async {
        phase = .loading
        do {
            let entries = try await tickets.history(ticketID: ticket.ticketID ?? "")
            rows = entries.enumerated().map { Self.row($0.element, index: $0.offset, clock: clock) }
            phase = .loaded
        } catch {
            // The Flutter dialog shows an empty history when the request fails.
            rows = []
            phase = .loaded
        }
    }

    static func row(_ entry: SupportTicketHistoryEntry, index: Int, clock: CompanyClock) -> SupportTicketHistoryRow {
        let action = entry.action?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let assignName = "\(entry.actionAssign?.name ?? "-") (\(entry.actionAssign?.type ?? "null"))"
        let title: DisplayText
        let tone: SupportTicketHistoryRow.Tone
        var description: DisplayText?
        switch action {
        case "TICKET_CREATED":
            title = .key(.ticketCreatedHistory)
            tone = .success
            description = .key(.ticketCreatedHistoryDesc)
        case "APPROVED":
            title = .key(.ticketApprovedHistory)
            tone = .success
            description = .key(.ticketApprovedHistoryDesc, [assignName])
        case "ASSIGNED":
            title = .key(.assigned)
            tone = .success
        case "REASSIGNED":
            title = .key(.reassigned)
            tone = .neutral
            description = .key(.ticketReassignedHistoryDesc, [assignName])
        case "ESCALATED":
            title = .key(.escalated)
            tone = .pending
            description = .key(.ticketEscalatedHistoryDesc)
        case "CLOSED":
            title = .key(.closed)
            tone = .info
            description = .key(.ticketResolvedHistoryDesc)
        default:
            title = .verbatim(entry.action ?? "-")
            tone = .info
        }
        if let own = entry.description, !own.isEmpty {
            description = .verbatim(own)
        }
        let notes = action == "ESCALATED" ? SupportTicketRules.filled(entry.notes) : nil
        let date = entry.createdAt.map { clock.text($0, pattern: "dd MMM yyyy, hh:mm a") } ?? "-"
        return SupportTicketHistoryRow(
            id: index,
            title: title,
            description: description ?? .verbatim(entry.description ?? "-"),
            notes: notes,
            footer: "\(entry.actionBy?.name ?? "System")  |  \(date)",
            tone: tone
        )
    }
}
