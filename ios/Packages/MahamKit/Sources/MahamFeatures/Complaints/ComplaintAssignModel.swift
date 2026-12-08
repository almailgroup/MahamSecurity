import Foundation
import Observation
import MahamCore

/// The approval sheet's field that can be missing or wrong: who the complaint goes to.
public enum ComplaintAssignField: Hashable, Sendable {
    case assignee
}

/// The approval sheet of a complaint (Flutter `_ApproveComplaintDialog`): the company
/// approves a complaint that waits for review, or gives an escalated one a new assignee.
/// It goes to a role (optionally to some of its members), to the site supervisor of a
/// guard's site, or to Site Management, with optional notes.
@MainActor
@Observable
public final class ComplaintAssignModel {
    public static let notesLimit = 500

    public let complaint: Complaint
    /// Reassigning an escalated complaint rather than approving a new one.
    public let isReassignment: Bool
    public let assignTypes: [ComplaintAssignType]
    public private(set) var assignType: ComplaintAssignType = .role
    public private(set) var roles: [AssignableRole] = []
    public private(set) var isLoadingRoles = false
    public private(set) var selectedRole: AssignableRole?
    /// The name of the role the complaint was raised for, when that role cannot take it.
    public private(set) var unavailableOriginalRole: String?
    public private(set) var members: [RoleMember] = []
    public private(set) var isLoadingMembers = false
    public private(set) var selectedMemberIDs: [String] = []
    public private(set) var sites: [ComplaintAssignee] = []
    public private(set) var supervisors: [ComplaintAssignee] = []
    public private(set) var isLoadingSites = false
    public private(set) var selectedSiteID = ""
    public private(set) var selectedSupervisorID = ""
    public private(set) var notes: String
    public private(set) var assigneeError: DisplayText?
    public private(set) var isSubmitting = false
    /// Scrolls to the assignee and gives a warning tap when it is missing or cannot take
    /// the complaint.
    public private(set) var check = FormCheck<ComplaintAssignField>()
    /// Why the last attempt failed, shown in the sheet.
    public private(set) var failure: DisplayText?
    /// Set once the server accepted; the sheet closes.
    public private(set) var isFinished = false

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let complaints: any ComplaintRepository

    public init(complaint: Complaint, isReassignment: Bool, messages: MessageCenter, complaints: any ComplaintRepository) {
        self.complaint = complaint
        self.isReassignment = isReassignment
        var types: [ComplaintAssignType] = [.role]
        if complaint.kind == .employee {
            types.append(.siteSupervisor)
        }
        if complaint.kind == .employee || complaint.kind == .siteSupervisor {
            types.append(.siteManagement)
        }
        self.assignTypes = types
        self.notes = complaint.assignmentNotes?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.messages = messages
        self.complaints = complaints
    }

    public var title: LKey { isReassignment ? .assignComplaint : .approveComplaint }

    public var submitTitle: LKey { isReassignment ? .reassign : .approve }

    public var helperText: LKey {
        complaint.kind == .employee ? .approveTicketAssignmentHelper : .complaintApproveAssignmentHelper
    }

    /// The choice of assignee type appears only when there is more than one.
    public var showsAssignTypes: Bool { assignTypes.count > 1 }

    // MARK: Loading

    /// Loads the roles and chooses the role the complaint was raised for, once.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        await loadRoles()
        await chooseOriginalRole()
    }

    private func loadRoles() async {
        isLoadingRoles = true
        defer { isLoadingRoles = false }
        roles = (try? await complaints.roles()) ?? []
    }

    /// The role of the complaint, by name and else by id. A role that is not on offer, or
    /// lacks the complaint permissions, is named in a warning instead.
    private func chooseOriginalRole() async {
        let name = ComplaintRules.filled(complaint.assignToRole?.roleName)
        let found: AssignableRole?
        if let name {
            found = roles.first { $0.roleName == name }
        } else if let id = ComplaintRules.filled(complaint.assignToRoleID) {
            found = roles.first { $0.id == id }
        } else {
            return
        }
        guard let found, found.hasComplaintPermission else {
            unavailableOriginalRole = name ?? found?.roleName ?? ""
            return
        }
        await selectRole(found)
    }

    // MARK: Choices

    public func selectAssignType(_ type: ComplaintAssignType) async {
        guard assignTypes.contains(type) else { return }
        assigneeError = nil
        unavailableOriginalRole = nil
        selectedRole = nil
        selectedSiteID = ""
        selectedSupervisorID = ""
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
        sites = []
        supervisors = []
        defer { isLoadingSites = false }
        guard let options = try? await complaints.siteOptions(complaintID: complaint.id) else { return }
        sites = options.sites
        supervisors = options.supervisors
        selectedSiteID = sites.count == 1 ? (sites[0].id ?? "") : ""
        selectedSupervisorID = supervisors.count == 1 ? (supervisors[0].id ?? "") : ""
    }

    public func selectRole(id: String) async {
        guard let role = roles.first(where: { $0.id == id }) else { return }
        await selectRole(role)
    }

    private func selectRole(_ role: AssignableRole) async {
        assigneeError = nil
        unavailableOriginalRole = nil
        selectedRole = role
        members = []
        selectedMemberIDs = []
        guard role.hasComplaintPermission else { return }
        isLoadingMembers = true
        defer { isLoadingMembers = false }
        let found = (try? await complaints.members(roleID: role.id)) ?? []
        // An answer for a role that is no longer chosen is dropped.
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

    public func selectSite(id: String) {
        assigneeError = nil
        if assignType == .siteManagement {
            selectedSiteID = id
        } else {
            selectedSupervisorID = id
        }
    }

    public func setNotes(_ text: String) {
        notes = String(text.prefix(Self.notesLimit))
    }

    // MARK: What the sheet shows

    /// The chosen role lacks the complaint permissions.
    public var roleLacksPermission: Bool {
        selectedRole.map { !$0.hasComplaintPermission } ?? false
    }

    /// The chosen role has nobody to take the complaint.
    public var roleHasNoMembers: Bool {
        guard let selectedRole, selectedRole.hasComplaintPermission else { return false }
        return !isLoadingMembers && members.isEmpty
    }

    /// The site supervisors or the sites to choose from.
    public var siteChoices: [ComplaintAssignee] {
        assignType == .siteManagement ? sites : supervisors
    }

    public var selectedSiteChoiceID: String {
        assignType == .siteManagement ? selectedSiteID : selectedSupervisorID
    }

    public var siteFieldTitle: LKey {
        assignType == .siteManagement ? .sitesManagement : .siteSupervisor
    }

    public var siteFieldPrompt: LKey {
        assignType == .siteManagement ? .selectSiteManagement : .selectSiteSupervisor
    }

    public var noSiteChoiceText: LKey {
        assignType == .siteSupervisor ? .noSiteSupervisorForEmployeeSite : .noDataFound
    }

    /// The chosen role cannot take the complaint: its field says why.
    var isRoleRefused: Bool {
        assignType == .role && selectedRole != nil && (roleLacksPermission || roleHasNoMembers)
    }

    /// False while the chosen role cannot take the complaint; a tap then points at the
    /// role instead of sending.
    public var canSubmit: Bool {
        !isSubmitting && !isRoleRefused
    }

    // MARK: Submitting

    /// Checks the assignee (Flutter `_onSubmitTap`), then approves or reassigns.
    public func submit() async {
        guard !isSubmitting else { return }
        assigneeError = nil
        failure = nil
        switch assignType {
        case .role where selectedRole == nil:
            assigneeError = .key(.pleaseSelectSupervisorRole)
        case .siteSupervisor where selectedSupervisorID.isEmpty || isLoadingSites:
            assigneeError = .key(.pleaseSelectSiteSupervisor)
        case .siteManagement where selectedSiteID.isEmpty && complaint.kind == .siteSupervisor && sites.count != 1:
            assigneeError = .key(.pleaseSelectSiteManagement)
        default:
            break
        }
        guard check.attempt(FormCheck.failing((.assignee, assigneeError != nil || isRoleRefused))) else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        let assignment = ComplaintAssignment(
            complaintID: complaint.id,
            assignType: assignType,
            assignTo: assigneeID,
            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
            memberIDs: assignType == .role ? selectedMemberIDs : []
        )
        do {
            if isReassignment {
                try await complaints.reassign(assignment)
            } else {
                try await complaints.approve(assignment)
            }
            messages.showSuccess(.key(isReassignment ? .assignComplaintSuccess : .approveComplaintSuccess))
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
