import Foundation
import Observation
import MahamCore

/// The one field of the answer sheet that can be missing.
public enum IncidentResponseField: Sendable, Hashable {
    case response
}

/// The answer sheet of a report (Flutter `_CompanyIncidentResponseDialog` and
/// `CompanyIncidentResponseFormCubit`): the company side, or a site supervisor for the
/// site side, records an action, a response and up to five files.
@MainActor
@Observable
public final class IncidentResponseModel {
    public static let responseLimit = 500

    static let responseRule = ExtraInputRule(minLength: 2, maxLength: 500)
    static let untouchedResponseRule = ExtraInputRule(minLength: 2, maxLength: 10_000)

    public let report: IncidentReport
    /// A site supervisor answers for the site side.
    public let isSiteSide: Bool
    /// The side has answered past pending before: the form changes that step.
    public let isUpdate: Bool
    public let actions: [IncidentAction]
    public private(set) var action: IncidentAction
    public private(set) var response: String
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    public private(set) var isSaving = false
    public private(set) var failure: DisplayText?
    /// Set once the server accepted; the sheet closes.
    public private(set) var isFinished = false
    public private(set) var check = FormCheck<IncidentResponseField>()

    @ObservationIgnored private var isResponseEdited = false
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let reports: any IncidentReportRepository
    @ObservationIgnored private let uploads: any UploadRepository

    public init(
        report: IncidentReport,
        session: SessionStore,
        messages: MessageCenter,
        reports: any IncidentReportRepository,
        uploads: any UploadRepository
    ) {
        self.report = report
        let isSiteSide = session.accountType == .siteSupervisor
        self.isSiteSide = isSiteSide
        let isUpdate = isSiteSide ? report.isSiteResponseEdit : report.isCompanyResponseEdit
        self.isUpdate = isUpdate
        let actions: [IncidentAction] = isUpdate ? [.underInvestigation, .close] : IncidentAction.allCases
        self.actions = actions
        // The side's own latest answer fills the form; the shown action is the one sent.
        let latest = isSiteSide ? report.visibleSiteResponses.first : report.visibleCompanyResponses.first
        let stored = IncidentAction(serverText: latest?.action ?? (isSiteSide ? report.siteStatus : report.companyStatus))
            ?? .pending
        self.action = actions.contains(stored) ? stored : (actions.first ?? .pending)
        self.response = latest?.response ?? ""
        self.storedDocuments = latest?.documents ?? []
        self.messages = messages
        self.reports = reports
        self.uploads = uploads
    }

    public var submitTitle: LKey { isUpdate ? .updateIncidentReportResponse : .addIncidentReportResponse }

    public func selectAction(_ action: IncidentAction) {
        guard actions.contains(action) else { return }
        self.action = action
    }

    public func setResponse(_ text: String) {
        response = String(text.prefix(Self.responseLimit))
        isResponseEdited = true
    }

    private var responseFailure: ExtraInputFailure? {
        (isResponseEdited ? Self.responseRule : Self.untouchedResponseRule).failure(for: response)
    }

    /// Shown once the response was typed in, or the button tapped.
    public var responseError: DisplayText? {
        let message = responseFailure.map { (failure: ExtraInputFailure) in Self.responseRule.message(for: failure) }
        return check.shows(message, early: isResponseEdited)
    }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    /// How many more files the form takes.
    public var remainingFiles: Int { max(0, IncidentFiles.maxFiles - fileCount) }

    /// False, with the reason shown in the sheet, once the answer has five files.
    public func mayAddFiles() -> Bool {
        guard fileCount < IncidentFiles.maxFiles else {
            failure = FilePickRules.countLimit(IncidentFiles.maxFiles)
            return false
        }
        return true
    }

    /// Keeps the files the rules admit; the sheet says why the others were left out.
    public func addFiles(_ picked: [PickedFile]) {
        let outcome = IncidentFiles.rules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        failure = outcome.messages.last
    }

    public func removeNewFile(id: PickedFile.ID) {
        newFiles.removeAll { $0.id == id }
    }

    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        storedDocuments.remove(at: index)
    }

    // MARK: Saving

    /// The answer is complete and may be sent now.
    public var canSubmit: Bool { !isSaving && responseFailure == nil }

    /// Uploads the new files and records the answer, with the earlier files that were
    /// kept. The response is measured with its full rule from the first tap.
    public func submit() async {
        guard !isSaving, !isFinished else { return }
        isResponseEdited = true
        guard check.attempt(responseFailure == nil ? [] : [.response]) else { return }
        isSaving = true
        failure = nil
        defer { isSaving = false }
        do {
            let uploaded = try await DocumentUploads.upload(newFiles, with: uploads).map(IncidentFiles.uploaded)
            let draft = IncidentResponseDraft(
                reportID: report.id,
                action: action,
                response: response.trimmingCharacters(in: .whitespacesAndNewlines),
                documents: storedDocuments.compactMap(IncidentFiles.kept) + uploaded
            )
            if isSiteSide {
                try await reports.addSiteResponse(draft)
            } else {
                try await reports.addCompanyResponse(draft)
            }
            messages.showSuccess(.key(isUpdate ? .incidentReportResponseUpdatedSuccessfully : .incidentReportResponseAddedSuccessfully))
            isFinished = true
        } catch {
            if error is CancellationError { return }
            let failed = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if !failed.isSilent {
                failure = failed.displayText
            }
        }
    }
}

/// The assignment sheet of a report (Flutter `_AssignIncidentReportDialog` and
/// `IncidentReportAssignCubit`): to members of a company role, or to the report's Site
/// Management, with optional notes.
@MainActor
@Observable
public final class IncidentAssignModel {
    /// The fields of the sheet that can be missing, in the order of the sheet.
    public enum Field: Sendable, Hashable, CaseIterable {
        case site
        case role
        case members
    }

    public enum Target: Sendable, Hashable, CaseIterable {
        case role
        case siteManagement

        public var title: LKey {
            switch self {
            case .role: return .companyRole
            case .siteManagement: return .sitesManagement
            }
        }
    }

    public let report: IncidentReport
    public let targets: [Target] = Target.allCases
    public private(set) var target: Target
    public private(set) var roles: [AssignableRole] = []
    public private(set) var isLoadingRoles = false
    public private(set) var selectedRole: AssignableRole?
    public private(set) var members: [RoleMember] = []
    public private(set) var isLoadingMembers = false
    public private(set) var selectedMemberIDs: [String] = []
    public private(set) var sites: [SiteOption] = []
    public private(set) var isLoadingSites = false
    public private(set) var selectedSiteID = ""
    public var notes: String = ""
    public private(set) var isSubmitting = false
    public private(set) var failure: DisplayText?
    /// Set once the server accepted; the sheet closes.
    public private(set) var isFinished = false
    public private(set) var check = FormCheck<Field>()

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let reports: any IncidentReportRepository

    public init(report: IncidentReport, messages: MessageCenter, reports: any IncidentReportRepository) {
        self.report = report
        self.target = report.assignType == AccountType.siteManagement.serverValue ? .siteManagement : .role
        self.messages = messages
        self.reports = reports
    }

    /// The site the report belongs to, which it can only be assigned to.
    public var knownSiteID: String { IncidentText.filled(report.site?.id) ?? "" }

    public var knownSiteName: String { IncidentText.filled(report.site?.name) ?? knownSiteID }

    public var hasKnownSite: Bool { !knownSiteID.isEmpty }

    public var hint: LKey { target == .siteManagement ? .incidentAssignSiteHint : .incidentAssignTypeHint }

    /// Loads the roles, and the sites when the sheet opens on Site Management, once.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        async let sitesLoaded: Void = loadSitesIfNeeded()
        await loadRoles()
        await sitesLoaded
    }

    private func loadRoles() async {
        guard roles.isEmpty, !isLoadingRoles else { return }
        isLoadingRoles = true
        defer { isLoadingRoles = false }
        roles = (try? await reports.roles()) ?? []
    }

    private func loadSitesIfNeeded() async {
        guard target == .siteManagement, !hasKnownSite, sites.isEmpty, !isLoadingSites else { return }
        isLoadingSites = true
        defer { isLoadingSites = false }
        sites = (try? await reports.activeSites()) ?? []
    }

    public func selectTarget(_ target: Target) async {
        guard target != self.target else { return }
        self.target = target
        selectedMemberIDs = []
        members = []
        selectedSiteID = ""
        if target == .siteManagement {
            selectedRole = nil
            await loadSitesIfNeeded()
        } else {
            await loadRoles()
        }
    }

    public func selectSite(id: String) {
        selectedSiteID = id
    }

    public func selectRole(id: String) async {
        guard let role = roles.first(where: { $0.id == id }) else { return }
        selectedRole = role
        selectedMemberIDs = []
        members = []
        isLoadingMembers = true
        defer { isLoadingMembers = false }
        let found = (try? await reports.members(roleID: role.id)) ?? []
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

    /// The role's name, marked when it lacks the incident report permissions.
    public func roleLabel(_ role: AssignableRole) -> DisplayText {
        let name = role.roleName ?? ""
        return role.hasIncidentPermission ? .verbatim(name) : .key(.incidentRoleWithoutPermission, [name])
    }

    /// The message under a field once "Assign" was tapped without it.
    public func error(for field: Field) -> DisplayText? {
        check.shows(failure(of: field))
    }

    func failure(of field: Field) -> DisplayText? {
        switch field {
        case .site:
            return target == .siteManagement && !hasKnownSite && selectedSiteID.isEmpty ? .key(.pleaseSelectSiteManagement) : nil
        case .role:
            return target == .role && selectedRole == nil ? .key(.roleIsRequired) : nil
        case .members:
            return target == .role && selectedRole != nil && selectedMemberIDs.isEmpty ? .key(.incidentSelectAtLeastOneUser) : nil
        }
    }

    private var invalidFields: [Field] {
        Field.allCases.filter { (field: Field) in failure(of: field) != nil }
    }

    /// The assignment is complete and may be sent now.
    public var canSubmit: Bool {
        isSubmitAvailable && invalidFields.isEmpty
    }

    /// The button is tappable unless the lists of the choice are loading or the
    /// assignment is being sent. A missing choice does not grey it.
    public var isSubmitAvailable: Bool {
        guard !isSubmitting else { return false }
        switch target {
        case .siteManagement: return !isLoadingSites
        case .role: return !isLoadingMembers && !isLoadingRoles
        }
    }

    public func submit() async {
        guard isSubmitAvailable, check.attempt(invalidFields) else { return }
        let trimmed = notes.trimmingCharacters(in: .whitespacesAndNewlines)
        let assignment: IncidentAssignmentDraft.Target
        switch target {
        case .siteManagement:
            assignment = .siteManagement(siteID: hasKnownSite ? knownSiteID : selectedSiteID)
        case .role:
            guard let role = selectedRole else { return }
            let code = IncidentText.filled(role.roleCode) ?? role.roleName ?? ""
            assignment = .role(roleID: role.id, roleCode: code, memberIDs: selectedMemberIDs)
        }
        isSubmitting = true
        failure = nil
        defer { isSubmitting = false }
        do {
            try await reports.assign(IncidentAssignmentDraft(
                reportID: report.id,
                target: assignment,
                notes: trimmed.isEmpty ? nil : trimmed
            ))
            messages.showSuccess(.key(.assignIncidentReportSuccess))
            isFinished = true
        } catch {
            if error is CancellationError { return }
            let failed = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if !failed.isSilent {
                failure = failed.displayText
            }
        }
    }
}

/// One assignment of a report as the history sheet shows it.
public struct IncidentAssignmentItem: Sendable, Hashable, Identifiable {
    public let id: String
    public let roleName: String?
    public let assignedBy: String?
    public let assignees: String?
    /// The step, translated where the app knows it.
    public let action: DisplayText?
    public let notes: String?
    public let dateText: String?
}

/// The assignment history sheet of a report (Flutter
/// `_IncidentAssignmentHistoryDialog`).
@MainActor
@Observable
public final class IncidentHistoryModel {
    public let report: IncidentReport
    public private(set) var items: [IncidentAssignmentItem] = []
    public private(set) var isLoading = false

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let reports: any IncidentReportRepository
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(report: IncidentReport, session: SessionStore, reports: any IncidentReportRepository, timekeeper: Timekeeper = .system) {
        self.report = report
        self.session = session
        self.reports = reports
        self.timekeeper = timekeeper
    }

    public var isEmpty: Bool { !isLoading && items.isEmpty }

    /// Loads the history once. A failure leaves it empty, as in the Flutter sheet.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        isLoading = true
        defer { isLoading = false }
        let records = (try? await reports.assignmentHistory(reportID: report.id)) ?? []
        let clock = session.companyClock(now: timekeeper.now)
        items = records.map { record in
            let names = record.assigneeNames.joined(separator: ", ")
            return IncidentAssignmentItem(
                id: record.id,
                roleName: IncidentText.filled(record.roleName),
                assignedBy: IncidentText.filled(record.assignedByName),
                assignees: names.isEmpty ? nil : names,
                action: Self.actionText(record.action),
                notes: IncidentText.filled(record.notes),
                dateText: record.createdAt.map { IncidentText.moment($0, clock: clock) }
            )
        }
    }

    static func actionText(_ action: String?) -> DisplayText? {
        guard let raw = IncidentText.filled(action) else { return nil }
        switch raw.uppercased() {
        case "ASSIGNED": return .key(.assigned)
        case "REASSIGNED": return .key(.reassigned)
        default: return .verbatim(raw.uppercased())
        }
    }
}
