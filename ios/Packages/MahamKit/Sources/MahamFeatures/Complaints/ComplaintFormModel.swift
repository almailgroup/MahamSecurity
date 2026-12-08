import Foundation
import Observation
import MahamCore

/// The complaint form's fields that can be missing, top to bottom.
public enum ComplaintFormField: Hashable, Sendable {
    case subject, description, role
}

/// Raising a complaint, or changing one that waits for review (Flutter
/// `AddComplaintView` and `AddComplaintCubit`): a title, a description, the role it is
/// meant for, a priority and up to six files.
@MainActor
@Observable
public final class ComplaintFormModel {
    public static let descriptionLimit = 500

    /// The rules once the user has typed in a field (`ExtraInput.dirty`).
    static let subjectRule = ExtraInputRule(minLength: 2, maxLength: 500, requiresLetter: true)
    static let descriptionRule = ExtraInputRule(minLength: 5, maxLength: 500, requiresLetter: true)
    /// The rules of the initial values (`ExtraInput.pure`): the description keeps its
    /// minimum of five.
    static let untouchedSubjectRule = ExtraInputRule.untouched
    static let untouchedDescriptionRule = ExtraInputRule(minLength: 5, maxLength: 10_000)

    public let complaint: Complaint?
    public private(set) var subject: String
    public private(set) var description: String
    public private(set) var roles: [AssignableRole] = []
    public private(set) var isLoadingRoles = false
    public private(set) var selectedRole: AssignableRole?
    public private(set) var priority: TaskPriority
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    public private(set) var isSaving = false
    /// Shows every missing field once "Create" or "Update" is tapped.
    public private(set) var check = FormCheck<ComplaintFormField>()

    @ObservationIgnored private var isSubjectEdited = false
    @ObservationIgnored private var isDescriptionEdited = false
    @ObservationIgnored private var removedDocumentIDs: [String] = []
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let complaints: any ComplaintRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let changes: ComplaintChangeLog

    public init(
        complaint: Complaint?,
        navigation: NavigationState,
        messages: MessageCenter,
        complaints: any ComplaintRepository,
        uploads: any UploadRepository,
        changes: ComplaintChangeLog
    ) {
        self.complaint = complaint
        self.subject = complaint?.subject ?? ""
        self.description = complaint?.description ?? ""
        self.priority = complaint?.priorityLevel ?? .medium
        self.storedDocuments = complaint?.documents ?? []
        self.navigation = navigation
        self.messages = messages
        self.complaints = complaints
        self.uploads = uploads
        self.changes = changes
    }

    public var isEditing: Bool { complaint != nil }

    public var title: LKey { isEditing ? .updateComplaint : .complaints }

    public var saveTitle: LKey { isEditing ? .update : .create }

    /// Loads the roles once and, on a change, chooses the complaint's role again.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        isLoadingRoles = true
        defer { isLoadingRoles = false }
        // Without the list the field stays empty, as in the Flutter picker.
        roles = (try? await complaints.roles()) ?? []
        if let complaint, selectedRole == nil {
            selectedRole = Self.role(of: complaint, in: roles)
        }
        selectedRole = OnlyChoice.pick(roles, current: selectedRole)
    }

    /// One role on offer: it is chosen, and the field reads as fixed text.
    public var isRoleFixed: Bool {
        OnlyChoice.isFixed(roles.map(\.id), chosen: selectedRole?.id)
    }

    /// The complaint's role by name, else by id. A role that is no longer on offer is not
    /// chosen, so the form asks for one.
    static func role(of complaint: Complaint, in roles: [AssignableRole]) -> AssignableRole? {
        if let name = ComplaintRules.filled(complaint.assignToRole?.roleName ?? complaint.assignToRole?.name) {
            return roles.first { $0.roleName == name }
        }
        guard let id = complaint.assignToRoleID else { return nil }
        return roles.first { $0.id == id }
    }

    // MARK: Fields

    public func setSubject(_ text: String) {
        subject = text
        isSubjectEdited = true
    }

    public func setDescription(_ text: String) {
        description = String(text.prefix(Self.descriptionLimit))
        isDescriptionEdited = true
    }

    public func selectRole(id: String) {
        guard let role = roles.first(where: { $0.id == id }) else { return }
        selectedRole = role
    }

    public func selectPriority(_ priority: TaskPriority) {
        self.priority = priority
    }

    private var subjectFailure: ExtraInputFailure? {
        (isSubjectEdited ? Self.subjectRule : Self.untouchedSubjectRule).failure(for: subject)
    }

    private var descriptionFailure: ExtraInputFailure? {
        (isDescriptionEdited ? Self.descriptionRule : Self.untouchedDescriptionRule).failure(for: description)
    }

    public var subjectError: DisplayText? {
        check.shows(subjectFailure.map(Self.subjectRule.message(for:)), early: isSubjectEdited)
    }

    public var descriptionError: DisplayText? {
        check.shows(descriptionFailure.map(Self.descriptionRule.message(for:)), early: isDescriptionEdited)
    }

    public var roleError: DisplayText? {
        check.shows(selectedRole == nil ? .key(.roleIsRequired) : nil)
    }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    /// How many more files the form takes.
    public var remainingFiles: Int { max(0, ComplaintFiles.maxFiles - fileCount) }

    public func addFilesRefusal() -> DisplayText? {
        fileCount < ComplaintFiles.maxFiles ? nil : FilePickRules.countLimit(ComplaintFiles.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = ComplaintFiles.rules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        newFiles.removeAll { $0.id == id }
    }

    /// Takes a stored file out of the form; it is deleted when the complaint is saved.
    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        let document = storedDocuments.remove(at: index)
        if let id = document.id {
            removedDocumentIDs.append(id)
        }
    }

    // MARK: Saving

    /// The fields that still need something, top to bottom.
    var invalidFields: [ComplaintFormField] {
        FormCheck.failing(
            (.subject, subjectFailure != nil),
            (.description, descriptionFailure != nil),
            (.role, selectedRole == nil)
        )
    }

    /// Every field passes its rule and a role is chosen. Until then a tap on the button
    /// shows what is missing instead of saving.
    public var canSave: Bool {
        !isSaving && invalidFields.isEmpty
    }

    /// Whether a change of a complaint changes anything (Flutter `isComplaintDataChanged`).
    var hasChanges: Bool {
        guard let complaint else { return true }
        let originalRole = ComplaintRules.filled(complaint.assignToRole?.roleName ?? complaint.assignToRole?.name)
            ?? complaint.assignToRoleID.flatMap { id in roles.first { $0.id == id }?.roleName }
        return complaint.subject != subject
            || complaint.description != description
            || !newFiles.isEmpty
            || storedDocuments.count != complaint.documents.count
            || originalRole != selectedRole?.roleName
            || complaint.priorityLevel != priority
    }

    /// Uploads the new files and saves the complaint. A change that changes nothing
    /// closes the form as saved, as the Flutter form does.
    public func save() async {
        guard !isSaving, check.attempt(invalidFields), let role = selectedRole else { return }
        guard hasChanges else {
            messages.showSuccess(.key(.complaintUpdatedSuccessfully))
            navigation.pop()
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            let uploaded = try await DocumentUploads.upload(newFiles, with: uploads)
            let draft = ComplaintDraft(
                complaintID: complaint?.id,
                subject: subject.trimmingCharacters(in: .whitespacesAndNewlines),
                description: description.trimmingCharacters(in: .whitespacesAndNewlines),
                assignToRoleID: role.id,
                priority: priority.rawValue,
                newDocuments: uploaded,
                removedDocumentIDs: removedDocumentIDs
            )
            if isEditing {
                try await complaints.updateComplaint(draft)
            } else {
                try await complaints.addComplaint(draft)
            }
            messages.showSuccess(.key(isEditing ? .complaintUpdatedSuccessfully : .complaintAdded))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
